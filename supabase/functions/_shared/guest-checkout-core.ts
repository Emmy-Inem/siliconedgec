import { currencyFactor, roundCurrencyAmount } from "./currency-config.ts";
import { installmentSchedule } from "./installment-schedule.ts";

export type CheckoutPlanId = "full" | "installment_2" | "installment_4";

export interface CoursePricingInput {
  id: string;
  slug: string;
  title: string;
  price: number;
  start_date: string | null;
  duration_weeks: number | null;
  duration_hours?: number | null;
}

export interface InstallmentSlice {
  number: number;
  amount_minor: number;
  due_at: string;
}

export interface PlanOptionQuote {
  id: CheckoutPlanId;
  label: string;
  count: number;
  eligible: boolean;
  reason?: string;
  currency: string;
  factor: number;
  total_minor: number;
  payable_today_minor: number;
  remaining_minor: number;
  per_payment_minor: number;
  schedule: InstallmentSlice[];
  deadline: string | null;
  next_due_at: string | null;
}

export interface CourseCheckoutQuote {
  course_id: string;
  course_slug: string;
  course_title: string;
  start_date: string | null;
  duration_weeks: number | null;
  currency: string;
  factor: number;
  fx_rate: number;
  total_minor: number;
  plans: PlanOptionQuote[];
}

export interface GuestCustomerInput {
  full_name: string;
  email: string;
  country: string;
  phone?: string | null;
}

export interface GuestCustomerValidationErrors {
  full_name?: string;
  email?: string;
  country?: string;
  phone?: string;
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_RE = /^\+?[0-9][0-9 ()-]{6,20}$/;

export function isValidCheckoutPlanId(value: unknown): value is CheckoutPlanId {
  return value === "full" || value === "installment_2" || value === "installment_4";
}

export function planInstallmentCount(plan: CheckoutPlanId): number {
  if (plan === "installment_4") return 4;
  if (plan === "installment_2") return 2;
  return 1;
}

/**
 * Dynamically computes the server-authoritative full and instalment payment
 * options for a course using the existing `installmentSchedule` rules.
 * Instalment plans are only marked eligible when the course has a valid start
 * date, programme length, and enough time remaining before the final week.
 */
export function buildCourseCheckoutQuote(
  course: CoursePricingInput,
  currencyRaw: string,
  fxRate: number,
  now = new Date(),
): CourseCheckoutQuote {
  const currency = String(currencyRaw || "NGN").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new Error("Invalid checkout currency.");
  }
  if (!Number.isFinite(fxRate) || fxRate <= 0) {
    throw new Error("Unable to determine exchange rate for selected currency.");
  }
  const basePriceNgn = Number(course.price);
  if (!Number.isFinite(basePriceNgn) || basePriceNgn <= 0) {
    throw new Error("Course fee is not configured for online checkout.");
  }

