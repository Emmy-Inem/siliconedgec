import { describe, expect, it } from "vitest";
import { availableWeeklyPaymentCount, suggestedWeeklyPaymentCounts } from "./course-payment-options";

const NOW = new Date("2026-12-14T00:00:00.000Z");
const START = "2027-01-10";

describe("course payment option previews", () => {
  it("offers six and three weekly payments for a future twelve-week course", () => {
    expect(suggestedWeeklyPaymentCounts({ duration_weeks: 12, start_date: START }, NOW)).toEqual([6, 3]);
  });

  it("offers six and three weekly payments for a future eight-week course", () => {
    expect(suggestedWeeklyPaymentCounts({ duration_weeks: 8, start_date: START }, NOW)).toEqual([6, 3]);
  });

  it("does not promise installments without a published schedule", () => {
    expect(suggestedWeeklyPaymentCounts({ duration_weeks: 12, start_date: null }, NOW)).toEqual([]);
    expect(suggestedWeeklyPaymentCounts({ duration_weeks: null, start_date: START }, NOW)).toEqual([]);
  });

  it("never allows a plan to finish in the final teaching week", () => {
    expect(availableWeeklyPaymentCount({ duration_weeks: 12, start_date: START }, NOW)).toBe(11);
  });

  it("removes installment choices after the final-week deadline", () => {
    expect(suggestedWeeklyPaymentCounts({ duration_weeks: 8, start_date: "2026-10-01" }, NOW)).toEqual([]);
  });
});
