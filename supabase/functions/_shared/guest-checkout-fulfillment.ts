import { buildConfirmationEmailContent, formatMinorCurrency } from "./guest-checkout-core.ts";
import { PAYMENT_TERMS_VERSION } from "./checkout-terms.ts";
import { currencyFactor } from "./currency-config.ts";
import { brandEmail, textToHtml } from "./brand-email.ts";

export interface VerifiedProviderPayment {
  gateway: "paystack" | "stripe";
  amountMinor: number;
  currency: string;
  reference: string;
  providerId: string;
}

export interface GuestFulfillmentResult {
  verified: boolean;
  firstConfirmation: boolean;
  reference: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  startDate: string | null;
  durationWeeks: number | null;
  plan: string;
  currency: string;
  amountPaidMinor: number;
  totalMinor: number;
  remainingMinor: number;
  nextDueAt: string | null;
  finalDeadline: string | null;
  schedule: Array<{ number: number; amount_minor: number; due_at: string; status: "paid" | "unpaid" }>;
  activationState: "authenticated_user" | "existing_account_linked" | "new_account_invited";
  customerEmailMasked: string;
  agreementId: string | null;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const shown = local.length <= 2 ? local[0] : `${local.slice(0, 2)}***`;
  return `${shown}@${domain}`;
}

/**
 * Idempotently fulfills a server-verified guest checkout session.
 * Called ONLY after the payment gateway API confirms paid status, amount,
 * currency and reference (never from unverified redirects or webhook payloads).
 */