  const factor = currencyFactor(currency);
  const localMajor = roundCurrencyAmount(basePriceNgn * fxRate, currency);
  const totalMinor = Math.round(localMajor * factor);
  if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
    throw new Error("Calculated course total is invalid.");
  }

  const buildInstallmentOption = (
    id: "installment_4" | "installment_2",
    count: 4 | 2,
    label: string,
  ): PlanOptionQuote => {
    if (!course.start_date || !course.duration_weeks) {
      return {
        id,
        label,
        count,
        eligible: false,
        reason: "Instalment plans require a published cohort start date and programme length.",
        currency,
        factor,
        total_minor: totalMinor,
        payable_today_minor: totalMinor,
        remaining_minor: 0,
        per_payment_minor: Math.ceil(totalMinor / count),
        schedule: [],
        deadline: null,
        next_due_at: null,
      };
    }

    try {
      const result = installmentSchedule(course.start_date, course.duration_weeks, count, totalMinor, now);
      const first = result.payments[0];
      const second = result.payments[1] ?? null;
      return {
        id,
        label,
        count,
        eligible: true,
        currency,
        factor,
        total_minor: totalMinor,
        payable_today_minor: first.amount_minor,
        remaining_minor: Math.max(0, totalMinor - first.amount_minor),
        per_payment_minor: first.amount_minor,
        schedule: result.payments,
        deadline: result.deadline,
        next_due_at: second?.due_at ?? null,
      };
    } catch (err) {
      return {
        id,
        label,
        count,
        eligible: false,
        reason: err instanceof Error ? err.message : "Instalment plan is currently unavailable for this cohort.",
        currency,
        factor,
        total_minor: totalMinor,
        payable_today_minor: totalMinor,
        remaining_minor: 0,
        per_payment_minor: Math.ceil(totalMinor / count),
        schedule: [],
        deadline: null,
        next_due_at: null,
      };
    }
  };

  const fullOption: PlanOptionQuote = {
    id: "full",
    label: "Pay in full",
    count: 1,
    eligible: true,
    currency,
    factor,
    total_minor: totalMinor,
    payable_today_minor: totalMinor,
    remaining_minor: 0,
    per_payment_minor: totalMinor,
    schedule: [{ number: 1, amount_minor: totalMinor, due_at: now.toISOString() }],
    deadline: null,
    next_due_at: null,
  };

  const plan4 = buildInstallmentOption("installment_4", 4, "Pay in 4 instalments");
  const plan2 = buildInstallmentOption("installment_2", 2, "Pay in 2 instalments");

  return {
    course_id: course.id,
    course_slug: course.slug,
    course_title: course.title,
    start_date: course.start_date,
    duration_weeks: course.duration_weeks,
    currency,
    factor,
    fx_rate: fxRate,
    total_minor: totalMinor,
    plans: [plan4, plan2, fullOption],
  };
}

export function selectPlanFromQuote(quote: CourseCheckoutQuote, planId: CheckoutPlanId): PlanOptionQuote {
  const match = quote.plans.find((p) => p.id === planId);
  if (!match || !match.eligible) {
    throw new Error(match?.reason || "The selected payment plan is not available for this programme.");
  }
  return match;
}

export function validateGuestCustomer(
  customer: Partial<GuestCustomerInput>,
  opts?: { phoneRequired?: boolean },
): GuestCustomerValidationErrors {
  const errors: GuestCustomerValidationErrors = {};
  const fullName = String(customer.full_name ?? "").trim();
  const email = String(customer.email ?? "").trim();
  const country = String(customer.country ?? "").trim();
  const phone = String(customer.phone ?? "").trim();

  if (fullName.length < 2) {
    errors.full_name = "Please enter your full name.";
  } else if (fullName.length > 120) {
    errors.full_name = "Please keep your name under 120 characters.";
  }

  if (!EMAIL_RE.test(email) || email.length > 255) {
    errors.email = "Please enter a valid email address.";
  }

  if (country.length < 2 || country.length > 80) {
    errors.country = "Please select your country.";
  }

  if (opts?.phoneRequired && !phone) {
    errors.phone = "Please enter your phone number for this payment method.";
  } else if (phone && !PHONE_RE.test(phone)) {
    errors.phone = "Please enter a valid phone number including country code.";
  }

  return errors;
}

export function quoteSignatureMatches(
  approved: { plan?: string; currency?: string; total_minor?: number; payable_today_minor?: number; deadline?: string | null } | null | undefined,
  serverPlan: PlanOptionQuote,
): boolean {
  if (!approved) return false;
  return (
    approved.plan === serverPlan.id &&
    String(approved.currency ?? "").toUpperCase() === serverPlan.currency &&
    Number(approved.total_minor) === serverPlan.total_minor &&
    Number(approved.payable_today_minor) === serverPlan.payable_today_minor &&
    (approved.deadline ?? null) === (serverPlan.deadline ?? null)
  );
}

/**
 * Formats minor currency units cleanly using Intl.NumberFormat.
 */
