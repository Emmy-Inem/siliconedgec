import { describe, expect, it } from "vitest";
import {
  buildCourseCheckoutQuote,
  formatMinorCurrency,
  validateGuestCustomer,
  type CoursePricingInput,
} from "../../supabase/functions/_shared/guest-checkout-core";
import { LocalSandboxCheckoutEngine } from "@/lib/dev-sandbox-checkout";
import { PAYMENT_TERMS_VERSION } from "@/components/CheckoutTerms";

const COURSES: Record<string, CoursePricingInput> = {
  "cloud-engineering-microsoft-azure": {
    id: "1c6b8aa4-a2b0-4990-8241-1f317217ea1f",
    slug: "cloud-engineering-microsoft-azure",
    title: "Cloud Engineering - Microsoft Azure",
    price: 100000,
    start_date: "2027-01-10",
    duration_weeks: 12,
    duration_hours: 120,
  },
  "cybersecurity-fundamentals-network-security": {
    id: "130b215d-8f37-41d4-8dc2-837a92e1b58c",
    slug: "cybersecurity-fundamentals-network-security",
    title: "Cybersecurity",
    price: 100000,
    start_date: "2027-01-10",
    duration_weeks: 12,
    duration_hours: 120,
  },
  "ai-beginners-llm-productivity": {
    id: "a11b0001-1111-4000-8000-000000000001",
    slug: "ai-beginners-llm-productivity",
    title: "AI as an Accelerator",
    price: 100000,
    start_date: "2027-01-10",
    duration_weeks: 8,
    duration_hours: 80,
  },
  "no-schedule-course": {
    id: "99999999-1111-4000-8000-000000000009",
    slug: "no-schedule-course",
    title: "Unscheduled Course",
    price: 100000,
    start_date: null,
    duration_weeks: null,
  },
};

const fetchCourse = async (key: string) =>
  COURSES[key] ?? Object.values(COURSES).find((c) => c.id === key) ?? null;

describe("guest checkout pricing & instalment eligibility", () => {
  const now = new Date("2026-12-21T10:00:00Z");

  it("calculates dynamic Nigerian Naira instalment plans (₦25,000 x 4, ₦50,000 x 2, ₦100,000 full)", () => {
    const quote = buildCourseCheckoutQuote(COURSES["cloud-engineering-microsoft-azure"], "NGN", 1, now);
    expect(quote.currency).toBe("NGN");
    expect(quote.total_minor).toBe(10000000);

    const p4 = quote.plans.find((p) => p.id === "installment_4")!;
    const p2 = quote.plans.find((p) => p.id === "installment_2")!;
    const full = quote.plans.find((p) => p.id === "full")!;

    expect(p4.eligible).toBe(true);
    expect(p4.payable_today_minor).toBe(2500000);
    expect(p4.remaining_minor).toBe(7500000);
    expect(p4.schedule).toHaveLength(4);
    expect(formatMinorCurrency(p4.payable_today_minor, "NGN")).toBe("₦25,000");

    expect(p2.eligible).toBe(true);
    expect(p2.payable_today_minor).toBe(5000000);
    expect(p2.remaining_minor).toBe(5000000);
    expect(formatMinorCurrency(p2.payable_today_minor, "NGN")).toBe("₦50,000");

    expect(full.eligible).toBe(true);
    expect(full.payable_today_minor).toBe(10000000);
    expect(full.remaining_minor).toBe(0);
    expect(formatMinorCurrency(full.payable_today_minor, "NGN")).toBe("₦100,000");
  });

  it("calculates dynamic international pricing in GBP and USD without hardcoding Naira", () => {
    const gbpQuote = buildCourseCheckoutQuote(COURSES["ai-beginners-llm-productivity"], "GBP", 0.00053, now);
    expect(gbpQuote.currency).toBe("GBP");
    expect(gbpQuote.total_minor).toBe(5300);
    const p4 = gbpQuote.plans.find((p) => p.id === "installment_4")!;
    expect(p4.eligible).toBe(true);
    expect(p4.schedule.reduce((sum, s) => sum + s.amount_minor, 0)).toBe(5300);
    expect(p4.payable_today_minor).toBe(1325);
    expect(p4.remaining_minor).toBe(3975);
  });

  it("suppresses instalment options when a course has no published start date or duration", () => {
    const quote = buildCourseCheckoutQuote(COURSES["no-schedule-course"], "NGN", 1, now);
    expect(quote.plans.find((p) => p.id === "installment_4")?.eligible).toBe(false);
    expect(quote.plans.find((p) => p.id === "installment_2")?.eligible).toBe(false);
    expect(quote.plans.find((p) => p.id === "full")?.eligible).toBe(true);
  });

  it("validates guest customer fields accurately", () => {
    expect(validateGuestCustomer({ full_name: "A", email: "bad", country: "" })).toEqual({
      full_name: "Please enter your full name.",
      email: "Please enter a valid email address.",
      country: "Please select your country.",
    });
    expect(validateGuestCustomer({ full_name: "Ada Okafor", email: "ada@example.com", country: "Nigeria" })).toEqual({});
  });
});

