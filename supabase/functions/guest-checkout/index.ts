import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { getCorsHeaders, handleCors } from "../_shared/cors.ts";
import { PAYMENT_TERMS_VERSION } from "../_shared/checkout-terms.ts";
import { checkoutRoutes, getPaystackCurrencies, stripePaymentState } from "../_shared/payment-routing.ts";
import {
  getNgnExchangeRate,
  getStripeSecretKey,
  createStripeCheckoutSession,
  retrieveStripeCheckoutSession,
} from "../_shared/stripe.ts";
import {
  buildCourseCheckoutQuote,
  generateOpaqueToken,
  generateServerReference,
  isValidCheckoutPlanId,
  quoteSignatureMatches,
  selectPlanFromQuote,
  sha256Hex,
  validateGuestCustomer,
} from "../_shared/guest-checkout-core.ts";
import { fulfillVerifiedGuestCheckout } from "../_shared/guest-checkout-fulfillment.ts";

function resolveSafeOrigin(req: Request): string {
  try {
    const origin = new URL(req.headers.get("Origin") || "https://siliconedgec.com").origin;
    const allowed =
      /^https:\/\/(www\.)?siliconedgec\.com$/.test(origin) ||
      /^https:\/\/(preview--)?siliconedgec\.lovable\.app$/.test(origin) ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    return allowed ? origin : "https://siliconedgec.com";
  } catch {
    return "https://siliconedgec.com";
  }
}

async function resolvePublishedCourse(admin: any, courseIdOrSlug: string) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(courseIdOrSlug);
  const query = admin
    .from("courses")
    .select("id, slug, title, price, discount_price, currency, start_date, duration_weeks, duration_hours, is_published");
  const { data, error } = isUuid
    ? await query.eq("id", courseIdOrSlug).maybeSingle()
    : await query.eq("slug", courseIdOrSlug).maybeSingle();
  if (error || !data || !data.is_published) {
    throw new Error("This programme is not currently available for online enrolment.");
  }
  return data;
}

