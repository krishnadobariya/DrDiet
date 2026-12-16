import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { recommendMeals } from "@/services/recommendation.service";
import type { MealSummary } from "@/models/meal.model";

const sampleMeals: MealSummary[] = [
  {
    id: "meal-1",
    code: "PANEER",
    name: "Herb Paneer Bowl",
    description: "Paneer and quinoa",
    status: "active",
    spiceLevel: "mild",
    imageUrls: [],
    category: { id: "cat-lunch", slug: "lunch", name: "Lunch" },
    cuisine: { id: "cui-in", slug: "indian", name: "Indian" },
    diet: { id: "diet-veg", slug: "veg", name: "Vegetarian" },
    nutrition: {
      caloriesKcal: 480,
      proteinG: 32,
      carbsG: 44,
      fatG: 18,
      fiberG: 7,
      provenanceNote: null,
    },
    allergens: [{ id: "all-dairy", code: "dairy", name: "Dairy" }],
    goalPriorities: { "goal-muscle": 90 },
  },
  {
    id: "meal-2",
    code: "CHICKEN",
    name: "Grilled Chicken Salad",
    description: "Dairy-free and peanut-free",
    status: "active",
    spiceLevel: "mild",
    imageUrls: [],
    category: { id: "cat-lunch", slug: "lunch", name: "Lunch" },
    cuisine: { id: "cui-med", slug: "mediterranean", name: "Mediterranean" },
    diet: { id: "diet-nv", slug: "non_veg", name: "Non-Vegetarian" },
    nutrition: {
      caloriesKcal: 420,
      proteinG: 40,
      carbsG: 22,
      fatG: 16,
      fiberG: 6,
      provenanceNote: null,
    },
    allergens: [],
    goalPriorities: { "goal-muscle": 80 },
  },
  {
    id: "meal-3",
    code: "ARCHIVED",
    name: "Old Discontinued Meal",
    description: "Archived",
    status: "archived",
    spiceLevel: "mild",
    imageUrls: [],
    category: { id: "cat-lunch", slug: "lunch", name: "Lunch" },
    cuisine: { id: "cui-in", slug: "indian", name: "Indian" },
    diet: { id: "diet-veg", slug: "veg", name: "Vegetarian" },
    nutrition: null,
    allergens: [],
    goalPriorities: { "goal-muscle": 100 },
  },
];

describe("Recommendation engine (AC-04)", () => {
  it("excludes meals containing declared allergens FIRST, even if they score highest", () => {
    const result = recommendMeals(sampleMeals, {
      goalId: "goal-muscle",
      excludedAllergenIds: ["all-dairy"],
    });

    expect(result.noEligibleMeal).toBe(false);
    expect(result.recommended.map((r) => r.meal.id)).toEqual(["meal-2"]);
  });

  it("never recommends archived meals", () => {
    const result = recommendMeals(sampleMeals, {
      goalId: "goal-muscle",
      excludedAllergenIds: [],
    });

    expect(result.recommended.some((r) => r.meal.status === "archived")).toBe(false);
    expect(result.recommended).toHaveLength(2);
    expect(result.recommended[0]?.meal.id).toBe("meal-1");
    expect(result.recommended[1]?.nutritionImpactNote).toContain("-60 kcal, +8g protein");
  });

  it("returns a clear blocked state when no eligible meal exists", () => {
    const result = recommendMeals([sampleMeals[0]!], {
      excludedAllergenIds: ["all-dairy"],
    });

    expect(result.noEligibleMeal).toBe(true);
    expect(result.recommended).toHaveLength(0);
    expect(result.blockedReason).toBeTruthy();
    expect(result.nextActions?.length).toBeGreaterThan(0);
  });
});
