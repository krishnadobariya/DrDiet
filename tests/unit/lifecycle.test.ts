import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

let currentVersion = 1;
const dispatch12PmIso = "2026-12-15T06:30:00.000Z"; // 12:00 PM IST

vi.mock("@/models/subscription.model", () => ({
  swapMealSchema: {},
  lifecycleActionSchema: {},
  autoRenewSchema: {},
  SubscriptionModel: {
    getOrderForCustomer: async () => ({
      id: "ord-1",
      customer_id: "cust-1",
      subscription_id: "sub-1",
      dispatch_time: dispatch12PmIso,
      cutoff_at: "2026-12-15T00:30:00.000Z", // 06:00 AM IST
      status: "scheduled",
      version: currentVersion,
    }),
    updateMealSelectionWithVersion: async (params: { expectedVersion: number }) => {
      if (params.expectedVersion !== currentVersion) return false;
      currentVersion += 1;
      return true;
    },
  },
}));

vi.mock("@/models/meal.model", () => ({
  MealModel: {
    getActiveMealById: async () => ({
      id: "meal-safe",
      code: "CHICKEN",
      name: "Grilled Chicken Salad",
      description: "Safe",
      status: "active",
      spiceLevel: "mild",
      imageUrls: [],
      category: { id: "c1", slug: "lunch", name: "Lunch" },
      cuisine: { id: "cu1", slug: "med", name: "Mediterranean" },
      diet: { id: "d1", slug: "non_veg", name: "Non-Vegetarian" },
      nutrition: { caloriesKcal: 420, proteinG: 40, carbsG: 22, fatG: 16, fiberG: 6, provenanceNote: null },
      allergens: [],
      goalPriorities: {},
    }),
  },
}));

vi.mock("@/models/profile.model", () => ({
  ProfileModel: {
    getBundle: async () => ({
      selectedAllergenIds: [],
    }),
  },
}));

import { canInitiateAutoRenewal, SubscriptionService } from "@/services/subscription.service";
import { parseIstDateTime } from "@/lib/time";

describe("Phase 7 planner, cutoff & auto-renew (AC-05, AC-06, AC-09)", () => {
  beforeEach(() => {
    currentVersion = 1;
  });

  it("allows meal swap before 6-hour cutoff and enforces version concurrency (AC-05)", async () => {
    const at530AmIst = parseIstDateTime("2026-12-15", "05:30");

    const res = await SubscriptionService.swapOrderMeal({
      customerId: "cust-1",
      orderId: "ord-1",
      newMealId: "meal-safe",
      expectedVersion: 1,
      now: at530AmIst,
    });

    expect(res.newVersion).toBe(2);

    // Concurrent edit with stale version 1 fails
    await expect(
      SubscriptionService.swapOrderMeal({
        customerId: "cust-1",
        orderId: "ord-1",
        newMealId: "meal-safe",
        expectedVersion: 1,
        now: at530AmIst,
      })
    ).rejects.toThrow(/updated elsewhere/);
  });

  it("blocks meal swap at or after 6-hour cutoff (AC-06)", async () => {
    const at601AmIst = parseIstDateTime("2026-12-15", "06:01");

    await expect(
      SubscriptionService.swapOrderMeal({
        customerId: "cust-1",
        orderId: "ord-1",
        newMealId: "meal-safe",
        expectedVersion: 1,
        now: at601AmIst,
      })
    ).rejects.toThrow(/6 hours before dispatch/);
  });

  it("never initiates auto-renew without explicit consent (AC-09)", () => {
    expect(
      canInitiateAutoRenewal({
        status: "active",
        autoRenew: false,
        autoRenewConsentAt: null,
      })
    ).toBe(false);

    expect(
      canInitiateAutoRenewal({
        status: "active",
        autoRenew: true,
        autoRenewConsentAt: null,
      })
    ).toBe(false);

    expect(
      canInitiateAutoRenewal({
        status: "active",
        autoRenew: true,
        autoRenewConsentAt: "2026-12-15T05:00:00Z",
      })
    ).toBe(true);
  });
});
