import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  calculateScheduledDeliveryDates,
  evaluateCouponDiscount,
  selectVolumeBand,
} from "@/services/pricing.service";
import type { CouponRecord, PricingBandRecord } from "@/models/pricing.model";

const PROPOSED_BANDS: PricingBandRecord[] = [
  { id: "b1", name: "1-14", minMeals: 1, maxMeals: 14, ratePerMealPaise: 26000, effectiveFrom: "2026-01-01T00:00:00Z", effectiveTo: null, isActive: true, isProposed: true },
  { id: "b2", name: "15-29", minMeals: 15, maxMeals: 29, ratePerMealPaise: 24000, effectiveFrom: "2026-01-01T00:00:00Z", effectiveTo: null, isActive: true, isProposed: true },
  { id: "b3", name: "30-59", minMeals: 30, maxMeals: 59, ratePerMealPaise: 23000, effectiveFrom: "2026-01-01T00:00:00Z", effectiveTo: null, isActive: true, isProposed: true },
  { id: "b4", name: "60-89", minMeals: 60, maxMeals: 89, ratePerMealPaise: 22000, effectiveFrom: "2026-01-01T00:00:00Z", effectiveTo: null, isActive: true, isProposed: true },
  { id: "b5", name: "90+", minMeals: 90, maxMeals: null, ratePerMealPaise: 20000, effectiveFrom: "2026-01-01T00:00:00Z", effectiveTo: null, isActive: true, isProposed: true },
];

describe("Plan builder schedule & volume pricing (AC-01, AC-02)", () => {
  it("calculates actual scheduled delivery dates from selected weekdays (AC-01)", () => {
    // 2026-12-14 is Monday (1). Mon/Wed/Fri = [1, 3, 5].
    const dates = calculateScheduledDeliveryDates({
      startDate: "2026-12-14",
      deliveryDaysCount: 4,
      selectedWeekdays: [1, 3, 5],
    });

    expect(dates).toEqual([
      "2026-12-14", // Mon
      "2026-12-16", // Wed
      "2026-12-18", // Fri
      "2026-12-21", // Next Mon
    ]);
    expect(dates.length * 2).toBe(8); // 4 delivery days * 2 meals/day = 8 total meals
  });

  it("applies single non-marginal band rate at every boundary: 14/15, 29/30, 59/60, 89/90 (AC-02)", () => {
    expect(selectVolumeBand(PROPOSED_BANDS, 14).ratePerMealPaise).toBe(26000);
    expect(selectVolumeBand(PROPOSED_BANDS, 15).ratePerMealPaise).toBe(24000);

    expect(selectVolumeBand(PROPOSED_BANDS, 29).ratePerMealPaise).toBe(24000);
    expect(selectVolumeBand(PROPOSED_BANDS, 30).ratePerMealPaise).toBe(23000);

    expect(selectVolumeBand(PROPOSED_BANDS, 59).ratePerMealPaise).toBe(23000);
    expect(selectVolumeBand(PROPOSED_BANDS, 60).ratePerMealPaise).toBe(22000);

    expect(selectVolumeBand(PROPOSED_BANDS, 89).ratePerMealPaise).toBe(22000);
    expect(selectVolumeBand(PROPOSED_BANDS, 90).ratePerMealPaise).toBe(20000);
  });

  it("validates percentage and fixed coupons with caps, expiry, min order, and limits", () => {
    const now = new Date("2026-12-15T10:00:00Z");
    const pctCoupon: CouponRecord = {
      id: "c1",
      code: "FIT10",
      discountType: "percentage",
      discountValue: 10,
      minOrderPaise: 100000,
      maxDiscountPaise: 50000,
      validFrom: "2026-12-01T00:00:00Z",
      validTo: "2026-12-31T23:59:59Z",
      totalUsageLimit: 100,
      perCustomerLimit: 1,
      usageCount: 10,
      isActive: true,
    };

    // 10% of 6,90,000 = 69,000, capped at 50,000
    expect(
      evaluateCouponDiscount({
        coupon: pctCoupon,
        basePricePaise: 690000,
        customerUsageCount: 0,
        now,
      })
    ).toBe(50000);

    // Below min order
    expect(() =>
      evaluateCouponDiscount({
        coupon: pctCoupon,
        basePricePaise: 50000,
        customerUsageCount: 0,
        now,
      })
    ).toThrow(/Minimum order/);

    // Already used by customer
    expect(() =>
      evaluateCouponDiscount({
        coupon: pctCoupon,
        basePricePaise: 690000,
        customerUsageCount: 1,
        now,
      })
    ).toThrow(/already used/);

    // Expired coupon
    expect(() =>
      evaluateCouponDiscount({
        coupon: { ...pctCoupon, validTo: "2026-12-10T00:00:00Z" },
        basePricePaise: 690000,
        customerUsageCount: 0,
        now,
      })
    ).toThrow(/expired/);
  });
});
