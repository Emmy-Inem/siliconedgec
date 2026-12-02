import { describe, expect, it } from "vitest";
import programmes from "./flagship-programmes.json";
import { courses } from "./courses";

describe("three-month flagship programmes", () => {
  for (const key of ["cloud", "ai", "cybersecurity"]) {
    it(`${key} has exactly twelve teaching weeks across three months`, () => {
      const programme = programmes.find((p) => p.key === key);
      expect(programme?.durationWeeks).toBe(12);
      expect(programme?.weeks.map((w) => w.week)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      expect([1, 2, 3].map((month) => programme?.weeks.filter((w) => w.month === month).length)).toEqual([4, 4, 4]);
    });

    it(`${key} has a realistic 120-hour workload and final capstone assessment`, () => {
      const programme = programmes.find((p) => p.key === key);
      expect(programme?.durationHours).toBe(120);
      expect(programme?.weeks.reduce((sum, w) => sum + w.guidedHours, 0)).toBe(48);
      expect(programme?.weeks.reduce((sum, w) => sum + w.practiceHours, 0)).toBe(72);
      expect(programme?.weeks[11].deliverable.startsWith("Assessment:")).toBe(true);
      expect(programme?.weeks.every((w) => w.topics.length === 2 && w.deliverable.length > 0)).toBe(true);
    });
  }

  it("keeps the AI catalogue fallback aligned with the twelve-week programme", () => {
    const ai = courses.find((c) => c.slug === "ai-beginners-llm-productivity");
    expect(ai?.durationWeeks).toBe(12);
    expect(ai?.durationHours).toBe(120);
    expect(ai?.modules.length).toBe(12);
  });
});