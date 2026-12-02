import { gaEvent } from "@/lib/analytics";

export type ProgramKey = "ai" | "cloud" | "cybersecurity";

export interface ProgramConfig {
  key: ProgramKey;
  /** Existing catalogue slug; titles, prices, durations and curriculum come from the database. */
  slug: string;
  label: string;
  headline: string;
  /** Used only until (or if) the catalogue entry cannot be loaded. */
  fallbackTitle: string;
  fallbackDescription: string;
  /** Short subject used in "Your 90-day {x} learning roadmap is ready". */
  subject: string;
  /** One headline per month, summarising that month's weeks in src/data/flagship-programmes.json. */
  monthTitles: readonly [string, string, string];
}

export const PROGRAM_ORDER: ProgramKey[] = ["ai", "cloud", "cybersecurity"];

export const PROGRAMS: Record<ProgramKey, ProgramConfig> = {
  ai: {
    key: "ai",
    slug: "ai-beginners-llm-productivity",
    label: "Artificial Intelligence",
    headline: "Discover What You Could Achieve With AI in 90 Days.",
    fallbackTitle: "Generative AI & Large Language Models",
    fallbackDescription:
      "Discover how to use artificial intelligence, large language models and practical AI tools to improve productivity and develop relevant workplace skills.",
    subject: "AI",
    monthTitles: ["Generative AI Foundations & Prompting", "Multimodal AI, APIs & Custom Assistants", "Automation, Testing & Capstone"],
  },
  cloud: {
    key: "cloud",
    slug: "cloud-engineering-accelerator-4-week-hands-on-bootcamp",
    label: "Cloud Engineering",
    headline: "Build Your Cloud Engineering Skills in 90 Days.",
    fallbackTitle: "Cloud Engineering - Azure",
    fallbackDescription: "Develop practical cloud infrastructure skills and learn how to work with Microsoft Azure.",
    subject: "Cloud Engineering",
    monthTitles: ["Cloud & Azure Foundations", "Networking, Automation & Delivery", "Operations, Reliability & Capstone"],
  },
  cybersecurity: {
    key: "cybersecurity",
    slug: "cybersecurity-fundamentals-network-security",
    label: "Cybersecurity",
    headline: "Start Building Your Cybersecurity Skills in 90 Days.",
    fallbackTitle: "Cybersecurity Fundamentals",
    fallbackDescription:
      "Build foundational cybersecurity and network security skills to understand and address digital threats.",
    subject: "Cybersecurity",
    monthTitles: ["Security & Network Defence Foundations", "Data, Identity & Application Security", "Detection, Incident Response & Capstone"],
  },
};

export const GENERAL_HEADLINE = "See What You Could Achieve in Just 90 Days.";

export function isProgramKey(v: unknown): v is ProgramKey {
  return v === "ai" || v === "cloud" || v === "cybersecurity";
}

export function programForSlug(slug: string | null | undefined): ProgramConfig | null {
  return PROGRAM_ORDER.map((k) => PROGRAMS[k]).find((p) => p.slug === slug) ?? null;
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
  modules: RoadmapModule[];
}

export interface MonthPreview {
  month: 1 | 2 | 3;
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
export function groupRoadmapByMonth(modules: RoadmapModule[], monthTitles?: readonly string[], milestonesPerMonth = 3): MonthPreview[] {
  return ([1, 2, 3] as const).map((month) => {
    const inMonth = modules
      .filter((m) => m.month === month)
      .sort((a, b) => a.order_index - b.order_index);
    const first = inMonth[0];
    if (!first) return { month, title: null, milestones: [] };
    return {
      month,
      title: monthTitles?.[month - 1] || first.title.replace(MODULE_PREFIX, "").trim() || first.title,
      milestones: inMonth.flatMap((m) => m.lessons).filter(Boolean).slice(0, milestonesPerMonth),
    };
  });
}

export function hasMonthStructure(modules: RoadmapModule[]): boolean {
  return modules.some((m) => m.month === 1 || m.month === 2 || m.month === 3);
}

/** Programme length exactly as recorded in the catalogue. */
export function formatProgrammeLength(weeks: number | null | undefined): string | null {
  if (!weeks || weeks <= 0) return null;
  if (weeks >= 12 && weeks <= 14) return "3 months";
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
