import { supabase } from "@/integrations/supabase/client";
import { readFunctionError } from "@/lib/function-error";
import type {
  CheckoutPlanId,
  CourseCheckoutQuote,
  GuestCustomerInput,
} from "../../supabase/functions/_shared/guest-checkout-core";

export type { CheckoutPlanId, CourseCheckoutQuote, GuestCustomerInput };

export interface GuestCheckoutInitResponse {
  sandbox?: boolean;
  authorization_url: string;
  reference: string;
  receipt_token: string;
  gateway: "paystack" | "stripe";
  currency: string;
  payable_today_minor: number;
  total_minor: number;
  fallback?: boolean;
}

export interface GuestCheckoutVerifyResponse {
  sandbox?: boolean;
  verified: boolean;
  pending?: boolean;
  failed?: boolean;
  message?: string;
  error?: string;
  firstConfirmation?: boolean;
  reference?: string;
  courseId?: string;
  courseTitle?: string;
  courseSlug?: string;
  startDate?: string | null;
  durationWeeks?: number | null;
  plan?: CheckoutPlanId;
  currency?: string;
  amountPaidMinor?: number;
  totalMinor?: number;
  remainingMinor?: number;
  nextDueAt?: string | null;
  finalDeadline?: string | null;
  schedule?: Array<{ number: number; amount_minor: number; due_at: string; status: "paid" | "unpaid" }>;
  activationState?: "authenticated_user" | "existing_account_linked" | "new_account_invited";
  customerEmailMasked?: string;
  agreementId?: string | null;
  affiliateTracked?: boolean;
  affiliateCode?: string | null;
  sandboxEmailPreview?: { to: string; subject: string; body: string } | null;
}

export function isLocalSandboxRuntime(): boolean {
  if (typeof window === "undefined") return false;
  return (
    Boolean(import.meta.env.DEV) &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
  );
}

async function callGuestCheckout<T>(body: Record<string, unknown>): Promise<T> {
  if (isLocalSandboxRuntime()) {
    const res = await fetch("/__local_sandbox/guest-checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({ error: "Invalid sandbox response." }));
    if (!res.ok) {
      throw new Error(json?.error || "Unable to reach local checkout sandbox.");
    }
    return json as T;
  }

  const { data, error } = await supabase.functions.invoke("guest-checkout", { body });
  if (error) throw await readFunctionError(error);
  if (data?.error) throw new Error(data.error);
  return data as T;
}

export function fetchGuestCheckoutQuote(params: {
  courseIdOrSlug: string;
  currency: string;
}): Promise<CourseCheckoutQuote & { sandbox?: boolean }> {
  return callGuestCheckout({
    action: "quote",
    course_slug: params.courseIdOrSlug,
    course_id: params.courseIdOrSlug,
    currency: params.currency,
  });
}

export function initializeGuestCheckout(params: {
  courseId: string;
  plan: CheckoutPlanId;
  currency: string;
  customer: GuestCustomerInput;
  termsAccepted: boolean;
  termsVersion: string;
  installmentTermsAccepted: boolean;
  approvedQuote: {
    plan: CheckoutPlanId;
    currency: string;
    total_minor: number;
    payable_today_minor: number;
    deadline: string | null;
  };
  affiliateCode: string | null;
  utm: Record<string, string>;
  authenticatedUserId?: string | null;
}): Promise<GuestCheckoutInitResponse> {
  return callGuestCheckout({
    action: "initialize",
    course_id: params.courseId,
    plan: params.plan,
    currency: params.currency,
    customer: params.customer,
    terms_accepted: params.termsAccepted,
    terms_version: params.termsVersion,
    installment_terms_accepted: params.installmentTermsAccepted,
    approved_quote: params.approvedQuote,
    affiliate_code: params.affiliateCode,
    utm: params.utm,
    authenticated_user_id: params.authenticatedUserId ?? null,
  });
}

export function verifyGuestCheckout(params: {
  reference: string;
  receiptToken: string;
  sessionId?: string | null;
}): Promise<GuestCheckoutVerifyResponse> {
  return callGuestCheckout({
    action: "verify",
    reference: params.reference,
    receipt_token: params.receiptToken,
    session_id: params.sessionId ?? null,
  });
}

export function inspectLocalSandboxSession(params: {
  reference: string;
  receiptToken: string;
}): Promise<{
  sandbox: true;
  reference: string;
  courseTitle: string;
  courseSlug: string;
  plan: CheckoutPlanId;
  gateway: "paystack" | "stripe";
  currency: string;
  payable_today_minor: number;
  total_minor: number;
  customerEmailMasked: string;
  affiliateCode: string | null;
  status: string;
}> {
  return callGuestCheckout({
    action: "sandbox_inspect",
    reference: params.reference,
    receipt_token: params.receiptToken,
  });
}

export function completeLocalSandboxPayment(params: {
  reference: string;
  receiptToken: string;
  outcome: "success" | "failed" | "abandoned";
}): Promise<GuestCheckoutVerifyResponse> {
  return callGuestCheckout({
    action: "sandbox_complete",
    reference: params.reference,
    receipt_token: params.receiptToken,
    outcome: params.outcome,
  });
}