export function formatMinorCurrency(minor: number, currency: string, locale?: string): string {
  const code = currency.toUpperCase();
  const factor = currencyFactor(code);
  const amount = minor / factor;
  if (code === "NGN") {
    return `₦${Math.round(amount).toLocaleString("en-NG")}`;
  }
  const isZeroDecimal = factor === 1 || ["ISK", "UGX"].includes(code);
  const hasFractional = !isZeroDecimal && minor % factor !== 0;
  try {
    return new Intl.NumberFormat(locale || "en-GB", {
      style: "currency",
      currency: code,
      maximumFractionDigits: isZeroDecimal ? 0 : 2,
      minimumFractionDigits: hasFractional ? 2 : 0,
    }).format(amount);
  } catch {
    return `${code} ${amount.toLocaleString()}`;
  }
}

export async function sha256Hex(input: string): Promise<string> {
  const buf = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function generateServerReference(prefix = "SE-GUEST"): string {
  const rand = crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export function generateOpaqueToken(): string {
  return `${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().replace(/-/g, "")}`;
}

export function buildConfirmationEmailContent(params: {
  customerName: string;
  courseTitle: string;
  reference: string;
  currency: string;
  amountPaidMinor: number;
  totalMinor: number;
  remainingMinor: number;
  nextDueAt: string | null;
  finalDeadline: string | null;
  cohortStartDate: string | null;
  activationState: "authenticated_user" | "existing_account_linked" | "new_account_invited";
  activationUrl?: string | null;
  siteUrl?: string;
  supportEmail?: string;
}): { subject: string; body: string } {
  const site = (params.siteUrl || "https://siliconedgec.com").replace(/\/+$/, "");
  const support = params.supportEmail || "info@siliconedgec.com";
  const paidStr = formatMinorCurrency(params.amountPaidMinor, params.currency);
  const totalStr = formatMinorCurrency(params.totalMinor, params.currency);
  const remainingStr = formatMinorCurrency(params.remainingMinor, params.currency);
  const cohortLine = params.cohortStartDate
    ? `Cohort start date: ${new Date(`${params.cohortStartDate}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}`
    : "Cohort start date: Our admissions team will share your confirmed cohort timetable.";

  const balanceLines =
    params.remainingMinor > 0
      ? [
          `Total programme fee: ${totalStr}`,
          `Remaining balance: ${remainingStr}`,
          params.nextDueAt
            ? `Next scheduled instalment date: ${new Date(params.nextDueAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}`
            : null,
          params.finalDeadline
            ? `Final balance deadline: ${new Date(params.finalDeadline).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} (no automatic charges; manage future payments at ${site}/flexible-payments)`
            : null,
        ].filter(Boolean)
      : [`Total programme fee: ${totalStr} (Paid in full)`];

  let accountSection = "";
  if (params.activationState === "new_account_invited") {
    accountSection = params.activationUrl
      ? `Activate your student account and set your password using this secure link:\n${params.activationUrl}\n\nOnce activated, sign in at ${site}/dashboard to view your programme onboarding and live class details.`
      : `We have prepared your student account. Visit ${site}/forgot-password with this email address to set your password and sign in to ${site}/dashboard.`;
  } else if (params.activationState === "existing_account_linked") {
    accountSection = `This enrolment has been linked to your existing Silicon Edge Consulting account. Sign in at ${site}/sign-in using your existing credentials to access your dashboard. If you forgot your password, reset it at ${site}/forgot-password.`;
  } else {
    accountSection = `Your enrolment is now active on your student dashboard: ${site}/dashboard`;
  }

  return {
    subject: `Payment Confirmed: ${params.courseTitle} (${params.reference})`,
    body: [
      `Hi ${params.customerName},`,
      "",
      `Payment Successful. Welcome to Silicon Edge Consulting!`,
      "",
      `Enrolled programme: ${params.courseTitle}`,
      `Amount paid today: ${paidStr}`,
      ...balanceLines,
      cohortLine,
      `Transaction reference: ${params.reference}`,
      "",
      "Account access & onboarding:",
      accountSection,
      "",
      `Need help? Reply to this email or contact our team at ${support}.`,
      "",
      "Silicon Edge Consulting",
    ].join("\n"),
  };
}
