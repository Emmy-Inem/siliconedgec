import { describe, expect, it } from "vitest";
import {
  CLOUD_BOOTCAMP_COURSE_ID, certificateNumber, certificateProgramme, durationLabel, issuedLabel, levelLabel, trainingPeriod,
} from "@/lib/certificate-template";

describe("certificate template", () => {
  it("uses the bootcamp template for the closed Cloud Engineering bootcamp", () => {
    const p = certificateProgramme({ id: CLOUD_BOOTCAMP_COURSE_ID, title: "Anything" });
    expect(p.title).toBe("Cloud Engineering Bootcamp");
    expect(p.code).toBe("CE");
    expect(p.focus).toContain("Identity & access");
  });

  it("uses the approved flagship programme titles", () => {
    expect(certificateProgramme({ id: "130b215d-8f37-41d4-8dc2-837a92e1b58c" }).title).toBe("Cyber Security Training Programme");
    expect(certificateProgramme({ id: "20360c5a-2279-4a64-a373-3514f81cb600" }).code).toBe("DE");
    expect(certificateProgramme({ id: "a11b0001-1111-4000-8000-000000000001" }).icon).toBe("ai");
  });

  it("falls back to the course's own title for other courses", () => {
    const p = certificateProgramme({ id: "other", title: "Software Engineering Essentials", category: "Development" });
    expect(p.title).toBe("Software Engineering Essentials");
    expect(p.code).toBe("SEE");
    expect(p.focus).toEqual([]);
  });

  it("formats the training period from enrolment to issue", () => {
    expect(trainingPeriod("2026-07-03T10:00:00Z", "2026-12-01T10:00:00Z")).toBe("July – December 2026");
    expect(trainingPeriod("2026-11-03T10:00:00Z", "2027-01-20T10:00:00Z")).toBe("November 2026 – January 2027");
    expect(trainingPeriod("2026-12-01T10:00:00Z", "2026-12-20T10:00:00Z")).toBe("December 2026");
    expect(trainingPeriod(null, "2026-12-20T10:00:00Z")).toBe("December 2026");
  });

  it("formats duration, level, issue date and certificate number", () => {
    expect(durationLabel(12)).toBe("12 weeks");
    expect(durationLabel(1)).toBe("1 week");
    expect(durationLabel(null)).toBe("Self-paced");
    expect(levelLabel("beginner")).toBe("Beginner");
    expect(levelLabel(null)).toBe("Foundation");
    expect(issuedLabel("2026-12-04T09:00:00Z")).toBe("December 2026");
    const p = certificateProgramme({ id: CLOUD_BOOTCAMP_COURSE_ID });
    expect(certificateNumber(p, "2026-12-04T09:00:00Z", "a1b2c3d4e5f6")).toBe("SEC-CE-2026-A1B2C3D4E5F6");
  });
});
