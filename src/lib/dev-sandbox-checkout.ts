/**
 * Localhost-only isolated payment sandbox engine for development and automated tests.
 * Uses the exact same shared pricing, instalment schedule, validation, idempotency,
 * affiliate attribution, and email generation logic as the production Edge Functions,
 * with ZERO live payment credentials and ZERO writes to the production database.
 */
import { FALLBACK_RATES_FROM_NGN } from "../../supabase/functions/_shared/currency-config";
import { checkoutRoutes } from "../../supabase/functions/_shared/payment-routing";
import { PAYMENT_TERMS_VERSION } from "../../supabase/functions/_shared/checkout-terms";
import {
  buildConfirmationEmailContent,
  buildCourseCheckoutQuote,
  generateOpaqueToken,
  generateServerReference,
  isValidCheckoutPlanId,
  quoteSignatureMatches,
  selectPlanFromQuote,
  sha256Hex,
  validateGuestCustomer,
  type CheckoutPlanId,
  type CoursePricingInput,
} from "../../supabase/functions/_shared/guest-checkout-core";

export interface SandboxSessionRecord {
  id: string;
  reference: string;
  access_token_hash: string;
  course: CoursePricingInput;
  plan: CheckoutPlanId;
  currency: string;
  gateway: "paystack" | "stripe";
  total_minor: number;
  payable_today_minor: number;
  schedule: Array<{ number: number; amount_minor: number; due_at: string }>;
  final_deadline: string | null;
  customer_name: string;
  customer_email: string;
  customer_country: string;
  customer_phone: string | null;
  affiliate_code: string | null;
  utm: Record<string, string>;
  status: "pending" | "verified" | "failed";
  provider_outcome: "pending" | "success" | "failed" | "abandoned";
  user_id: string | null;
  activation_state: "authenticated_user" | "existing_account_linked" | "new_account_invited" | null;
  agreement_id: string | null;
  created_at: string;
  verified_at: string | null;
  email_preview: { to: string; subject: string; body: string } | null;
}

export interface SandboxEnrollment {
  user_id: string;
  course_id: string;
  payment_status: "paid" | "confirmed";
  access_expires_at: string | null;
}

export interface SandboxAffiliateReferral {
  reference: string;
  affiliate_code: string;
  user_id: string;
  course_id: string;
  amount_minor: number;
  currency: string;
  commission_rate: number;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const shown = local.length <= 2 ? local[0] : `${local.slice(0, 2)}***`;
  return `${shown}@${domain}`;
}

export class LocalSandboxCheckoutEngine {
  sessions = new Map<string, SandboxSessionRecord>();
  usersByEmail = new Map<string, { id: string; email: string; full_name: string }>();
  enrollments = new Map<string, SandboxEnrollment>();
  affiliateReferrals = new Map<string, SandboxAffiliateReferral>();
  sentEmails: Array<{ reference: string; to: string; subject: string; body: string }> = [];
  private fxCache = new Map<string, { rate: number; at: number }>();

  constructor(private readonly fetchCourse: (courseIdOrSlug: string) => Promise<CoursePricingInput | null>) {
    // Pre-seed one deterministic existing user for local QA testing of duplicate-account prevention.
    this.usersByEmail.set("existing.student@example.com", {
      id: "sandbox-existing-user-001",
      email: "existing.student@example.com",
      full_name: "Existing Student",
    });
  }

  private async resolveFxRate(currency: string): Promise<number> {
    const code = currency.toUpperCase();
    if (code === "NGN") return 1;
    const cached = this.fxCache.get(code);
    if (cached && Date.now() - cached.at < 60 * 60 * 1000) return cached.rate;
    try {
      const res = await fetch("https://open.er-api.com/v6/latest/NGN", { signal: AbortSignal.timeout(2500) });
      if (res.ok) {
        const json = (await res.json()) as { rates?: Record<string, unknown> };
        const r = json?.rates?.[code];
        if (typeof r === "number" && r > 0) {
          this.fxCache.set(code, { rate: r, at: Date.now() });
          return r;
        }
      }
    } catch {
      /* fall through to bundled rates */
    }
    const fallback = FALLBACK_RATES_FROM_NGN[code];
    if (fallback) return fallback;
    return FALLBACK_RATES_FROM_NGN.USD;
  }

