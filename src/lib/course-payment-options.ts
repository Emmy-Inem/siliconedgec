export interface CoursePaymentScheduleInput {
  duration_weeks?: number | null;
  start_date?: string | null;
}

/** Owner rule: no flexible plan has more than four weekly payments. */
export const MAX_WEEKLY_PAYMENTS = 4;

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Marketing estimates follow the server's weekly-plan availability rule.
 * The checkout quote remains authoritative for dates, totals and minor units.
 */
export function availableWeeklyPaymentCount(
  course: CoursePaymentScheduleInput,
  now = new Date(),
): number {
  const weeks = Number(course.duration_weeks ?? 0);
  if (!Number.isInteger(weeks) || weeks < 3 || !course.start_date) return 0;

  const start = new Date(`${course.start_date}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime())) return 0;

  const deadline = new Date(start.getTime() + (weeks - 1) * WEEK_MS);
  const available = Math.min(
    MAX_WEEKLY_PAYMENTS,
    weeks - 1,
    Math.ceil((deadline.getTime() - now.getTime()) / WEEK_MS),
  );

  return Math.max(0, available);
}

export function suggestedWeeklyPaymentCounts(
  course: CoursePaymentScheduleInput,
  now = new Date(),
): number[] {
  const available = availableWeeklyPaymentCount(course, now);
  return [4, 2].filter((count) => count <= available);
}
