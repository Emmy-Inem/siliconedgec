import { beforeEach, describe, expect, it, vi } from "vitest";

const ga = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ gaEvent: ga }));

import {
  COURSE_ENQUIRY_DRAFT_KEY, PROGRAMS, dismissRoadmapWelcome, formatProgrammeLength, groupRoadmapByMonth,
  hasMonthStructure, hasRoadmapArrival, markRoadmapArrival, prefillCourseRegistration, programForSlug,
  shouldShowRoadmapWelcome, trackRoadmapLeadSubmitted, type RoadmapModule,
} from "./career-roadmap";
import { safeReferrer } from "./enquiry";

const mod = (title: string, order_index: number, month: number | null, lessons: string[] = []): RoadmapModule =>
  ({ title, order_index, month, lessons });

beforeEach(() => { sessionStorage.clear(); ga.mockReset(); });

describe("groupRoadmapByMonth", () => {
  it("groups only admin-assigned modules and never redistributes weekly modules", () => {
    const months = groupRoadmapByMonth([
      mod("Week 1 - Cloud Foundations", 0, null, ["Intro"]),
      mod("Week 2 - Compute", 1, null, ["VMs"]),
    ]);
    expect(months.map((m) => m.month)).toEqual([1, 2, 3]);
    expect(months.every((m) => m.topics.length === 0 && m.milestones.length === 0)).toBe(true);
  });

  it("orders modules, strips the Month prefix and caps milestones per month", () => {
    const months = groupRoadmapByMonth([
      mod("Month 1: Security Foundations", 1, 1, ["CIA triad", "Threat models"]),
      mod("Networking basics", 0, 1, ["OSI model", "Subnetting"]),
      mod("Month 3 - Capstone", 5, 3, ["Incident response"]),
    ]);
    expect(months[0].topics).toEqual(["Networking basics", "Security Foundations"]);
    expect(months[0].milestones).toEqual(["OSI model", "Subnetting", "CIA triad"]);
    expect(months[1].topics).toEqual([]);
    expect(months[2].topics).toEqual(["Capstone"]);
    expect(hasMonthStructure([mod("x", 0, null)])).toBe(false);
    expect(hasMonthStructure([mod("x", 0, 2)])).toBe(true);
  });
});

describe("formatProgrammeLength", () => {
  it("reports the catalogue duration as recorded", () => {
    expect(formatProgrammeLength(12)).toBe("3 months (12 weeks)");
    expect(formatProgrammeLength(13)).toBe("3 months (13 weeks)");
    expect(formatProgrammeLength(4)).toBe("4 weeks");
    expect(formatProgrammeLength(null)).toBeNull();
    expect(formatProgrammeLength(0)).toBeNull();
  });
});

describe("funnel arrival indicator", () => {
  const slug = PROGRAMS.cybersecurity.slug;

  it("applies only to the course the visitor was redirected to", () => {
    expect(shouldShowRoadmapWelcome(slug)).toBe(false);
    markRoadmapArrival(slug);
    expect(shouldShowRoadmapWelcome(slug)).toBe(true);
    expect(shouldShowRoadmapWelcome(PROGRAMS.ai.slug)).toBe(false);
    expect(shouldShowRoadmapWelcome(undefined)).toBe(false);
  });

  it("stores no personal data and expires", () => {
    markRoadmapArrival(slug, Date.now() - 3 * 60 * 60 * 1000);
    expect(Object.keys(JSON.parse(sessionStorage.getItem("sec_roadmap_arrival")!)).sort()).toEqual(["exp", "slug"]);
    expect(hasRoadmapArrival(slug)).toBe(false);
  });

  it("stays dismissed but still attributes enrolment attempts", () => {
    markRoadmapArrival(slug);
    dismissRoadmapWelcome();
    expect(shouldShowRoadmapWelcome(slug)).toBe(false);
    expect(hasRoadmapArrival(slug)).toBe(true);
  });

  it("maps catalogue slugs back to programmes", () => {
    expect(programForSlug(PROGRAMS.cloud.slug)?.key).toBe("cloud");
    expect(programForSlug("unknown")).toBeNull();
  });
});

describe("prefillCourseRegistration", () => {
  it("fills an empty registration draft", () => {
    prefillCourseRegistration({ name: "Ada Example", email: "ada@example.com", country: "United Kingdom", phone: "7700 900123" });
    expect(JSON.parse(sessionStorage.getItem(COURSE_ENQUIRY_DRAFT_KEY)!)).toEqual({
      name: "Ada Example", email: "ada@example.com", country: "United Kingdom", phone: "7700 900123",
    });
  });

  it("never overwrites details the visitor already entered", () => {
    sessionStorage.setItem(COURSE_ENQUIRY_DRAFT_KEY, JSON.stringify({ name: "Existing", country: "Nigeria", experience: "beginner" }));
    prefillCourseRegistration({ name: "Ada Example", email: "ada@example.com", country: "United Kingdom", phone: "7700 900123" });
    expect(JSON.parse(sessionStorage.getItem(COURSE_ENQUIRY_DRAFT_KEY)!)).toEqual({
      name: "Existing", email: "ada@example.com", country: "Nigeria", experience: "beginner",
    });
  });
});

describe("trackRoadmapLeadSubmitted", () => {
  const params = { program: "ai" as const, course_id: "course-1" };

  it("fires once per new genuine lead, even after a refresh", () => {
    expect(trackRoadmapLeadSubmitted({ id: "lead-1", duplicate: false, isTest: false }, params)).toBe(true);
    expect(trackRoadmapLeadSubmitted({ id: "lead-1", duplicate: false, isTest: false }, params)).toBe(false);
    expect(ga).toHaveBeenCalledTimes(1);
    expect(ga).toHaveBeenCalledWith("lead_submitted", expect.objectContaining({ transaction_id: "roadmap-lead-1", course_id: "course-1" }));
  });

  it("never fires for duplicate or test submissions", () => {
    expect(trackRoadmapLeadSubmitted({ id: "lead-2", duplicate: true, isTest: false }, params)).toBe(false);
    expect(trackRoadmapLeadSubmitted({ id: "lead-3", duplicate: false, isTest: true }, params)).toBe(false);
    expect(ga).not.toHaveBeenCalled();
  });
});

describe("safeReferrer", () => {
  it("keeps origin and path but drops query strings and fragments", () => {
    expect(safeReferrer("https://www.google.com/search?q=ada%40example.com#x")).toBe("https://www.google.com/search");
    expect(safeReferrer("javascript:alert(1)")).toBeUndefined();
    expect(safeReferrer("")).toBeUndefined();
  });
});
