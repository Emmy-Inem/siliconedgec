import {
  gaEvent,
  googleAdsConversion,
  linkedInEvent,
  metaCustomEvent,
  metaEvent,
  setGoogleAdsUserData,
  tikTokEvent,
} from "@/lib/analytics";
import { trackJourney } from "@/lib/journey-tracking";
import { getStoredAffiliateCode } from "@/components/AffiliateTracker";
import { getStoredUtmParams } from "@/hooks/useUtmTracking";
import type { CheckoutPlanId } from "../../supabase/functions/_shared/guest-checkout-core";

const PURCHASE_DEDUP_KEY = "sec_verified_purchases_tracked";

function isNonProductionTraffic(sandbox?: boolean): boolean {
  if (sandbox) return true;
  if (typeof window === "undefined") return true;
  const host = window.location.hostname.toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host.endsWith(".local");
}

function getAttributionContext() {
  const utm = getStoredUtmParams();
  const affiliateCode = getStoredAffiliateCode();
  return {
    ...(utm.utm_source ? { utm_source: utm.utm_source } : {}),
    ...(utm.utm_medium ? { utm_medium: utm.utm_medium } : {}),
    ...(utm.utm_campaign ? { utm_campaign: utm.utm_campaign } : {}),
    ...(affiliateCode ? { has_affiliate: true } : {}),
  };
}

export function trackLandingPageView(program: string) {
  const ctx = getAttributionContext();
  gaEvent("career_roadmap_view", { funnel: "career_roadmap", program, ...ctx });
  metaEvent("ViewContent", { content_category: "career_roadmap", content_name: program });
}

export function trackProgrammeSelected(params: { program: string; courseId?: string; courseTitle?: string }) {
  const ctx = getAttributionContext();
  gaEvent("programme_selected", {
    funnel: "career_roadmap",
    program: params.program,
    course_id: params.courseId,
    course_title: params.courseTitle,
    ...ctx,
  });
  metaEvent("ViewContent", {
    content_type: "product",
    content_ids: params.courseId ? [params.courseId] : undefined,
    content_name: params.courseTitle ?? params.program,
  });
}

export function trackRoadmapViewed(params: { program: string; courseId?: string; courseTitle?: string }) {
  const ctx = getAttributionContext();
  gaEvent("roadmap_viewed", {
    funnel: "career_roadmap",
    program: params.program,
    course_id: params.courseId,
    ...ctx,
  });
  metaCustomEvent("RoadmapViewed", {
    program: params.program,
    course_id: params.courseId,
  });
}

export function trackEnrolNowClicked(params: {
  program: string;
  courseId?: string;
  courseTitle?: string;
  plan: CheckoutPlanId;
  value?: number;
  currency?: string;
  sandbox?: boolean;
}) {
  const ctx = getAttributionContext();
  gaEvent("enrol_now_clicked", {
    funnel: "career_roadmap",
    program: params.program,
    course_id: params.courseId,
    payment_plan: params.plan,
    value: params.value,
    currency: params.currency,
    ...ctx,
  });
  if (isNonProductionTraffic(params.sandbox)) return;
  metaEvent("AddToCart", {
    content_ids: params.courseId ? [params.courseId] : undefined,
    content_name: params.courseTitle ?? params.program,
    content_type: "product",
    value: params.value ?? 0,
    currency: params.currency ?? "NGN",
  });
  tikTokEvent("AddToCart", {
    content_id: params.courseId,
    content_name: params.courseTitle ?? params.program,
    content_type: "product",
    value: params.value ?? 0,
    currency: params.currency ?? "NGN",
  });
}

export function trackPaymentPlanSelected(params: {
  courseId?: string;
  plan: CheckoutPlanId;
  payableToday?: number;
  currency?: string;
}) {
  gaEvent("payment_plan_selected", {
    funnel: "guest_checkout",
    course_id: params.courseId,
    payment_plan: params.plan,
    value: params.payableToday,
    currency: params.currency,
  });
  metaCustomEvent("PaymentPlanSelected", {
    course_id: params.courseId,
    payment_plan: params.plan,
    currency: params.currency,
  });
}

