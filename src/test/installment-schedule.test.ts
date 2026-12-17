import { describe, expect, it } from "vitest";
import { installmentSchedule } from "../../supabase/functions/_shared/installment-schedule";
import { installmentPaymentMatches } from "../../supabase/functions/_shared/installment-settlement";

describe("weekly course payment schedule", () => {
  const now = new Date("2026-11-02T10:00:00Z");
  it("uses twelve-week programme lengths for new voluntary weekly payment plans", () => {
    const result = installmentSchedule("2026-11-28", 12, 4, 10000000, new Date("2026-12-02T08:42:00Z"));
    expect(result.deadline).toBe("2027-02-13T00:00:00.000Z");
    expect(result.payments).toHaveLength(4);
    expect(result.payments.reduce((sum, payment) => sum + payment.amount_minor, 0)).toBe(10000000);
    expect(result.payments.every((payment) => payment.due_at < result.deadline)).toBe(true);
  });
  it("offers three weekly payments for a four-week programme and preserves every minor unit", () => {
    const result = installmentSchedule("2026-11-02", 4, 3, 10001, now);
    expect(result.deadline).toBe("2026-11-23T00:00:00.000Z");
    expect(result.payments.map(p => p.amount_minor)).toEqual([3334,3334,3333]);
    expect(result.payments.every(p => p.due_at < result.deadline)).toBe(true);
  });
  it("never allows more than four weekly payments", () => {
    const at = new Date("2026-12-02T08:42:00Z");
    expect(() => installmentSchedule("2026-11-28", 12, 5, 10000000, at)).toThrow("between 2 and 4");
    expect(() => installmentSchedule("2026-11-28", 12, 6, 10000000, at)).toThrow();
    expect(installmentSchedule("2026-11-28", 12, 2, 10000000, at).payments).toHaveLength(2);
  });
  it("rejects a plan stretching into the final week", () => {
    expect(() => installmentSchedule("2026-11-02", 4, 4, 10000, now)).toThrow();
    expect(() => installmentSchedule("2026-11-02", 4, 3, 10000, new Date("2026-11-16"))).toThrow();
  });
  it("rejects missing schedules, fractional counts, expired courses and too-small amounts", () => {
    for (const args of [["",4,2,100], ["2026-11-02",4,2.5,100], ["2026-09-01",4,2,100], ["2026-11-02",4,3,2]] as const) {
      expect(() => installmentSchedule(args[0], args[1], args[2], args[3], now)).toThrow();
    }
  });
});

describe("provider installment validation", () => {
  const payment = { gateway: "stripe", amount_minor: 3334, reference: "SEC-INST-1", provider_id: "cs_1" };
  const agreement = { currency: "EUR", user_id: "owner" };
  const verified = { gateway: "stripe", amount: 3334, currency: "eur", reference: "SEC-INST-1", userId: "owner", providerId: "cs_1" };
  it("accepts the matching provider payment", () => expect(installmentPaymentMatches(payment, agreement, verified)).toBe(true));
  it("rejects wrong ownership, amount, currency, reference, session and gateway", () => {
    for (const mismatch of [{ userId: "other" }, { amount: 3333 }, { currency: "USD" }, { reference: "other" }, { providerId: "cs_other" }, { gateway: "paystack" }]) {
      expect(installmentPaymentMatches(payment, agreement, { ...verified, ...mismatch })).toBe(false);
    }
  });
});
