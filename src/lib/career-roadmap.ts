import { gaEvent } from "@/lib/analytics";
import { installmentSchedule } from "../../supabase/functions/_shared/installment-schedule";

export type ProgramKey = "ai" | "cloud" | "cybersecurity";

export interface RoadmapInstructor {
  id: string;
  name: string;
  role: string | null;
  avatar_url: string | null;
}

export interface ProgramConfig {
  key: ProgramKey;
  /** Existing catalogue slug; titles, prices, durations and curriculum come from the database. */
  slug: string;
  label: string;
  headline: string;
  /** Used only until (or if) the catalogue entry cannot be loaded. */
  fallbackTitle: string;
  /** Outcome-focused summary for the landing page cards. */
  outcomeSummary: string;
  fallbackDescription: string;
  /** Key learning benefits (duration highlight is derived dynamically from DB duration_weeks when available). */
  highlights: readonly string[];
  /** Short subject used in "Your 90-day {x} learning roadmap is ready". */
  subject: string;
  /** One headline per teaching month, summarising that month's weeks in src/data/flagship-programmes.json. */
  monthTitles: readonly string[];
  /** Journey length used in copy, e.g. "Your 90-day roadmap". */
  journey: "90-day" | "8-week";
  /** Earlier catalogue slugs whose leads still belong to this programme. */
  legacySlugs?: readonly string[];
}

export const PROGRAM_ORDER: ProgramKey[] = ["cloud", "cybersecurity", "ai"];

export const PROGRAMS: Record<ProgramKey, ProgramConfig> = {
  cloud: {
    key: "cloud",
    slug: "cloud-engineering-microsoft-azure",
    legacySlugs: ["cloud-engineering-accelerator-4-week-hands-on-bootcamp"],
    label: "Cloud Engineering",
    headline: "Build Real Tech Skills. Learn Directly from Industry Professionals.",
    fallbackTitle: "Cloud Engineering - Microsoft Azure",
    outcomeSummary:
      "Build, deploy, secure and manage Microsoft Azure infrastructure through practical labs and expert-led training.",
    fallbackDescription:
      "Build, deploy, secure and manage Microsoft Azure infrastructure through practical labs and expert-led training.",
    highlights: [
      "Hands-on Microsoft Azure labs",
      "Practical infrastructure deployment",
      "Assessed portfolio project",
      "Instructor guidance and feedback",
    ],
    subject: "Cloud Engineering",
    monthTitles: ["Cloud Foundations, Identity & Governance", "Compute, Storage & Networking", "Monitoring, Automation & Capstone"],
    journey: "90-day",
  },
  cybersecurity: {
    key: "cybersecurity",
    slug: "cybersecurity-fundamentals-network-security",
    label: "Cybersecurity",
    headline: "Build Real Tech Skills. Learn Directly from Industry Professionals.",
    fallbackTitle: "Cybersecurity",
    outcomeSummary:
      "Learn to investigate security alerts, analyse logs, identify vulnerabilities and respond to simulated security incidents.",
    fallbackDescription:
      "Learn to investigate security alerts, analyse logs, identify vulnerabilities and respond to simulated security incidents.",
    highlights: [
      "Practical cybersecurity labs",
      "Threat detection and investigation",
      "Simulated incident response project",
      "Instructor guidance and feedback",
    ],
    subject: "Cybersecurity",
    monthTitles: ["Security Foundations, Networks & Identity", "Threats, Vulnerabilities & SOC Operations", "Incident Response, Threat Hunting & Capstone"],
    journey: "90-day",
  },
  ai: {
    key: "ai",
    slug: "ai-beginners-llm-productivity",
    label: "Artificial Intelligence",
    headline: "Build Real Tech Skills. Learn Directly from Industry Professionals.",
    fallbackTitle: "AI as an Accelerator",
    outcomeSummary:
      "Learn to use artificial intelligence to improve productivity, automate routine tasks and build practical AI-assisted workflows.",
    fallbackDescription:
      "Learn to use artificial intelligence to improve productivity, automate routine tasks and build practical AI-assisted workflows.",
    highlights: [
      "No coding experience required",
      "Practical AI tools and workflows",
      "Professional productivity applications",
      "Applied AI capstone project",
    ],
    subject: "AI",
    monthTitles: ["AI Foundations, Prompting & Research", "Content, Data, Automation & Capstone"],
    journey: "8-week",
  },
};

/** Capitalised journey label for buttons and titles, e.g. "90-Day". */
export function journeyTitle(journey: ProgramConfig["journey"] | undefined): string {
  return journey === "8-week" ? "8-Week" : "90-Day";
}

export const GENERAL_HEADLINE = "Build Real Tech Skills. Learn Directly from Industry Professionals.";

export const HERO_SUPPORTING_TEXT =
  "Gain practical experience through live instructor-led classes, hands-on projects and professional guidance in Cloud Engineering, Cybersecurity and Artificial Intelligence.";

export function isProgramKey(v: unknown): v is ProgramKey {
  return v === "ai" || v === "cloud" || v === "cybersecurity";
}

