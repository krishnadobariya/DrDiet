import { describe, expect, it } from "vitest";
import {
  assertPaise,
  calculateCancellationCreditPaise,
  calculateEffectiveRatePaise,
  formatPaiseInr,
  inrToPaise,
} from "@/lib/money";

describe("money helpers", () => {
  it("validates integer paise and rejects floats", () => {
    expect(assertPaise(26000)).toBe(26000);
    expect(() => assertPaise(260.5)).toThrow(RangeError);
  });

  it("converts INR to paise and formats INR display", () => {
    expect(inrToPaise(260)).toBe(26000);
    expect(formatPaiseInr(379940)).toBe("₹3,799.40");
    expect(formatPaiseInr(0)).toBe("₹0.00");
  });

  it("rounds effective per-meal rate to paise BEFORE multiplying (PRD 14.2)", () => {
    // 5,999 INR = 599,900 paise / 30 meals = 19,996.666 -> 19,997 paise (₹199.97)
    expect(calculateEffectiveRatePaise(599900, 30)).toBe(19997);

    const result = calculateCancellationCreditPaise({
      totalPaidPaise: 599900,
      totalMeals: 30,
      eligibleUnusedMeals: 20,
    });

    expect(result.effectiveRatePaise).toBe(19997);
    expect(result.eligibleUnusedValuePaise).toBe(399940); // ₹3,999.40
    expect(result.feeAppliedPaise).toBe(20000); // ₹200.00
    expect(result.creditPaise).toBe(379940); // ₹3,799.40
  });

  it("clamps cancellation credit to zero when eligible value <= 200 INR (AC-12)", () => {
    const result = calculateCancellationCreditPaise({
      totalPaidPaise: 26000,
      totalMeals: 1,
      eligibleUnusedMeals: 0,
    });
    expect(result.creditPaise).toBe(0);

    const small = calculateCancellationCreditPaise({
      totalPaidPaise: 20000,
      totalMeals: 1,
      eligibleUnusedMeals: 1,
    });
    expect(small.creditPaise).toBe(0);
  });
});
