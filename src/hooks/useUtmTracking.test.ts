import { describe, expect, it } from "vitest";
import { campaignFromParams } from "./useUtmTracking";

const from = (query: string) => campaignFromParams(new URLSearchParams(query));

describe("campaign capture from a landing link", () => {
  it("keeps only the tags of the link that was clicked", () => {
    expect(from("utm_source=newsletter")).toEqual({ utm_source: "newsletter" });
  });
  it("names the ad platform when a link carries only its click marker", () => {
    expect(from("gclid=abc")).toEqual({ utm_source: "google", utm_medium: "cpc" });
    expect(from("fbclid=abc")).toEqual({ utm_source: "facebook", utm_medium: "social" });
  });
  it("prefers the link's own campaign tags over a click marker", () => {
    expect(from("utm_source=partner&utm_campaign=jan&gclid=abc")).toEqual({ utm_source: "partner", utm_campaign: "jan" });
  });
  it("records nothing for an untagged link", () => {
    expect(from("category=cloud")).toBeNull();
  });
});