export function programForSlug(slug: string | null | undefined): ProgramConfig | null {
  if (!slug) return null;
  return PROGRAM_ORDER.map((k) => PROGRAMS[k]).find((p) => p.slug === slug || p.legacySlugs?.includes(slug)) ?? null;
}

/* ───────────────────────────── roadmap data ───────────────────────────── */

export interface RoadmapModule {
  title: string;
  order_index: number;
  month: number | null;
  lessons: string[];
}

export interface RoadmapCourse {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string | null;
  price: number | null;
  discount_price: number | null;
  duration_weeks: number | null;
  duration_hours: number | null;
  thumbnail_url: string | null;
  start_date: string | null;
  instructor?: RoadmapInstructor | null;
  modules: RoadmapModule[];
}

export interface CardInstallmentEligibility {
  eligible4: boolean;
  eligible2: boolean;
  hasInstallments: boolean;
  /** Lowest eligible instalment in NGN (rounded to nearest whole unit), or null if full-only. */
  startingInstallmentNgn: number | null;
  twoInstallmentNgn: number | null;
  fourInstallmentNgn: number | null;
  recommendedPlan: "installment_4" | "installment_2" | "full";
  finalDeadlineIso: string | null;
}

/**
 * Checks instalment eligibility directly against the shared `installmentSchedule`
 * rules so cards never display unsupported instalment options.
 */
export function getCardInstallmentEligibility(
  course: Pick<RoadmapCourse, "price" | "start_date" | "duration_weeks"> | undefined,
  now = new Date(),
): CardInstallmentEligibility {
  const priceNgn = Number(course?.price ?? 0);
  if (!course || !Number.isFinite(priceNgn) || priceNgn <= 0 || !course.start_date || !course.duration_weeks) {
    return {
      eligible4: false,
      eligible2: false,
      hasInstallments: false,
      startingInstallmentNgn: null,
      twoInstallmentNgn: null,
      fourInstallmentNgn: null,
      recommendedPlan: "full",
      finalDeadlineIso: null,
    };
  }

  const totalKobo = Math.round(priceNgn * 100);
  let eligible4 = false;
  let eligible2 = false;
  let fourInstallmentNgn: number | null = null;
  let twoInstallmentNgn: number | null = null;
  let finalDeadlineIso: string | null = null;

  try {
    const s4 = installmentSchedule(course.start_date, course.duration_weeks, 4, totalKobo, now);
    eligible4 = true;
    fourInstallmentNgn = Math.round(s4.payments[0].amount_minor / 100);
    finalDeadlineIso = s4.deadline;
  } catch {
    eligible4 = false;
  }

  try {
    const s2 = installmentSchedule(course.start_date, course.duration_weeks, 2, totalKobo, now);
    eligible2 = true;
    twoInstallmentNgn = Math.round(s2.payments[0].amount_minor / 100);
    if (!finalDeadlineIso) finalDeadlineIso = s2.deadline;
  } catch {
    eligible2 = false;
  }

  const hasInstallments = eligible4 || eligible2;
  const startingInstallmentNgn = eligible4 ? fourInstallmentNgn : eligible2 ? twoInstallmentNgn : null;
  const recommendedPlan = eligible4 ? "installment_4" : eligible2 ? "installment_2" : "full";

  return {
    eligible4,
    eligible2,
    hasInstallments,
    startingInstallmentNgn,
    twoInstallmentNgn,
    fourInstallmentNgn,
    recommendedPlan,
    finalDeadlineIso,
  };
}

export function formatCohortStartDate(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  const parsed = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate);
  if (!Number.isFinite(parsed.getTime())) return null;
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export interface MonthPreview {
  month: number;
  /** Null when no module is assigned to this month yet. */
  title: string | null;
  /** First few lesson titles of the month, shown as check-marked highlights. */
  milestones: string[];
}

const MODULE_PREFIX = /^\s*(?:month\s*[1-3]\s*[:.\-–—]?\s*)?(?:week\s*\d+\s*[:.\-–—]?\s*)?/i;

/**
 * One title per month: the programme's month headline, or the month's first module title.
 * Unassigned weekly modules are never redistributed: a month without modules has no title.
 */
export function groupRoadmapByMonth(
  modules: RoadmapModule[],
  monthTitles?: readonly string[],
  milestonesPerMonth = 3,
  monthCount = 3,
): MonthPreview[] {
  return Array.from({ length: monthCount }, (_, i) => i + 1).map((month) => {
    const inMonth = modules
      .filter((m) => m.month === month)
      .sort((a, b) => a.order_index - b.order_index);
    const first = inMonth[0];
    if (!first) return { month, title: null, milestones: [] };
    // One highlight per week (its first lesson) so the month reads as a progression, not one week's detail.
    const perWeek = inMonth.map((m) => m.lessons[0]).filter(Boolean);
    const pool = perWeek.length >= 2 ? perWeek : inMonth.flatMap((m) => m.lessons).filter(Boolean);
    return {
      month,
      title: monthTitles?.[month - 1] || first.title.replace(MODULE_PREFIX, "").trim() || first.title,
      milestones: pool.slice(0, milestonesPerMonth),
    };
  });
}

