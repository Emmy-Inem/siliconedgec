import { describe, expect, it } from "vitest";
import { careerGuideForCourse } from "./course-careers";

const ACTIVE_COURSE_SLUGS = [
  "cloud-engineering-microsoft-azure",
  "cloud-engineering-accelerator-4-week-hands-on-bootcamp",
  "cybersecurity-fundamentals-network-security",
  "ai-beginners-llm-productivity",
  "data-engineering-sql-etl-warehousing",
  "software-engineering-backend-dev",
];

describe("course career guidance", () => {
  it.each(ACTIVE_COURSE_SLUGS)("gives %s pathways and two linked salary benchmarks", (slug) => {
    const guide = careerGuideForCourse({ slug });
    expect(guide.pathways.length).toBeGreaterThanOrEqual(4);
    expect(guide.benchmarks.map((item) => item.region)).toEqual(["United States", "United Kingdom"]);
    for (const benchmark of guide.benchmarks) {
      expect(benchmark.sourceUrl).toMatch(/^https:\/\//);
      expect(benchmark.salary).toMatch(/published 2026|starter to/);
    }
  });

  it("uses the exact official 2025 U.S. software developer median", () => {
    const guide = careerGuideForCourse({ slug: "software-engineering-backend-dev" });
    expect(guide.benchmarks[0].salary).toBe("$135,980 median annual pay, latest official figure (published 2026)");
    expect(guide.benchmarks[0].sourceUrl).toBe("https://www.bls.gov/ooh/computer-and-information-technology/software-developers.htm");
  });

  it("does not present the AI literacy course as an AI engineering qualification", () => {
    const guide = careerGuideForCourse({ slug: "ai-beginners-llm-productivity" });
    expect(guide.note).toContain("not an AI engineering or MLOps qualification");
    expect(guide.benchmarks.every((item) => item.role.includes("adjacent"))).toBe(true);
  });
});
