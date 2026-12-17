import "server-only";
import type { MealSummary } from "@/models/meal.model";

export interface RecommendationCriteria {
  goalId?: string | null;
  dietaryPreferenceId?: string | null;
  spiceLevel?: "mild" | "medium" | "spicy" | null;
  excludedAllergenIds: string[];
  preferredCuisineSlugs?: string[];
  categorySlug?: string | null;
}

export interface RecommendedMeal {
  meal: MealSummary;
  score: number;
  matchReasons: string[];
  nutritionImpactNote: string | null;
}

export interface RecommendationResult {
  recommended: RecommendedMeal[];
  noEligibleMeal: boolean;
  blockedReason?: string;
  nextActions?: string[];
}

/**
 * Hybrid rule-based recommendation engine (PRD Section 7):
 * 1. Apply hard exclusions FIRST (declared allergens). Never recommend or swap an incompatible meal.
 * 2. Filter by active status and optional category.
 * 3. Rank remaining meals using goal priority, dietary preference, spice level, and cuisine preference.
 */
export function recommendMeals(
  meals: MealSummary[],
  criteria: RecommendationCriteria
): RecommendationResult {
  const excludedSet = new Set(criteria.excludedAllergenIds);

  // Step 1 & 2: Hard exclusions & availability FIRST
  const eligible = meals.filter((meal) => {
    if (meal.status !== "active") {
      return false;
    }
    if (criteria.categorySlug && meal.category.slug !== criteria.categorySlug) {
      return false;
    }
    const hasExcludedAllergen = meal.allergens.some((a) => excludedSet.has(a.id));
    if (hasExcludedAllergen) {
      return false;
    }
    return true;
  });

  if (eligible.length === 0) {
    return {
      recommended: [],
      noEligibleMeal: true,
      blockedReason: "No meals match your allergy and menu filters right now.",
      nextActions: [
        "Try another meal category or delivery date.",
        "Contact support for help with custom dietary needs.",
      ],
    };
  }

  // Step 3: Rank eligible meals
  const ranked: RecommendedMeal[] = eligible
    .map((meal) => {
      let score = 0;
      const matchReasons: string[] = [];

      if (criteria.goalId && meal.goalPriorities[criteria.goalId] !== undefined) {
        score += meal.goalPriorities[criteria.goalId] ?? 0;
        matchReasons.push("Matches your health goal");
      }

      if (criteria.dietaryPreferenceId && meal.diet.id === criteria.dietaryPreferenceId) {
        score += 30;
        matchReasons.push(`Fits your ${meal.diet.name} preference`);
      }

      if (criteria.spiceLevel && meal.spiceLevel === criteria.spiceLevel) {
        score += 10;
        matchReasons.push(`Matches ${meal.spiceLevel} spice level`);
      }

      if (criteria.preferredCuisineSlugs?.includes(meal.cuisine.slug)) {
        score += 15;
        matchReasons.push(`${meal.cuisine.name} cuisine`);
      }

      if (matchReasons.length === 0) {
        matchReasons.push("Safe for your declared allergies");
      }

      return {
        meal,
        score,
        matchReasons,
        nutritionImpactNote: null as string | null,
      };
    })
    .sort((a, b) => b.score - a.score || a.meal.name.localeCompare(b.meal.name));

  // Add nutrition impact note comparing alternatives to the top recommended meal
  const topNutrition = ranked[0]?.meal.nutrition;
  if (topNutrition) {
    for (let i = 1; i < ranked.length; i += 1) {
      const item = ranked[i];
      if (!item?.meal.nutrition) continue;
      const kcalDiff = item.meal.nutrition.caloriesKcal - topNutrition.caloriesKcal;
      const proteinDiff = Math.round(item.meal.nutrition.proteinG - topNutrition.proteinG);
      const kcalSign = kcalDiff >= 0 ? "+" : "";
      const proteinSign = proteinDiff >= 0 ? "+" : "";
      item.nutritionImpactNote = `Compared to top match: ${kcalSign}${kcalDiff} kcal, ${proteinSign}${proteinDiff}g protein`;
    }
  }

  return {
    recommended: ranked,
    noEligibleMeal: false,
  };
}
