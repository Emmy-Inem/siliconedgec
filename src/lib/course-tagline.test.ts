import { describe, expect, it } from "vitest";
import { courseTagline } from "./course-tagline";

describe("course page sub heading", () => {
  it("shows only the opening sentence of a long description", () => {
    expect(courseTagline("Deploy, secure, monitor and troubleshoot Azure infrastructure at junior administrator level. A 12-week, 120-hour programme for beginners. Each week combines 3 hours of instruction."))
      .toBe("Deploy, secure, monitor and troubleshoot Azure infrastructure at junior administrator level.");
  });
  it("keeps a single-sentence description whole", () => {
    expect(courseTagline("Master the SDLC, agile delivery, backend architecture, RESTful API design, ORMs, and caching layers."))
      .toBe("Master the SDLC, agile delivery, backend architecture, RESTful API design, ORMs, and caching layers.");
  });
  it("returns nothing when there is no description", () => {
    expect(courseTagline(null)).toBe("");
  });
});