  async handle(body: Record<string, any>, siteOrigin = "http://localhost:8080"): Promise<{ status: number; data: any }> {
    try {
      const action = String(body.action || "");

      if (action === "quote") {
        const key = String(body.course_id || body.course_slug || "").trim();
        if (!key) return { status: 400, data: { error: "Please select a programme." } };
        const course = await this.fetchCourse(key);
        if (!course) return { status: 404, data: { error: "This programme is not available for checkout." } };
        const currency = String(body.currency || "NGN").trim().toUpperCase();
        const fxRate = await this.resolveFxRate(currency);
        const quote = buildCourseCheckoutQuote(course, currency, fxRate);
        return { status: 200, data: { ...quote, sandbox: true } };
      }

      if (action === "initialize") {
        const key = String(body.course_id || body.course_slug || "").trim();
        const planId = body.plan;
        if (!key) return { status: 400, data: { error: "Please select a programme." } };
        if (!isValidCheckoutPlanId(planId)) return { status: 400, data: { error: "Please select a valid payment plan." } };
        if (body.terms_accepted !== true || body.terms_version !== PAYMENT_TERMS_VERSION) {
          return { status: 400, data: { error: "Please read and accept the Terms and Conditions and Refund Policy." } };
        }
        if (planId !== "full" && body.installment_terms_accepted !== true) {
          return { status: 400, data: { error: "Please review and accept the instalment schedule and final balance deadline." } };
        }

        const customer = body.customer || {};
        const errs = validateGuestCustomer(customer);
        if (Object.keys(errs).length > 0) {
          return { status: 400, data: { error: Object.values(errs)[0], field_errors: errs } };
        }

        const course = await this.fetchCourse(key);
        if (!course) return { status: 404, data: { error: "This programme is not available for checkout." } };

        const currency = String(body.currency || "NGN").trim().toUpperCase();
        const fxRate = await this.resolveFxRate(currency);
        const serverQuote = buildCourseCheckoutQuote(course, currency, fxRate);
        const selectedPlan = selectPlanFromQuote(serverQuote, planId);

        if (!quoteSignatureMatches(body.approved_quote, selectedPlan)) {
          return {
            status: 409,
            data: { error: "The quote has changed. Please review the refreshed total before paying.", quote: serverQuote },
          };
        }

        const routes = checkoutRoutes(currency);
        const gateway = routes[0]?.gateway === "paystack" ? "paystack" : "stripe";
        const reference = generateServerReference(planId === "full" ? "SE-SANDBOX" : "SE-SBINST");
        const receiptToken = generateOpaqueToken();
        const accessTokenHash = await sha256Hex(receiptToken);

        const record: SandboxSessionRecord = {
          id: crypto.randomUUID(),
          reference,
          access_token_hash: accessTokenHash,
          course,
          plan: selectedPlan.id,
          currency: selectedPlan.currency,
          gateway,
          total_minor: selectedPlan.total_minor,
          payable_today_minor: selectedPlan.payable_today_minor,
          schedule: selectedPlan.schedule,
          final_deadline: selectedPlan.deadline,
          customer_name: String(customer.full_name).trim(),
          customer_email: String(customer.email).trim().toLowerCase(),
          customer_country: String(customer.country).trim(),
          customer_phone: customer.phone ? String(customer.phone).trim() : null,
          affiliate_code: typeof body.affiliate_code === "string" && body.affiliate_code.trim() ? body.affiliate_code.trim() : null,
          utm: body.utm && typeof body.utm === "object" ? body.utm : {},
          status: "pending",
          provider_outcome: "pending",
          user_id: typeof body.authenticated_user_id === "string" && body.authenticated_user_id ? body.authenticated_user_id : null,
          activation_state: typeof body.authenticated_user_id === "string" && body.authenticated_user_id ? "authenticated_user" : null,
          agreement_id: null,
          created_at: new Date().toISOString(),
          verified_at: null,
          email_preview: null,
        };

        this.sessions.set(reference, record);
        const authorizationUrl = `${siteOrigin}/checkout/sandbox-pay?reference=${encodeURIComponent(reference)}&token=${encodeURIComponent(receiptToken)}`;

        return {
          status: 200,
          data: {
            sandbox: true,
            authorization_url: authorizationUrl,
            reference,
            receipt_token: receiptToken,
            gateway,
            currency: selectedPlan.currency,
            payable_today_minor: selectedPlan.payable_today_minor,
            total_minor: selectedPlan.total_minor,
            fallback: false,
          },
        };
      }

      if (action === "sandbox_inspect") {
        const reference = String(body.reference || "").trim();
        const receiptToken = String(body.receipt_token || "").trim();
        const record = this.sessions.get(reference);
        if (!record) return { status: 404, data: { error: "Sandbox checkout session not found." } };
        const hash = receiptToken ? await sha256Hex(receiptToken) : "";
        if (hash !== record.access_token_hash) return { status: 403, data: { error: "Invalid sandbox token." } };
        return {
          status: 200,
          data: {
            sandbox: true,
            reference: record.reference,
            courseTitle: record.course.title,
            courseSlug: record.course.slug,
            plan: record.plan,
            gateway: record.gateway,
            currency: record.currency,
            payable_today_minor: record.payable_today_minor,
            total_minor: record.total_minor,
            customerEmailMasked: maskEmail(record.customer_email),
            affiliateCode: record.affiliate_code,
            status: record.status,
          },
        };
      }

      if (action === "sandbox_complete") {
        const reference = String(body.reference || "").trim();
        const receiptToken = String(body.receipt_token || "").trim();
        const outcome = String(body.outcome || "success") as "success" | "failed" | "abandoned";
        const record = this.sessions.get(reference);
        if (!record) return { status: 404, data: { error: "Sandbox checkout session not found." } };
        const hash = receiptToken ? await sha256Hex(receiptToken) : "";
        if (hash !== record.access_token_hash) return { status: 403, data: { error: "Invalid sandbox token." } };

        record.provider_outcome = outcome;
        if (outcome === "failed" || outcome === "abandoned") {
          if (record.status === "pending") record.status = "failed";
          return {
            status: 200,
            data: {
              sandbox: true,
              verified: false,
              failed: true,
              message: outcome === "abandoned" ? "Payment was cancelled before completion." : "Sandbox payment was declined. No enrolment was created.",
            },
          };
        }

        const fulfilled = this.fulfillIdempotently(record, siteOrigin);
        return { status: 200, data: fulfilled };
      }

      if (action === "verify") {
        const reference = String(body.reference || "").trim();
        const receiptToken = String(body.receipt_token || "").trim();
        const record = this.sessions.get(reference);
        if (!record) return { status: 404, data: { verified: false, error: "Checkout session not found." } };
        const hash = receiptToken ? await sha256Hex(receiptToken) : "";
        if (hash !== record.access_token_hash) return { status: 403, data: { verified: false, error: "Invalid verification token." } };

        if (record.provider_outcome === "failed" || record.provider_outcome === "abandoned" || record.status === "failed") {
          return {
            status: 200,
            data: {
              sandbox: true,
              verified: false,
              failed: true,
              message: "This sandbox payment did not complete. No course access was granted.",
            },
          };
        }
        if (record.provider_outcome !== "success") {
          return {
            status: 200,
            data: {
              sandbox: true,
              verified: false,
              pending: true,
              message: "Payment is still pending confirmation.",
            },
          };
        }

        const fulfilled = this.fulfillIdempotently(record, siteOrigin);
        return { status: 200, data: fulfilled };
      }

      return { status: 400, data: { error: "Unknown checkout action." } };
    } catch (err) {
      return { status: 400, data: { error: err instanceof Error ? err.message : "Checkout error." } };
    }
  }

