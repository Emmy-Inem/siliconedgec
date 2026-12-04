/**
 * Closed courses stay published so enrolled students keep their course page, progress and
 * certificates, but they are no longer listed or promoted to new visitors.
 */
export const CLOSED_COURSE_IDS: readonly string[] = [
  // Three-Month Cloud Engineering Bootcamp (replaced by Cloud Engineering - Microsoft Azure).
  "3b1f29ec-8fd4-4ff0-9357-1987b90e6c91",
];

export function isListedCourse(course: { id?: string | null }): boolean {
  return !course?.id || !CLOSED_COURSE_IDS.includes(course.id);
}