/** Teaching months for a programme length: 8 weeks is two months, 12 weeks is three. */
export function roadmapMonthCount(weeks: number | null | undefined): number {
  if (!weeks || weeks <= 0) return 3;
  return Math.min(3, Math.max(1, Math.ceil(weeks / 4)));
}

export function hasMonthStructure(modules: RoadmapModule[]): boolean {
  return modules.some((m) => m.month === 1 || m.month === 2 || m.month === 3);
}

/** Programme length exactly as recorded in the catalogue. */
export function formatProgrammeLength(weeks: number | null | undefined): string | null {
  if (!weeks || weeks <= 0) return null;
  return `${weeks} week${weeks === 1 ? "" : "s"}`;
}

/* ─────────────────────── funnel arrival (session-scoped) ─────────────────────── */

const ARRIVAL_KEY = "sec_roadmap_arrival";
const ARRIVAL_TTL_MS = 2 * 60 * 60 * 1000;

interface Arrival { slug: string; exp: number; dismissed?: boolean }

function readArrival(): Arrival | null {
  try {
    const a = JSON.parse(sessionStorage.getItem(ARRIVAL_KEY) || "null") as Arrival | null;
    if (!a || typeof a.slug !== "string" || typeof a.exp !== "number") return null;
    if (Date.now() > a.exp) { sessionStorage.removeItem(ARRIVAL_KEY); return null; }
    return a;
  } catch {
    return null;
  }
}

/** Marks this tab as having arrived from the funnel for one course. No personal data is stored. */
export function markRoadmapArrival(slug: string, now = Date.now()) {
  try { sessionStorage.setItem(ARRIVAL_KEY, JSON.stringify({ slug, exp: now + ARRIVAL_TTL_MS })); } catch { /* ignore */ }
}

export function hasRoadmapArrival(slug: string | null | undefined): boolean {
  const a = readArrival();
  return !!a && !!slug && a.slug === slug;
}

export function shouldShowRoadmapWelcome(slug: string | null | undefined): boolean {
  const a = readArrival();
  return !!a && !!slug && a.slug === slug && !a.dismissed;
}

export function dismissRoadmapWelcome() {
  const a = readArrival();
  if (!a) return;
  try { sessionStorage.setItem(ARRIVAL_KEY, JSON.stringify({ ...a, dismissed: true })); } catch { /* ignore */ }
}

/* ───────────────────────── registration prefill ───────────────────────── */

/** Same session draft the course registration dialog already restores. */
export const COURSE_ENQUIRY_DRAFT_KEY = "sec_course_enquiry_draft";

/** Prefill the course registration form for this tab without replacing anything the visitor already typed. */
export function prefillCourseRegistration(input: { name: string; email: string; country?: string; phone?: string }) {
  try {
    const existing = JSON.parse(sessionStorage.getItem(COURSE_ENQUIRY_DRAFT_KEY) || "{}") as Record<string, unknown>;
    const next: Record<string, unknown> = { ...existing };
    const fill = (k: string, v: string | undefined) => {
      if (v && !(typeof existing[k] === "string" && (existing[k] as string).trim())) next[k] = v;
    };
    fill("name", input.name);
    fill("email", input.email);
    // Country and number only travel together, so the dialog's dial code always matches.
    if (input.phone && input.country && !existing.phone && !existing.country) {
      next.country = input.country;
      next.phone = input.phone;
    }
    sessionStorage.setItem(COURSE_ENQUIRY_DRAFT_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
}

/* ─────────────────────────────── analytics ─────────────────────────────── */

const firedOnce = new Set<string>();

/** GA4 funnel event, at most once per key per page load. Parameters must never carry personal data. */
export function roadmapEventOnce(key: string, name: string, params: Record<string, string | number | boolean | undefined>) {
  if (firedOnce.has(key)) return;
  firedOnce.add(key);
  try { gaEvent(name, { funnel: "career_roadmap", ...params }); } catch { /* tracking never blocks the visitor */ }
}

const SUBMITTED_KEY = "sec_roadmap_leads_tracked";

/** lead_submitted: only for a newly saved, non-test lead, once per lead id even across refreshes. */
export function trackRoadmapLeadSubmitted(res: { id: string; duplicate: boolean; isTest: boolean }, params: { program: ProgramKey; course_id: string }) {
  if (!res?.id || res.duplicate || res.isTest !== false) return false;
  try {
    const seen: string[] = JSON.parse(sessionStorage.getItem(SUBMITTED_KEY) || "[]");
    if (seen.includes(res.id)) return false;
    sessionStorage.setItem(SUBMITTED_KEY, JSON.stringify([...seen, res.id].slice(-20)));
  } catch { /* storage blocked: the per-id in-memory guard below still applies */ }
  roadmapEventOnce(`lead_submitted:${res.id}`, "lead_submitted", { ...params, transaction_id: `roadmap-${res.id}` });
  return true;
}