export async function fulfillVerifiedGuestCheckout(
  admin: any,
  sessionRow: any,
  provider: VerifiedProviderPayment,
  opts: { siteOrigin?: string } = {},
): Promise<GuestFulfillmentResult> {
  const expectedCurrency = String(sessionRow.currency || "NGN").toUpperCase();
  const actualCurrency = String(provider.currency || "").toUpperCase();
  const expectedAmount = Number(sessionRow.payable_today_minor);

  if (
    provider.gateway !== sessionRow.gateway ||
    provider.reference !== sessionRow.reference ||
    actualCurrency !== expectedCurrency ||
    Number(provider.amountMinor) !== expectedAmount
  ) {
    throw new Error("Verified payment amount, currency, or reference does not match this checkout session.");
  }

  const { data: courseRow } = await admin
    .from("courses")
    .select("id, slug, title, start_date, duration_weeks")
    .eq("id", sessionRow.course_id)
    .single();

  if (!courseRow) throw new Error("Course record not found.");

  // Idempotent return if this guest session has already been verified and fulfilled.
  if (sessionRow.status === "verified" && sessionRow.user_id) {
    return buildReceiptFromSession(sessionRow, courseRow, false);
  }

  // 1. Resolve or securely create student account without duplicates or auto-login takeover.
  let userId: string | null = sessionRow.user_id ?? null;
  let activationState: "authenticated_user" | "existing_account_linked" | "new_account_invited" =
    sessionRow.activation_state ?? "existing_account_linked";
  let activationUrl: string | null = null;
  const normalizedEmail = String(sessionRow.customer_email).trim().toLowerCase();

  if (userId) {
    activationState = "authenticated_user";
  } else {
    const { data: existingId } = await admin.rpc("find_auth_user_id_by_email", { p_email: normalizedEmail });
    if (existingId) {
      // Existing account: associate purchase securely without creating duplicates or authenticating.
      userId = String(existingId);
      activationState = "existing_account_linked";
    } else {
      // New student: create account and generate secure activation / password setup link.
      const randomPassword = `${crypto.randomUUID()}Aa1!${crypto.randomUUID()}`;
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email: normalizedEmail,
        password: randomPassword,
        email_confirm: false,
        user_metadata: {
          full_name: sessionRow.customer_name,
          country: sessionRow.customer_country,
          phone: sessionRow.customer_phone ?? undefined,
          source: "guest_checkout",
        },
      });
      if (createErr || !created?.user?.id) {
        // Race-condition fallback: check if another request just created this email.
        const { data: racedId } = await admin.rpc("find_auth_user_id_by_email", { p_email: normalizedEmail });
        if (!racedId) throw new Error("Unable to provision student account after payment.");
        userId = String(racedId);
        activationState = "existing_account_linked";
      } else {
        userId = created.user.id;
        activationState = "new_account_invited";
        await admin
          .from("profiles")
          .upsert(
            {
              user_id: userId,
              full_name: sessionRow.customer_name,
            },
            { onConflict: "user_id" },
          )
          .catch(() => {});

        const redirectBase = opts.siteOrigin || "https://siliconedgec.com";
        const { data: linkData } = await admin.auth.admin
          .generateLink({
            type: "recovery",
            email: normalizedEmail,
            options: { redirectTo: `${redirectBase}/reset-password` },
          })
          .catch(() => ({ data: null }));
        activationUrl = linkData?.properties?.action_link ?? null;
      }
    }
  }

  // Record checkout terms acceptance under the resolved user ID (audit trail).
  await admin
    .from("checkout_terms_acceptances")
    .insert({
      user_id: userId,
      version: sessionRow.terms_version || PAYMENT_TERMS_VERSION,
      course_ids: [sessionRow.course_id],
      currency: expectedCurrency,
      payment_option: sessionRow.plan === "full" ? "full" : "installments",
    })
    .catch(() => {});

  const attributionMeta = {
    course_title: courseRow.title,
    gateway: provider.gateway,
    utm: sessionRow.utm ?? {},
    affiliate_code: sessionRow.affiliate_code ?? null,
    guest_checkout_id: sessionRow.id,
    plan: sessionRow.plan,
  };

  let orderId: string | null = sessionRow.order_id ?? null;
  let agreementId: string | null = sessionRow.agreement_id ?? null;
  let installmentPaymentId: string | null = sessionRow.installment_payment_id ?? null;

  if (sessionRow.plan === "full") {
    const factor = currencyFactor(expectedCurrency);
    const majorAmount = Math.round((expectedAmount / factor) * 100) / 100;

    // Idempotent order insert keyed by unique server-generated reference.
    const { data: existingOrder } = await admin
      .from("orders")
      .select("id, status")
      .eq("reference", sessionRow.reference)
      .maybeSingle();

    if (existingOrder) {
      orderId = existingOrder.id;
      if (existingOrder.status !== "completed") {
        await admin
          .from("orders")
          .update({
            status: "completed",
            payment_gateway: provider.gateway,
            paystack_reference: provider.gateway === "paystack" ? provider.providerId : null,
            stripe_session_id: provider.gateway === "stripe" ? provider.providerId : null,
          })
          .eq("id", existingOrder.id);
      }
    } else {
      const { data: insertedOrder, error: orderErr } = await admin
        .from("orders")
        .insert({
          user_id: userId,
          course_id: sessionRow.course_id,
          reference: sessionRow.reference,
          amount: majorAmount,
          currency: expectedCurrency,
          status: "completed",
          payment_gateway: provider.gateway,
          paystack_reference: provider.gateway === "paystack" ? provider.providerId : null,
          stripe_session_id: provider.gateway === "stripe" ? provider.providerId : null,
          metadata: attributionMeta,
        })
        .select("id")
        .single();
      if (orderErr) throw orderErr;
      orderId = insertedOrder.id;
    }

    // Idempotent enrolment activation.
    await admin.from("enrollments").upsert(
      { user_id: userId, course_id: sessionRow.course_id, payment_status: "paid", access_expires_at: null },
      { onConflict: "user_id,course_id" },
    );
  } else {
    // Instalment plan: create agreement (if not already present) and settle instalment #1 atomically.
    const schedule = Array.isArray(sessionRow.schedule) ? sessionRow.schedule : [];
    const firstSlice = schedule[0];
    if (!firstSlice) throw new Error("Installment schedule is missing from checkout session.");

    if (!agreementId) {
      const { data: existingAgreement } = await admin
        .from("course_payment_agreements")
        .select("id")
        .eq("user_id", userId)
        .contains("course_ids", [sessionRow.course_id])
        .in("status", ["pending", "active", "overdue"])
        .maybeSingle();

      if (existingAgreement?.id) {
        agreementId = existingAgreement.id;
      } else {
        const { data: createdAgreementId, error: agreeErr } = await admin.rpc("create_course_payment_agreement", {
          p_user_id: userId,
          p_course_ids: [sessionRow.course_id],
          p_currency: expectedCurrency,
          p_total_minor: Number(sessionRow.total_minor),
          p_schedule: schedule,
          p_deadline: sessionRow.final_deadline,
          p_terms_version: sessionRow.terms_version || PAYMENT_TERMS_VERSION,
          p_metadata: attributionMeta,
        });
        if (agreeErr) throw agreeErr;
        agreementId = String(createdAgreementId);
      }
    }

    // Insert or load instalment #1 with the verified reference.
    const { data: existingInst } = await admin
      .from("course_payment_installments")
      .select("id, status")
      .eq("agreement_id", agreementId)
      .eq("number", 1)
      .maybeSingle();

    if (existingInst?.id) {
      installmentPaymentId = existingInst.id;
    } else {
      const { data: insertedInst, error: instErr } = await admin
        .from("course_payment_installments")
        .insert({
          agreement_id: agreementId,
          number: 1,
          amount_minor: Number(firstSlice.amount_minor),
          due_at: firstSlice.due_at,
          reference: sessionRow.reference,
          gateway: provider.gateway,
          provider_id: provider.providerId,
          authorization_url: sessionRow.authorization_url,
          status: "pending",
        })
        .select("id")
        .single();
      if (instErr) throw instErr;
      installmentPaymentId = insertedInst.id;
    }

    // Atomic settlement: marks instalment paid, updates balance, grants course access up to final_deadline,
    // and creates an idempotent completed order row so affiliate commission fires via trg_automation_on_order_paid.
    const { error: settleErr } = await admin.rpc("settle_course_installment", {
      p_payment_id: installmentPaymentId,
    });
    if (settleErr) throw settleErr;
  }

  // Mark session verified atomically (guarding one-time email side effect).
  const nowIso = new Date().toISOString();
  const { data: updatedSession } = await admin
    .from("guest_checkout_sessions")
    .update({
      status: "verified",
      user_id: userId,
      order_id: orderId,
      agreement_id: agreementId,
      installment_payment_id: installmentPaymentId,
      activation_state: activationState,
      verified_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", sessionRow.id)
    .neq("status", "verified")
    .select("*")
    .maybeSingle();

  const firstConfirmation = !!updatedSession;
  const finalSession = updatedSession || {
    ...sessionRow,
    status: "verified",
    user_id: userId,
    order_id: orderId,
    agreement_id: agreementId,
    installment_payment_id: installmentPaymentId,
    activation_state: activationState,
  };

  // Send confirmation + account activation email once (best effort).
  if (firstConfirmation && !finalSession.confirmation_email_sent_at) {
    try {
      const schedule = Array.isArray(finalSession.schedule) ? finalSession.schedule : [];
      const nextDueAt = schedule.length > 1 ? schedule[1]?.due_at ?? null : null;
      const remainingMinor = Math.max(0, Number(finalSession.total_minor) - Number(finalSession.payable_today_minor));
      const emailContent = buildConfirmationEmailContent({
        customerName: finalSession.customer_name,
        courseTitle: courseRow.title,
        reference: finalSession.reference,
        currency: expectedCurrency,
        amountPaidMinor: expectedAmount,
        totalMinor: Number(finalSession.total_minor),
        remainingMinor,
        nextDueAt,
        finalDeadline: finalSession.final_deadline ?? null,
        cohortStartDate: courseRow.start_date ?? null,
        activationState,
        activationUrl,
        siteUrl: opts.siteOrigin || "https://siliconedgec.com",
      });

      const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
      const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
      if (supabaseUrl && anon) {
        await fetch(`${supabaseUrl}/functions/v1/send-email`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${anon}` },
          body: JSON.stringify({
            to: normalizedEmail,
            subject: emailContent.subject,
            html: brandEmail({
              title: "Payment Successful",
              preheader: `Confirmed for ${courseRow.title} (${formatMinorCurrency(expectedAmount, expectedCurrency)})`,
              bodyHtml: textToHtml(emailContent.body),
              cta: activationUrl
                ? { label: "Activate Your Account", url: activationUrl }
                : { label: "Go to Dashboard", url: `${opts.siteOrigin || "https://siliconedgec.com"}/dashboard` },
            }),
          }),
        }).catch((err) => console.error("guest-checkout confirmation email failed", err));
      }

      await admin
        .from("guest_checkout_sessions")
        .update({ confirmation_email_sent_at: new Date().toISOString() })
        .eq("id", sessionRow.id);
    } catch (e) {
      console.error("guest-checkout email block error", e);
    }
  }

  return buildReceiptFromSession(finalSession, courseRow, firstConfirmation);
}

function buildReceiptFromSession(sessionRow: any, courseRow: any, firstConfirmation: boolean): GuestFulfillmentResult {
  const totalMinor = Number(sessionRow.total_minor);
  const amountPaidMinor = Number(sessionRow.payable_today_minor);
  const remainingMinor = Math.max(0, totalMinor - amountPaidMinor);
  const rawSchedule = Array.isArray(sessionRow.schedule) ? sessionRow.schedule : [];
  const schedule = rawSchedule.map((item: any, idx: number) => ({
    number: Number(item.number ?? idx + 1),
    amount_minor: Number(item.amount_minor),
    due_at: String(item.due_at),
    status: (idx === 0 ? "paid" : "unpaid") as "paid" | "unpaid",
  }));
  const nextDueAt = schedule.find((s: any) => s.status === "unpaid")?.due_at ?? null;

  return {
    verified: true,
    firstConfirmation,
    reference: sessionRow.reference,
    courseId: courseRow.id,
    courseTitle: courseRow.title,
    courseSlug: courseRow.slug,
    startDate: courseRow.start_date ?? null,
    durationWeeks: courseRow.duration_weeks ?? null,
    plan: sessionRow.plan,
    currency: String(sessionRow.currency).toUpperCase(),
    amountPaidMinor,
    totalMinor,
    remainingMinor,
    nextDueAt,
    finalDeadline: sessionRow.final_deadline ?? null,
    schedule,
    activationState: sessionRow.activation_state ?? "existing_account_linked",
    customerEmailMasked: maskEmail(String(sessionRow.customer_email || "")),
    agreementId: sessionRow.agreement_id ?? null,
  };
}
