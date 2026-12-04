import programmes from "@/data/flagship-programmes.json";

/** Approved curricula from the "SiliconEdge Consulting Training Curricula" document. */
export type Programme = (typeof programmes)[number];
export type ProgrammeWeek = Programme["weeks"][number];

export const PROGRAMMES: readonly Programme[] = programmes;

export function programmeById(id: string | null | undefined): Programme | undefined {
  return PROGRAMMES.find((p) => p.id === id);
}

export function programmeBySlug(slug: string | null | undefined): Programme | undefined {
  return PROGRAMMES.find((p) => p.slug === slug);
}

/** Four teaching weeks per month: weeks 1-4 are Month 1, 5-8 Month 2, 9-12 Month 3. */
export const monthOfWeek = (week: number) => Math.ceil(week / 4);

export interface ProgrammeLesson { title: string; duration: string }
export interface ProgrammeModule { week: number; month: number; title: string; lessons: ProgrammeLesson[] }

/** Each week: topics (instruction), lab (practice), tools; the final week also carries the capstone. */
export function programmeModules(p: Programme): ProgrammeModule[] {
  const last = p.weeks[p.weeks.length - 1]?.week;
  return p.weeks.map((w: ProgrammeWeek) => ({
    week: w.week,
    month: monthOfWeek(w.week),
    title: `Month ${monthOfWeek(w.week)} - Week ${w.week}: ${w.title}`,
    lessons: [
      { title: w.topics, duration: "3 hours" },
      { title: `Lab: ${w.practical}`, duration: "7 hours practice" },
      { title: `Tools and templates: ${w.tools}`, duration: "Reference" },
      ...(w.week === last ? [{ title: `Final capstone project: ${p.capstone}`, duration: "Assessment" }] : []),
    ],
  }));
}

export function programmeWhatsIncluded(p: Programme): string[] {
  return [
    `${p.durationWeeks} weeks | ${p.durationHours} hours: 3 hours of instruction and 7 hours of guided practice each week`,
    "A short knowledge check and a practical submission in every module",
    "Hands-on labs with the tools and templates used at work",
    "Final capstone project demonstrated independently",
    "Certificate of completion after meeting course assessment requirements",
  ];
}

/** Per-course syllabus generated from the same document (served statically, no cloud cost). */
export function programmeSyllabusUrl(slug: string | null | undefined): string | null {
  const p = programmeBySlug(slug);
  return p ? `/syllabi/${p.slug}.pdf` : null;
}