Deno.serve(async (req) => {
  const preflight = handleCors(req);
  if (preflight) return preflight;
  const headers = {
    ...getCorsHeaders(req),
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const admin = createClient(supabaseUrl, serviceRoleKey);
    const body = await req.json();
    const action = String(body.action || "");
    const safeOrigin = resolveSafeOrigin(req);

    // Optional authentication: signed-in users seamlessly link to their existing account,
    // while anonymous visitors proceed directly without forced sign-in.
    let authUser: { id: string; email?: string } | null = null;
    const authHeader = req.headers.get("Authorization") || "";
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      const token = authHeader.slice(7).trim();
      if (token && token !== (Deno.env.get("SUPABASE_ANON_KEY") ?? "")) {
        const { data } = await admin.auth.getUser(token).catch(() => ({ data: { user: null } }));
        if (data?.user?.id) authUser = { id: data.user.id, email: data.user.email };
      }
    }

    // ─── 1. QUOTE (side-effect-free server pricing & schedule calculation) ───
    if (action === "quote") {
      const courseKey = String(body.course_id || body.course_slug || "").trim();
      if (!courseKey) throw new Error("Please select a programme.");
      const course = await resolvePublishedCourse(admin, courseKey);
      const currency = String(body.currency || "NGN").trim().toUpperCase();
      const fxRate = await getNgnExchangeRate(currency);
      const quote = buildCourseCheckoutQuote(course, currency, fxRate);
      return new Response(JSON.stringify(quote), { headers });
    }

    // ─── 2. INITIALIZE (creates server reference + payment session) ───
    if (action === "initialize") {
      const courseKey = String(body.course_id || body.course_slug || "").trim();
      const planId = body.plan;
      if (!courseKey) throw new Error("Please select a programme.");
      if (!isValidCheckoutPlanId(planId)) throw new Error("Please select a valid payment plan.");

      if (body.terms_accepted !== true || body.terms_version !== PAYMENT_TERMS_VERSION) {
        throw new Error("Please read and accept the current Terms and Conditions and Refund Policy before continuing.");
      }
      if (planId !== "full" && body.installment_terms_accepted !== true) {
        throw new Error("Please review and accept the instalment schedule and final balance deadline.");
      }

      const customer = body.customer || {};
      const customerErrors = validateGuestCustomer(customer);
      if (Object.keys(customerErrors).length > 0) {
        return new Response(
          JSON.stringify({ error: Object.values(customerErrors)[0], field_errors: customerErrors }),
          { status: 400, headers },
        );
      }

      const course = await resolvePublishedCourse(admin, courseKey);
      const requestedCurrency = String(body.currency || "NGN").trim().toUpperCase();
      const paystackKey = Deno.env.get("PAYSTACK_SECRET_KEY");
      const stripeKey = await getStripeSecretKey(admin);
      const paystackCurrencies = await getPaystackCurrencies(paystackKey);
      const routes = checkoutRoutes(requestedCurrency, paystackCurrencies);

      // Select first configured route for requested currency (or USD fallback if local currency unsupported).
      const activeRoute = routes.find(
        (r) => (r.gateway === "paystack" && !!paystackKey) || (r.gateway === "stripe" && !!stripeKey),
      );
      if (!activeRoute) {
        return new Response(
          JSON.stringify({ error: "Online payments are temporarily unavailable. Please contact support." }),
          { status: 503, headers },
        );
      }

      const fxRate = await getNgnExchangeRate(activeRoute.currency);
      const serverQuote = buildCourseCheckoutQuote(course, activeRoute.currency, fxRate);
      const selectedPlan = selectPlanFromQuote(serverQuote, planId);

      // Verify customer approved the exact server-calculated amount & schedule.
      if (activeRoute.currency === requestedCurrency && !quoteSignatureMatches(body.approved_quote, selectedPlan)) {
        return new Response(
          JSON.stringify({
            error: "The programme fee or payment schedule has been updated. Please review the refreshed total before paying.",
            quote: serverQuote,
          }),
          { status: 409, headers },
        );
      }

      const reference = generateServerReference(planId === "full" ? "SE-GUEST" : "SE-GINST");
      const receiptToken = generateOpaqueToken();
      const accessTokenHash = await sha256Hex(receiptToken);
      const customerEmail = String(customer.email).trim().toLowerCase();
      const customerName = String(customer.full_name).trim();
      const customerCountry = String(customer.country).trim();
      const customerPhone = customer.phone ? String(customer.phone).trim() : null;
      const affiliateCode = typeof body.affiliate_code === "string" && body.affiliate_code.trim()
        ? body.affiliate_code.trim().slice(0, 120)
        : null;
      const utm = body.utm && typeof body.utm === "object" ? body.utm : {};

      const { data: sessionRow, error: insertErr } = await admin
        .from("guest_checkout_sessions")
        .insert({
          reference,
          access_token_hash: accessTokenHash,
          course_id: course.id,
          plan: selectedPlan.id,
          currency: selectedPlan.currency,
          gateway: activeRoute.gateway,
          total_minor: selectedPlan.total_minor,
          payable_today_minor: selectedPlan.payable_today_minor,
          schedule: selectedPlan.schedule,
          final_deadline: selectedPlan.deadline,
          customer_name: customerName,
          customer_email: customerEmail,
          customer_country: customerCountry,
          customer_phone: customerPhone,
          terms_version: PAYMENT_TERMS_VERSION,
          affiliate_code: affiliateCode,
          utm,
          user_id: authUser?.id ?? null,
          activation_state: authUser?.id ? "authenticated_user" : null,
          status: "pending",
        })
        .select("*")
        .single();

      if (insertErr || !sessionRow) throw insertErr || new Error("Unable to initialize checkout session.");

      const successUrl = `${safeOrigin}/checkout/success?reference=${encodeURIComponent(reference)}&token=${encodeURIComponent(receiptToken)}`;
      const cancelUrl = `${safeOrigin}/checkout?course=${encodeURIComponent(course.slug)}&plan=${encodeURIComponent(selectedPlan.id)}&cancelled=1`;

      let providerSessionId = reference;
      let authorizationUrl = "";

      if (activeRoute.gateway === "paystack") {
        const psRes = await fetch("https://api.paystack.co/transaction/initialize", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${paystackKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: customerEmail,
            amount: selectedPlan.payable_today_minor,
            currency: selectedPlan.currency,
            reference,
            callback_url: successUrl,
            metadata: {
              guest_checkout_id: sessionRow.id,
              course_id: course.id,
              course_title: course.title,
              plan: selectedPlan.id,
              affiliate_code: affiliateCode,
              customer_name: customerName,
            },
          }),
        });
        const psData = await psRes.json();
        if (!psRes.ok || !psData.status || !psData.data?.authorization_url) {
          await admin.from("guest_checkout_sessions").update({ status: "failed" }).eq("id", sessionRow.id);
          throw new Error(psData.message || "Unable to connect to Paystack. Please try again.");
        }
        providerSessionId = psData.data.reference;
        authorizationUrl = psData.data.authorization_url;
      } else {
        const itemLabel =
          selectedPlan.id === "full"
            ? course.title
            : `${course.title} (Instalment 1 of ${selectedPlan.count})`;
        const stripeSession = await createStripeCheckoutSession({
          secretKey: stripeKey!,
          idempotencyKey: reference,
          currency: selectedPlan.currency,
          customerEmail,
          clientReferenceId: reference,
          lineItems: [{ name: itemLabel, unitAmountCents: selectedPlan.payable_today_minor }],
          successUrl: `${successUrl}&session_id={CHECKOUT_SESSION_ID}`,
          cancelUrl,
          metadata: {
            guest_checkout_id: sessionRow.id,
            course_id: course.id,
            plan: selectedPlan.id,
            affiliate_code: affiliateCode || "",
          },
        });
        providerSessionId = stripeSession.id;
        authorizationUrl = stripeSession.url;
      }

      await admin
        .from("guest_checkout_sessions")
        .update({
          provider_session_id: providerSessionId,
          authorization_url: authorizationUrl,
          updated_at: new Date().toISOString(),
        })
        .eq("id", sessionRow.id);

      return new Response(
        JSON.stringify({
          authorization_url: authorizationUrl,
          reference,
          receipt_token: receiptToken,
          gateway: activeRoute.gateway,
          currency: selectedPlan.currency,
          payable_today_minor: selectedPlan.payable_today_minor,
          total_minor: selectedPlan.total_minor,
          fallback: activeRoute.currency !== requestedCurrency,
        }),
        { headers },
      );
    }

    // ─── 3. VERIFY (server-to-server gateway verification + idempotent fulfillment) ───
    if (action === "verify") {
      const reference = String(body.reference || "").trim();
      const receiptToken = String(body.receipt_token || "").trim();
      const sessionId = typeof body.session_id === "string" ? body.session_id.trim() : "";

      if (!reference) throw new Error("Transaction reference is required.");
      const { data: sessionRow, error: lookupErr } = await admin
        .from("guest_checkout_sessions")
        .select("*")
        .eq("reference", reference)
        .maybeSingle();

      if (lookupErr || !sessionRow) {
        return new Response(JSON.stringify({ verified: false, error: "Checkout session not found." }), {
          status: 404,
          headers,
        });
      }

      // Authorize receipt read via opaque receipt token OR authenticated owner.
      const tokenHash = receiptToken ? await sha256Hex(receiptToken) : "";
      const tokenValid = !!tokenHash && tokenHash === sessionRow.access_token_hash;
      const ownerValid = !!authUser?.id && sessionRow.user_id === authUser.id;
      if (!tokenValid && !ownerValid) {
        return new Response(JSON.stringify({ verified: false, error: "Invalid verification token." }), {
          status: 403,
          headers,
        });
      }

      // Already verified (e.g., by webhook or earlier verify call): return safe summary idempotently.
      if (sessionRow.status === "verified") {
        const result = await fulfillVerifiedGuestCheckout(
          admin,
          sessionRow,
          {
            gateway: sessionRow.gateway,
            amountMinor: Number(sessionRow.payable_today_minor),
            currency: sessionRow.currency,
            reference: sessionRow.reference,
            providerId: sessionRow.provider_session_id || sessionRow.reference,
          },
          { siteOrigin: safeOrigin },
        );
        return new Response(JSON.stringify(result), { headers });
      }

      if (sessionRow.gateway === "paystack") {
        const paystackKey = Deno.env.get("PAYSTACK_SECRET_KEY");
        if (!paystackKey) throw new Error("Paystack verification is not configured.");
        const psRes = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
          headers: { Authorization: `Bearer ${paystackKey}` },
        });
        const psData = await psRes.json();
        const txStatus = String(psData?.data?.status || "").toLowerCase();

        if (!psRes.ok || !psData.status || txStatus === "failed" || txStatus === "abandoned") {
          await admin
            .from("guest_checkout_sessions")
            .update({ status: "failed", updated_at: new Date().toISOString() })
            .eq("id", sessionRow.id)
            .eq("status", "pending");
          return new Response(
            JSON.stringify({
              verified: false,
              failed: true,
              message: psData?.data?.gateway_response || "Payment was not completed.",
            }),
            { headers },
          );
        }

        if (txStatus !== "success") {
          return new Response(
            JSON.stringify({
              verified: false,
              pending: true,
              message: "Your payment is still processing. Please check again in a moment.",
            }),
            { headers },
          );
        }

        const fulfilled = await fulfillVerifiedGuestCheckout(
          admin,
          sessionRow,
          {
            gateway: "paystack",
            amountMinor: Number(psData.data.amount),
            currency: String(psData.data.currency).toUpperCase(),
            reference: String(psData.data.reference),
            providerId: String(psData.data.reference),
          },
          { siteOrigin: safeOrigin },
        );
        return new Response(JSON.stringify(fulfilled), { headers });
      } else {
        const stripeKey = await getStripeSecretKey(admin);
        if (!stripeKey) throw new Error("Stripe verification is not configured.");
        const targetSessionId = sessionId || sessionRow.provider_session_id;
        if (!targetSessionId) throw new Error("Stripe session reference is missing.");
        const stripeSession = await retrieveStripeCheckoutSession(targetSessionId, stripeKey);
        const state = stripePaymentState(stripeSession);

        if (state === "pending") {
          return new Response(
            JSON.stringify({
              verified: false,
              pending: true,
              message: "Your payment is still processing. Please check again in a moment.",
            }),
            { headers },
          );
        }
        if (state !== "paid") {
          await admin
            .from("guest_checkout_sessions")
            .update({ status: "failed", updated_at: new Date().toISOString() })
            .eq("id", sessionRow.id)
            .eq("status", "pending");
          return new Response(
            JSON.stringify({ verified: false, failed: true, message: "Payment was not completed." }),
            { headers },
          );
        }

        const fulfilled = await fulfillVerifiedGuestCheckout(
          admin,
          sessionRow,
          {
            gateway: "stripe",
            amountMinor: Number(stripeSession.amount_total),
            currency: String(stripeSession.currency).toUpperCase(),
            reference: stripeSession.client_reference_id || reference,
            providerId: stripeSession.id,
          },
          { siteOrigin: safeOrigin },
        );
        return new Response(JSON.stringify(fulfilled), { headers });
      }
    }

    throw new Error("Unsupported checkout action.");
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unable to process checkout request." }),
      { status: 400, headers },
    );
  }
});
