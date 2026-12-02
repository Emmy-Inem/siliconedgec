import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { csvCell, leadChannel } from "./AdminRoadmapLeads";

describe("roadmap lead CSV export", () => {
  it("quotes values and neutralises spreadsheet formulas from visitor input", () => {
    expect(csvCell('Ada "The" Example')).toBe('"Ada ""The"" Example"');
    expect(csvCell("=HYPERLINK(\"http://x\")")).toBe('"\'=HYPERLINK(""http://x"")"');
    expect(csvCell("+44 7700 900123")).toBe('"\'+44 7700 900123"');
    expect(csvCell(null)).toBe('""');
  });
});

describe("roadmap lead advertising source", () => {
  it("credits Google Ads clicks and UTM sources", () => {
    expect(leadChannel({ gclid: "abc" })).toBe("Google");
    expect(leadChannel({ utm_source: "linkedin", utm_medium: "paid_social" })).toBe("LinkedIn");
    expect(leadChannel({ utm_source: "facebook" })).toBe("Facebook");
    expect(leadChannel({})).toBe("Direct");
  });
});
