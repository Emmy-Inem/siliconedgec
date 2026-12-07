import { describe, expect, it } from "vitest";
import type { AudienceAnalytics } from "./audience-analytics";
import { partitionAudienceVisits, summarizeAudienceVisits, type AudienceVisitRow } from "./audience-visits";

const UA = "Mozilla/5.0 (Windows NT 10.0) Chrome/143.0.0.0 Safari/537.36";
function visit(id: string, overrides: Partial<AudienceVisitRow> & { form_data?: Record<string, unknown> } = {}): AudienceVisitRow {
  return {
    id,
    created_at: `2026-12-05T10:${id.padStart(2, "0")}:00.000Z`,
    landing_page: `/page-${id}`,
    referrer: null,
    utm_source: null,
    utm_medium: null,
    form_type: "pageview",
    user_id: null,
    ...overrides,
    form_data: { path: `/page-${id}`, visitor_id: `visitor-${id}`, country: "SG", user_agent: UA, ...overrides.form_data },
  };
}
function burst(count: number) {
  return Array.from({ length: count }, (_, index) => visit(String(index + 1)));
}
const base: AudienceAnalytics = {
  signups: 2,
  visitors: 999,
  pageviews: 999,
  unidentifiedViews: 0,
  loggedInPeople: 1,
  pages: [],
  countries: [],
  devices: [],
  sources: [],
  daily: [{ day: "2026-12-05", signups: 2, views: 999, visitors: 999, logins: 1 }],
};

describe("audience traffic quality", () => {
  it("hides a matching burst of eight direct, single-page browser IDs", () => {
    const result = partitionAudienceVisits(burst(8), "Africa/Lagos");
    expect(result.kept).toHaveLength(0);
    expect(result.excluded).toHaveLength(8);
  });

  it("keeps seven similar direct visits because the burst threshold is not met", () => {
    expect(partitionAudienceVisits(burst(7)).kept).toHaveLength(7);
  });

  it("keeps Google referrals out of direct-traffic automation groups", () => {
    const rows = [...burst(7), visit("8", { referrer: "https://www.google.com/" })];
    const result = partitionAudienceVisits(rows);
    expect(result.kept).toHaveLength(8);
    expect(result.excluded).toHaveLength(0);
  });

  it("keeps the group when one browser has a genuine multi-page journey", () => {
    const rows = burst(8);
    rows.push(visit("9", { landing_page: "/courses", form_data: { path: "/courses", visitor_id: "visitor-1", country: "SG", user_agent: UA } }));
    expect(partitionAudienceVisits(rows).kept).toHaveLength(9);
  });

  it("keeps the entire matching group even when eight other browsers have single-page visits", () => {
    const rows = burst(9);
    rows.push(visit("10", { form_data: { visitor_id: "visitor-1", path: "/courses" } }));
    expect(partitionAudienceVisits(rows).excluded).toHaveLength(0);
    expect(partitionAudienceVisits(rows).kept).toHaveLength(10);
  });

  it("does not combine matching signatures across local calendar days", () => {
    const rows = burst(8).map((row, index) => ({ ...row, created_at: index < 4 ? "2026-12-05T22:59:00Z" : "2026-12-05T23:01:00Z" }));
    expect(partitionAudienceVisits(rows, "Africa/Lagos").excluded).toHaveLength(0);
  });

  it("excludes test, preview, admin and declared crawler records", () => {
    const rows = [
      visit("1", { form_data: { is_test: true } }),
      visit("2", { form_data: { tracking_host: "id-preview--example.lovable.app" } }),
      visit("3", { landing_page: "/admin/analytics", form_data: { path: "/admin/analytics" } }),
      visit("4", { form_data: { user_agent: "ExampleBot/1.0" } }),
    ];
    expect(partitionAudienceVisits(rows).recorded).toHaveLength(0);
  });
});

describe("accurate audience summaries", () => {
  it("preserves signup and login figures while replacing contaminated visit totals", () => {
    const genuine = visit("genuine", { created_at: "2026-12-05T11:00:00.000Z", landing_page: "/courses/cloud", referrer: "https://www.google.com/", form_data: { path: "/courses/cloud", visitor_id: "real-1", country: "NG", user_agent: UA } });
    const result = summarizeAudienceVisits([...burst(8), genuine], base, "Africa/Lagos", [{ id: "course-id", slug: "cloud", title: "Cloud Engineering" }]);
    expect(result.signups).toBe(2);
    expect(result.loggedInPeople).toBe(1);
    expect(result.pageviews).toBe(1);
    expect(result.visitors).toBe(1);
    expect(result.automatedViews).toBe(8);
    expect(result.recordedPageviews).toBe(9);
    expect(result.countries).toEqual([{ name: "NG", views: 1, visitors: 1 }]);
    expect(result.courses).toEqual([{ name: "Cloud Engineering", views: 1, visitors: 1 }]);
    expect(result.daily[0]).toMatchObject({ signups: 2, logins: 1, views: 1, visitors: 1 });
  });
});