export function trackCheckoutStarted(params: {
  courseId: string;
  courseTitle: string;
  plan: CheckoutPlanId;
  value: number;
  currency: string;
  sandbox?: boolean;
}) {
  const ctx = getAttributionContext();
  void trackJourney("checkout_started");
  gaEvent("begin_checkout", {
    funnel: "guest_checkout",
    course_id: params.courseId,
    payment_plan: params.plan,
    value: params.value,
    currency: params.currency,
    items: [{ item_id: params.courseId, item_name: params.courseTitle, price: params.value }],
    ...ctx,
  });
  if (isNonProductionTraffic(params.sandbox)) return;
  metaEvent("InitiateCheckout", {
    content_ids: [params.courseId],
    content_name: params.courseTitle,
    content_type: "product",
    num_items: 1,
    value: params.value,
    currency: params.currency,
  });
  tikTokEvent("InitiateCheckout", {
    content_id: params.courseId,
    content_name: params.courseTitle,
    content_type: "product",
    value: params.value,
    currency: params.currency,
  });
  googleAdsConversion("InitiateCheckout", {
    value: params.value,
    currency: params.currency,
    items: [{ id: params.courseId, name: params.courseTitle, price: params.value }],
  });
}

export function trackPaymentAttempted(params: {
  courseId: string;
  courseTitle: string;
  plan: CheckoutPlanId;
  value: number;
  currency: string;
  gateway: string;
  sandbox?: boolean;
}) {
  gaEvent("payment_attempted", {
    funnel: "guest_checkout",
    course_id: params.courseId,
    payment_plan: params.plan,
    gateway: params.gateway,
    value: params.value,
    currency: params.currency,
  });
  if (isNonProductionTraffic(params.sandbox)) return;
  metaEvent("AddPaymentInfo", {
    content_ids: [params.courseId],
    content_type: "product",
    value: params.value,
    currency: params.currency,
  });
}

/**
 * Fires purchase conversion events ONLY after server-side payment verification.
 * Strictly deduplicated per transaction reference and suppressed for test/sandbox runs
 * so production reporting is never contaminated.
 */
export async function trackVerifiedPurchaseOnce(params: {
  reference: string;
  courseId: string;
  courseTitle: string;
  plan: string;
  value: number;
  currency: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  sandbox?: boolean;
}): Promise<boolean> {
  if (!params.reference || !Number.isFinite(params.value) || params.value <= 0) return false;

  try {
    const seen: string[] = JSON.parse(sessionStorage.getItem(PURCHASE_DEDUP_KEY) || "[]");
    if (seen.includes(params.reference)) return false;
    sessionStorage.setItem(PURCHASE_DEDUP_KEY, JSON.stringify([...seen, params.reference].slice(-30)));
  } catch {
    /* sessionStorage blocked; proceed cautiously */
  }

  // Never send test or localhost sandbox payments to production ad platforms.
  if (isNonProductionTraffic(params.sandbox)) {
    gaEvent("sandbox_purchase_verified", {
      funnel: "guest_checkout",
      transaction_id: params.reference,
      course_id: params.courseId,
      payment_plan: params.plan,
      value: params.value,
      currency: params.currency,
      test_mode: true,
    });
    return false;
  }

  if (params.customerEmail || params.customerPhone) {
    await setGoogleAdsUserData({
      email: params.customerEmail ?? undefined,
      phone: params.customerPhone ?? undefined,
    });
  }

  googleAdsConversion("Purchase", {
    value: params.value,
    currency: params.currency,
    transaction_id: params.reference,
    items: [{ id: params.courseId, name: params.courseTitle, price: params.value }],
  });

  metaEvent("Purchase", {
    content_ids: [params.courseId],
    content_name: params.courseTitle,
    content_type: "product",
    value: params.value,
    currency: params.currency,
    order_id: params.reference,
  });

  tikTokEvent("CompletePayment", {
    content_type: "product",
    content_id: params.courseId,
    content_name: params.courseTitle,
    value: params.value,
    currency: params.currency,
    description: params.reference,
  });

  linkedInEvent("Purchase", {
    reference: params.reference,
    value: params.value,
    currency: params.currency,
  });

  return true;
}

export function trackPaymentFailed(params: {
  reference?: string;
  courseId?: string;
  reason?: string;
  sandbox?: boolean;
}) {
  void trackJourney("checkout_error", "payment_verification");
  gaEvent("payment_failed", {
    funnel: "guest_checkout",
    course_id: params.courseId,
    reason: params.reason ?? "verification_failed",
    ...(params.sandbox ? { test_mode: true } : {}),
  });
}
