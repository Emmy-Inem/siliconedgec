/**
 * Short hero line for a course page: the opening sentence of the saved
 * description. The full description stays in the Description tab.
 */
export function courseTagline(description?: string | null): string {
  const text = (description ?? "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  const match = text.match(/^.*?[.!?](?=\s+[A-Z])/);
  return (match ? match[0] : text).trim();
}
