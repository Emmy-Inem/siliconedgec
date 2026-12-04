import { describe, expect, it } from "vitest";
import programmes from "./flagship-programmes.json";
import { courses } from "./courses";
import { monthOfWeek, programmeModules, programmeSyllabusUrl, programmeWhatsIncluded } from "@/lib/programme-curriculum";

const byKey = (key: string) => programmes.find((p) => p.key === key)!;

describe("training curricula document programmes", () => {
  it.each([
    ["cloud", "Cloud Engineering - Microsoft Azure", 12, 120],
    ["cybersecurity", "Cybersecurity", 12, 120],
    ["ai", "AI as an Accelerator", 8, 80],
    ["data", "Data Engineering", 12, 120],
  ])("%s matches the document: %s, %i weeks, %i hours", (key, title, weeks, hours) => {
    const p = byKey(key);
    expect(p.title).toBe(title);
    expect(p.durationWeeks).toBe(weeks);
    expect(p.durationHours).toBe(hours);
    expect(p.durationHours).toBe(p.weeks.length * 10); // 3 hours instruction + 7 hours practice per week
    expect(p.weeks.map((w) => w.week)).toEqual(Array.from({ length: weeks }, (_, i) => i + 1));
    expect(p.weeks.every((w) => w.title && w.topics && w.practical && w.tools)).toBe(true);
    expect(p.capstone.length).toBeGreaterThan(40);
  });

  it("is a new Cloud course, leaving the closed bootcamp's id and slug alone", () => {
    expect(byKey("cloud").id).not.toBe("3b1f29ec-8fd4-4ff0-9357-1987b90e6c91");
    expect(byKey("cloud").slug).toBe("cloud-engineering-microsoft-azure");
  });

  it("never publishes internal notes or salary figures in course data", () => {
    const text = JSON.stringify(programmes);
    expect(text).not.toMatch(/confirm product|management confirmation|require approval|₦|£|\$\d/);
  });

  it("builds weekly modules with topics, a lab and tools, plus the capstone in the final week", () => {
    const mods = programmeModules(byKey("ai"));
    expect(mods).toHaveLength(8);
    expect(mods.map((m) => m.month)).toEqual([1, 1, 1, 1, 2, 2, 2, 2]);
    expect(mods[0].title).toBe("Month 1 - Week 1: AI and LLM foundations");
    expect(mods[0].lessons.map((l) => l.title)).toEqual([
      "AI concepts, generative AI, LLMs, capabilities, limitations and hallucinations",
      "Lab: Compare outputs from multiple tools on the same task",
      "Tools and templates: ChatGPT/Claude/Gemini; tool comparison sheet",
    ]);
    expect(mods[7].lessons).toHaveLength(4);
    expect(mods[7].lessons[3].title).toMatch(/^Final capstone project: Build a practical AI-assisted workflow/);
    expect(monthOfWeek(12)).toBe(3);
  });

  it("lists what is included with the programme's own duration", () => {
    expect(programmeWhatsIncluded(byKey("ai"))[0]).toBe("8 weeks | 80 hours: 3 hours of instruction and 7 hours of guided practice each week");
  });

  it("gives each document programme its own syllabus and none to other courses", () => {
    expect(programmeSyllabusUrl("cloud-engineering-microsoft-azure")).toBe("/syllabi/cloud-engineering-microsoft-azure.pdf");
    expect(programmeSyllabusUrl("cloud-engineering-accelerator-4-week-hands-on-bootcamp")).toBeNull();
    expect(programmeSyllabusUrl("software-engineering-backend-dev")).toBeNull();
  });

  it("keeps the AI catalogue fallback aligned with the eight-week programme", () => {
    const ai = courses.find((c) => c.slug === "ai-beginners-llm-productivity");
    expect(ai?.title).toBe("AI as an Accelerator");
    expect(ai?.durationWeeks).toBe(8);
    expect(ai?.durationHours).toBe(80);
    expect(ai?.modules).toHaveLength(8);
  });
});