describe("LocalSandboxCheckoutEngine end-to-end verification, idempotency & affiliates", () => {
  it("completes a guest 4-instalment checkout for a new student, tracks affiliate, sends confirmation email once, and prevents duplicate enrolments on replay", async () => {
    const engine = new LocalSandboxCheckoutEngine(fetchCourse);

    // 1. Fetch server quote
    const quoteRes = await engine.handle({
      action: "quote",
      course_slug: "cloud-engineering-microsoft-azure",
      currency: "NGN",
    });
    expect(quoteRes.status).toBe(200);
    const p4 = quoteRes.data.plans.find((p: any) => p.id === "installment_4");
    expect(p4.eligible).toBe(true);
    expect(p4.payable_today_minor).toBe(2500000);

    // 2. Initialize guest checkout without signing in (with affiliate code + UTMs)
    const initRes = await engine.handle({
      action: "initialize",
      course_id: COURSES["cloud-engineering-microsoft-azure"].id,
      plan: "installment_4",
      currency: "NGN",
      customer: { full_name: "Chidinma Okafor", email: "chidinma@example.com", country: "Nigeria", phone: "+234 803 123 4567" },
      terms_accepted: true,
      terms_version: PAYMENT_TERMS_VERSION,
      installment_terms_accepted: true,
      approved_quote: {
        plan: p4.id,
        currency: p4.currency,
        total_minor: p4.total_minor,
        payable_today_minor: p4.payable_today_minor,
        deadline: p4.deadline,
      },
      affiliate_code: "PARTNER-CHIDI",
      utm: { utm_source: "google", utm_campaign: "cloud_q1" },
    });
    expect(initRes.status).toBe(200);
    expect(initRes.data.reference).toMatch(/^SE-SBINST-/);

    // Before payment completes, verification must stay pending and grant ZERO access.
    const beforeVerify = await engine.handle({
      action: "verify",
      reference: initRes.data.reference,
      receipt_token: initRes.data.receipt_token,
    });
    expect(beforeVerify.data.verified).toBe(false);
    expect(beforeVerify.data.pending).toBe(true);
    expect(engine.enrollments.size).toBe(0);
    expect(engine.affiliateReferrals.size).toBe(0);

    // 3. Complete sandbox payment (success)
    const completeRes = await engine.handle({
      action: "sandbox_complete",
      reference: initRes.data.reference,
      receipt_token: initRes.data.receipt_token,
      outcome: "success",
    });
    expect(completeRes.status).toBe(200);
    expect(completeRes.data.verified).toBe(true);
    expect(completeRes.data.firstConfirmation).toBe(true);
    expect(completeRes.data.activationState).toBe("new_account_invited");
    expect(completeRes.data.amountPaidMinor).toBe(2500000);
    expect(completeRes.data.remainingMinor).toBe(7500000);
    expect(completeRes.data.nextDueAt).toBeTruthy();
    expect(completeRes.data.affiliateTracked).toBe(true);
    expect(completeRes.data.sandboxEmailPreview.subject).toContain("Cloud Engineering - Microsoft Azure");
    expect(completeRes.data.sandboxEmailPreview.body).toContain("Activate your student account");

    // 4. Simulate duplicate verification / duplicate webhook delivery
    const replayRes = await engine.handle({
      action: "verify",
      reference: initRes.data.reference,
      receipt_token: initRes.data.receipt_token,
    });
    expect(replayRes.data.verified).toBe(true);
    expect(replayRes.data.firstConfirmation).toBe(false);
    expect(engine.enrollments.size).toBe(1);
    expect(engine.affiliateReferrals.size).toBe(1);
    expect(engine.sentEmails).toHaveLength(1);
  });

  it("links an existing user email without creating duplicate accounts or authenticating the browser", async () => {
    const engine = new LocalSandboxCheckoutEngine(fetchCourse);
    const initialUserCount = engine.usersByEmail.size;

    const quoteRes = await engine.handle({ action: "quote", course_slug: "cybersecurity-fundamentals-network-security", currency: "NGN" });
    const full = quoteRes.data.plans.find((p: any) => p.id === "full");

    const initRes = await engine.handle({
      action: "initialize",
      course_id: COURSES["cybersecurity-fundamentals-network-security"].id,
      plan: "full",
      currency: "NGN",
      customer: { full_name: "Existing Student", email: "EXISTING.STUDENT@example.com", country: "Nigeria" },
      terms_accepted: true,
      terms_version: PAYMENT_TERMS_VERSION,
      installment_terms_accepted: true,
      approved_quote: { plan: full.id, currency: full.currency, total_minor: full.total_minor, payable_today_minor: full.payable_today_minor, deadline: full.deadline },
      affiliate_code: null,
      utm: {},
    });

    const completeRes = await engine.handle({
      action: "sandbox_complete",
      reference: initRes.data.reference,
      receipt_token: initRes.data.receipt_token,
      outcome: "success",
    });

    expect(completeRes.data.verified).toBe(true);
    expect(completeRes.data.activationState).toBe("existing_account_linked");
    expect(engine.usersByEmail.size).toBe(initialUserCount);
    expect(engine.enrollments.has(`sandbox-existing-user-001:${COURSES["cybersecurity-fundamentals-network-security"].id}`)).toBe(true);
  });

  it("rejects failed payments with zero enrolment, zero affiliate commission, and zero confirmation email", async () => {
    const engine = new LocalSandboxCheckoutEngine(fetchCourse);
    const quoteRes = await engine.handle({ action: "quote", course_slug: "ai-beginners-llm-productivity", currency: "NGN" });
    const full = quoteRes.data.plans.find((p: any) => p.id === "full");

    const initRes = await engine.handle({
      action: "initialize",
      course_id: COURSES["ai-beginners-llm-productivity"].id,
      plan: "full",
      currency: "NGN",
      customer: { full_name: "Failed Buyer", email: "failed@example.com", country: "Nigeria" },
      terms_accepted: true,
      terms_version: PAYMENT_TERMS_VERSION,
      installment_terms_accepted: true,
      approved_quote: { plan: full.id, currency: full.currency, total_minor: full.total_minor, payable_today_minor: full.payable_today_minor, deadline: full.deadline },
      affiliate_code: "PARTNER-NO-PAY",
      utm: {},
    });

    const failRes = await engine.handle({
      action: "sandbox_complete",
      reference: initRes.data.reference,
      receipt_token: initRes.data.receipt_token,
      outcome: "failed",
    });

    expect(failRes.data.verified).toBe(false);
    expect(failRes.data.failed).toBe(true);
    expect(engine.enrollments.size).toBe(0);
    expect(engine.affiliateReferrals.size).toBe(0);
    expect(engine.sentEmails).toHaveLength(0);
  });

  it("rejects tampered approved_quote totals on initialize", async () => {
    const engine = new LocalSandboxCheckoutEngine(fetchCourse);
    const initRes = await engine.handle({
      action: "initialize",
      course_id: COURSES["cloud-engineering-microsoft-azure"].id,
      plan: "full",
      currency: "NGN",
      customer: { full_name: "Tamper Test", email: "tamper@example.com", country: "Nigeria" },
      terms_accepted: true,
      terms_version: PAYMENT_TERMS_VERSION,
      installment_terms_accepted: true,
      approved_quote: { plan: "full", currency: "NGN", total_minor: 100, payable_today_minor: 100, deadline: null },
      affiliate_code: null,
      utm: {},
    });
    expect(initRes.status).toBe(409);
  });
});