  /**
   * Idempotent server-side fulfillment for both verify calls and simulated duplicate webhooks.
   */
  fulfillIdempotently(record: SandboxSessionRecord, siteOrigin: string) {
    const firstConfirmation = record.status !== "verified";

    if (firstConfirmation) {
      // 1. Account resolution without creating duplicate accounts or auto-authenticating existing accounts.
      if (record.user_id) {
        record.activation_state = "authenticated_user";
      } else {
        const existing = this.usersByEmail.get(record.customer_email);
        if (existing) {
          record.user_id = existing.id;
          record.activation_state = "existing_account_linked";
        } else {
          const newId = `sandbox-user-${crypto.randomUUID().slice(0, 8)}`;
          this.usersByEmail.set(record.customer_email, {
            id: newId,
            email: record.customer_email,
            full_name: record.customer_name,
          });
          record.user_id = newId;
          record.activation_state = "new_account_invited";
        }
      }

      // 2. Idempotent enrolment creation.
      const enrollKey = `${record.user_id}:${record.course.id}`;
      this.enrollments.set(enrollKey, {
        user_id: record.user_id,
        course_id: record.course.id,
        payment_status: record.plan === "full" ? "paid" : "confirmed",
        access_expires_at: record.plan === "full" ? null : record.final_deadline,
      });

      if (record.plan !== "full" && !record.agreement_id) {
        record.agreement_id = `sandbox-plan-${crypto.randomUUID().slice(0, 8)}`;
      }

      // 3. Affiliate commission attribution (idempotent by reference, never on failed payments).
      if (record.affiliate_code && !this.affiliateReferrals.has(record.reference)) {
        this.affiliateReferrals.set(record.reference, {
          reference: record.reference,
          affiliate_code: record.affiliate_code,
          user_id: record.user_id,
          course_id: record.course.id,
          amount_minor: record.payable_today_minor,
          currency: record.currency,
          commission_rate: 10,
        });
      }

      // 4. Generate confirmation + account activation email once.
      const remainingMinor = Math.max(0, record.total_minor - record.payable_today_minor);
      const nextDueAt = record.schedule.length > 1 ? record.schedule[1]?.due_at ?? null : null;
      const activationUrl =
        record.activation_state === "new_account_invited"
          ? `${siteOrigin}/reset-password#type=recovery&sandbox_token=${record.id}`
          : null;
      const email = buildConfirmationEmailContent({
        customerName: record.customer_name,
        courseTitle: record.course.title,
        reference: record.reference,
        currency: record.currency,
        amountPaidMinor: record.payable_today_minor,
        totalMinor: record.total_minor,
        remainingMinor,
        nextDueAt,
        finalDeadline: record.final_deadline,
        cohortStartDate: record.course.start_date,
        activationState: record.activation_state,
        activationUrl,
        siteUrl: siteOrigin,
      });
      record.email_preview = { to: record.customer_email, ...email };
      this.sentEmails.push({ reference: record.reference, ...record.email_preview });

      record.status = "verified";
      record.verified_at = new Date().toISOString();
    }

    const remainingMinor = Math.max(0, record.total_minor - record.payable_today_minor);
    const schedule = record.schedule.map((item, idx) => ({
      ...item,
      status: (idx === 0 ? "paid" : "unpaid") as "paid" | "unpaid",
    }));
    const nextDueAt = schedule.find((s) => s.status === "unpaid")?.due_at ?? null;

    return {
      sandbox: true,
      verified: true,
      firstConfirmation,
      reference: record.reference,
      courseId: record.course.id,
      courseTitle: record.course.title,
      courseSlug: record.course.slug,
      startDate: record.course.start_date,
      durationWeeks: record.course.duration_weeks,
      plan: record.plan,
      currency: record.currency,
      amountPaidMinor: record.payable_today_minor,
      totalMinor: record.total_minor,
      remainingMinor,
      nextDueAt,
      finalDeadline: record.final_deadline,
      schedule,
      activationState: record.activation_state ?? "existing_account_linked",
      customerEmailMasked: maskEmail(record.customer_email),
      agreementId: record.agreement_id,
      affiliateTracked: !!record.affiliate_code && this.affiliateReferrals.has(record.reference),
      affiliateCode: record.affiliate_code,
      sandboxEmailPreview: record.email_preview,
    };
  }
}
