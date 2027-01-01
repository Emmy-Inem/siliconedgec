import { supabase } from "@/integrations/supabase/client";
import { googleAdsConversion } from "@/lib/analytics";

/** Automatic new-lead alert emails are paused; leads still save and appear in the admin Leads Hub. */
export const LEAD_ALERT_EMAILS_ENABLED = false;

export type EnquiryType = "contact" | "business" | "course" | "roadmap";
const ATTR_KEYS = [
  "gclid",
  "gbraid",
  "wbraid",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const;

/** Referring page without its query string or fragment, which can carry tokens or personal data. */
export function safeReferrer(referrer: string | null | undefined): string | undefined {
  if (!referrer) return undefined;
  try {
    const u = new URL(referrer);
    if (u.protocol !== "http:" && u.protocol !== "https:") return undefined;
    return `${u.origin}${u.pathname}`.slice(0, 200);
  } catch {
    return undefined;
  }
}

/** Campaign attribution only - never personal data. */
export function collectAttribution(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const stored = JSON.parse(localStorage.getItem("sec_utm_params") || "{}");
    const s = stored?.value ?? stored ?? {};
    ATTR_KEYS.forEach((k) => {
      if (typeof s[k] === "string" && s[k]) out[k] = s[k].slice(0, 200);
    });
  } catch {
    /* ignore */
  }
  try {
    const url = new URLSearchParams(window.location.search);
    ATTR_KEYS.forEach((k) => {
      const v = url.get(k);
      if (v) out[k] = v.slice(0, 200);
    });
    if (out.gclid) sessionStorage.setItem("sec_gclid", out.gclid);
    else {
      const g = sessionStorage.getItem("sec_gclid");
      if (g) out.gclid = g;
    }
    out.landing_path = window.location.pathname.slice(0, 200);
    const ref = safeReferrer(document.referrer);
    if (ref) out.referrer = ref;
  } catch {
    /* ignore */
  }
  return out;
}

export function newSubmissionKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Test entries: an address/name explicitly marked as a test never counts as a genuine lead. */
export function isTestEnquiry(name: string, email: string) {
  return /\[test\]/i.test(name) || /\+test@/i.test(email);
}

const MESSAGES: Record<string, string> = {
  rate_limited: "You've sent several enquiries in a short time. Please wait a few minutes and try again.",
  invalid_phone: "Please choose your country and enter a valid phone number.",
  invalid_email: "Please enter a valid email address.",
  invalid_course: "This programme isn't available right now. Please choose another programme or try again shortly.",
};

export async function submitEnquiry(
  type: EnquiryType,
  fields: Record<string, unknown>,
  submissionKey: string,
): Promise<{ id: string; duplicate: boolean; isTest: boolean }> {
  const name = String(fields.contact_name ?? "");
  const email = String(fields.email ?? "");
  const { data, error } = await (supabase.rpc as any)("submit_enquiry", {
    p: {
      ...fields,
      lead_type: type,
      submission_key: submissionKey,
      source_page: typeof window !== "undefined" ? window.location.pathname : null,
      attribution: collectAttribution(),
      is_test: isTestEnquiry(name, email),
    },
  });
  if (error) {
    const code = Object.keys(MESSAGES).find((k) => error.message?.includes(k));
    throw new Error(code ? MESSAGES[code] : "We couldn't save your enquiry. Please check your details and try again.");
  }
  const d = (data ?? {}) as { id: string; duplicate: boolean; is_test?: boolean };
  // The server's test flag is authoritative; a missing flag is treated as test (fail closed).
  const res = { id: d.id, duplicate: !!d.duplicate, isTest: d.is_test !== false || isTestEnquiry(name, email) };
  // Fire-and-forget side channels; never affect the saved enquiry.
  if (LEAD_ALERT_EMAILS_ENABLED && !res.duplicate) {
    // Recipient is fixed server-side; callers can only name the saved enquiry.
    supabase.functions.invoke("notify-business-lead", { body: { lead_id: res.id } }).catch(() => {});
  }
  return res;
}

/** Exactly one Lead conversion per newly persisted enquiry. */
export function trackLeadOnce(res: { id: string; duplicate: boolean; isTest: boolean }, formType: string) {
  // Duplicates and test entries (as decided by the server) never count as Google Ads conversions.
  if (res.duplicate || res.isTest !== false) return;
  try {
    googleAdsConversion("Lead", { value: 0, currency: "GBP", form_type: formType, transaction_id: `lead-${res.id}` });
  } catch {
    /* Tracking must never affect a saved enquiry. */
  }
}

const sentRegistrations = new Set<string>();
/** GA4 and Ads course_registration_completed: only for a new, real, server-confirmed row, once per submission id. */
export function trackCourseRegistrationOnce(
  res: { id: string; duplicate: boolean; isTest: boolean },
  courseId: string,
) {
  if (!res?.id || res.duplicate || res.isTest !== false || sentRegistrations.has(res.id)) return;
  sentRegistrations.add(res.id);
  try {
    googleAdsConversion("CourseRegistrationCompleted", {
      value: 0,
      currency: "GBP",
      course_id: courseId,
      transaction_id: `reg-${res.id}`,
    });
  } catch {
    /* never affect the saved row */
  }
}
