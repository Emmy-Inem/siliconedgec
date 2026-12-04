/**
 * Content for the Silicon Edge certificate of completion (A4 landscape design).
 * Everything here is derived from saved records (certificate, course, enrollment),
 * so a completed learner's certificate fills itself in.
 */

export type CertificateIcon = "cloud" | "shield" | "database" | "ai" | "award";

export interface CertificateProgramme {
  /** Short code used in the certificate number, e.g. CE in SEC-CE-2026-…. */
  code: string;
  /** Title printed under "has successfully completed the". */
  title: string;
  /** Badge line, e.g. "CLOUD ENGINEERING". */
  badgeLabel: string;
  focus: string[];
  icon: CertificateIcon;
}

/** The closed Cloud Engineering bootcamp, whose students still claim certificates. */
export const CLOUD_BOOTCAMP_COURSE_ID = "3b1f29ec-8fd4-4ff0-9357-1987b90e6c91";

const CLOUD_FOCUS = ["Cloud infrastructure", "Networking", "Identity & access", "Monitoring & deployment"];

const PROGRAMMES: Record<string, CertificateProgramme> = {
  [CLOUD_BOOTCAMP_COURSE_ID]: {
    code: "CE", title: "Cloud Engineering Bootcamp", badgeLabel: "Cloud Engineering", focus: CLOUD_FOCUS, icon: "cloud",
  },
  "1c6b8aa4-a2b0-4990-8241-1f317217ea1f": {
    code: "CE", title: "Cloud Engineering Training Programme", badgeLabel: "Cloud Engineering", focus: CLOUD_FOCUS, icon: "cloud",
  },
  "130b215d-8f37-41d4-8dc2-837a92e1b58c": {
    code: "CS",
    title: "Cyber Security Training Programme",
    badgeLabel: "Cyber Security",
    focus: ["Security fundamentals", "Network security", "Threat detection", "Incident response"],
    icon: "shield",
  },
  "20360c5a-2279-4a64-a373-3514f81cb600": {
    code: "DE",
    title: "Data Engineering Training Programme",
    badgeLabel: "Data Engineering",
    focus: ["Data pipelines", "SQL & transformation", "Data modelling", "Data quality"],
    icon: "database",
  },
  "a11b0001-1111-4000-8000-000000000001": {
    code: "AI",
    title: "Artificial Intelligence Training Programme",
    badgeLabel: "Artificial Intelligence",
    focus: ["AI concepts", "Data preparation", "Model development", "Responsible AI"],
    icon: "ai",
  },
};

export interface CertificateCourse {
  id: string;
  title?: string | null;
  category?: string | null;
}

function iconForCategory(category: string | null | undefined, title: string): CertificateIcon {
  const text = `${category ?? ""} ${title}`.toLowerCase();
  if (/cloud|azure|aws|devops/.test(text)) return "cloud";
  if (/cyber|security/.test(text)) return "shield";
  if (/data|sql|analytics/.test(text)) return "database";
  if (/\bai\b|artificial|machine learning|llm/.test(text)) return "ai";
  return "award";
}

function initials(title: string): string {
  const letters = title
    .split(/[^A-Za-z]+/)
    .filter((w) => w.length > 2 || /^[A-Z]{2,}$/.test(w))
    .map((w) => w[0].toUpperCase())
    .join("");
  return (letters || "SE").slice(0, 3);
}

/** Flagship programmes use the approved templates; any other course uses its own title. */
export function certificateProgramme(course: CertificateCourse | null | undefined): CertificateProgramme {
  const known = course?.id ? PROGRAMMES[course.id] : undefined;
  if (known) return known;
  const title = course?.title?.trim() || "Silicon Edge Training Programme";
  return { code: initials(title), title, badgeLabel: title, focus: [], icon: iconForCategory(course?.category, title) };
}

const monthYear = (d: Date) => d.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const month = (d: Date) => d.toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });

function validDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "July – December 2026", "November 2026 – January 2027" or a single month. */
export function trainingPeriod(startedAt: string | null | undefined, issuedAt: string): string {
  const end = validDate(issuedAt) ?? new Date();
  const start = validDate(startedAt);
  if (!start || start > end) return monthYear(end);
  const sameMonth = start.getUTCFullYear() === end.getUTCFullYear() && start.getUTCMonth() === end.getUTCMonth();
  if (sameMonth) return monthYear(end);
  if (start.getUTCFullYear() === end.getUTCFullYear()) return `${month(start)} – ${monthYear(end)}`;
  return `${monthYear(start)} – ${monthYear(end)}`;
}

export function issuedLabel(issuedAt: string): string {
  return monthYear(validDate(issuedAt) ?? new Date());
}

export function durationLabel(weeks: number | null | undefined): string {
  if (!weeks || weeks <= 0) return "Self-paced";
  return `${weeks} week${weeks === 1 ? "" : "s"}`;
}

export function levelLabel(difficulty: string | null | undefined): string {
  const value = difficulty?.trim();
  if (!value) return "Foundation";
  return value
    .split(/[\s_-]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

/** e.g. SEC-CE-2026-A1B2C3D4E5F6; the verification code keeps it unique and checkable. */
export function certificateNumber(programme: CertificateProgramme, issuedAt: string, verificationCode: string): string {
  const year = (validDate(issuedAt) ?? new Date()).getUTCFullYear();
  return `SEC-${programme.code}-${year}-${verificationCode.toUpperCase()}`;
}
