import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadAudienceAnalytics } from "./audience-report";
import type { AudienceAnalytics } from "./audience-analytics";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: mocks }));

const range = { p_from: "2026-12-05T00:00:00Z", p_to: "2026-12-06T00:00:00Z", p_tz: "UTC" };
const base: AudienceAnalytics = {
  signups: 2, loggedInPeople: 1, visitors: 99, pageviews: 99,
  unidentifiedViews: 0, pages: [], countries: [], devices: [], sources: [], daily: [],
};
function query(result: Record<string, unknown>) {
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "gte", "lt", "in", "order"]) chain[method] = vi.fn(() => chain);
  chain.range = vi.fn().mockResolvedValue(result);
  chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return chain;
}

describe("compatible audience reports", () => {
  beforeEach(() => vi.resetAllMocks());

  it("uses the filtered server report without downloading private raw visits", async () => {
    const server = { ...base, qualityVersion: 1, pageviews: 3, visitors: 2 };
    mocks.rpc.mockResolvedValue({ data: server, error: null });
    expect(await loadAudienceAnalytics(range)).toEqual(server);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("summarizes legacy visits without replacing authoritative signups and logins", async () => {
    mocks.rpc.mockResolvedValue({ data: base, error: null });
    mocks.from.mockReturnValueOnce(query({ data: [{
      id: "visit-1", created_at: "2026-12-05T10:00:00Z", landing_page: "/courses/cloud",
      form_type: "pageview", user_id: null, referrer: "https://www.google.com/", utm_source: null,
      form_data: { path: "/courses/cloud", visitor_id: "browser-1", country: "GB" },
    }], error: null })).mockReturnValueOnce(query({ data: [{ id: "course-1", slug: "cloud", title: "Cloud Engineering" }], error: null }));
    const result = await loadAudienceAnalytics(range);
    expect(result).toMatchObject({ signups: 2, loggedInPeople: 1, pageviews: 1, visitors: 1, qualityVersion: 1 });
    expect(result.courses).toEqual([{ name: "Cloud Engineering", views: 1, visitors: 1 }]);
  });

  it("does not download private visits when server authorization fails", async () => {
    const error = new Error("Administrator access required");
    mocks.rpc.mockResolvedValue({ data: null, error });
    await expect(loadAudienceAnalytics(range)).rejects.toThrow("Administrator access required");
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("fails visibly instead of substituting zero figures when visit reads fail", async () => {
    mocks.rpc.mockResolvedValue({ data: base, error: null });
    mocks.from.mockReturnValue(query({ data: null, error: new Error("Visit read denied") }));
    await expect(loadAudienceAnalytics(range)).rejects.toThrow("Visit read denied");
  });

  it("rejects truncated legacy datasets rather than claiming 10000 visits is the full count", async () => {
    mocks.rpc.mockResolvedValue({ data: base, error: null });
    const page = query({ data: Array.from({ length: 1000 }, (_, index) => ({ id: `row-${index}` })), error: null });
    mocks.from.mockReturnValue(page);
    for (let index = 0; index < 10; index++) mocks.from.mockReturnValueOnce(page);
    mocks.from.mockReturnValueOnce(query({ count: 10001, error: null }));
    await expect(loadAudienceAnalytics(range)).rejects.toThrow("exceeds its safe limit");
  });
});