import "server-only";
import {
  DEFAULT_RANKING_ORDER,
  fetchRecommendationRulesRaw,
  saveRecommendationRulesInDb,
  type GoalTargetConfig,
} from "@/models/rules.model";

export interface RuleMealRowDto {
  id: string;
  name: string;
  status: string;
  dietName: string;
  dietSlug: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  allergens: string[];
  goalPriorities: Record<string, number>;
  alternativeMealId: string | null;
  swapOffered: string;
}

export interface RulesPageDataDto {
  goals: Array<{ id: string; slug: string; name: string }>;
  diets: Array<{ id: string; slug: string; name: string }>;
  allergens: Array<{ id: string; code: string; name: string }>;
  goalTargets: Record<string, GoalTargetConfig>;
  rankingOrder: string[];
  meals: RuleMealRowDto[];
}

function defaultTargetForSlug(slug: string): GoalTargetConfig {
  const s = slug.toLowerCase();
  if (s.includes("gain") || s.includes("bulk")) {
    return { calMin: 450, calMax: 750, protMin: 25, carbsMax: 90, fatMax: 30 };
  }
  if (s.includes("muscle") || s.includes("protein")) {
    return { calMin: 300, calMax: 700, protMin: 25, carbsMax: 80, fatMax: 25 };
  }
  if (s.includes("maint") || s.includes("balance")) {
    return { calMin: 300, calMax: 600, protMin: 20, carbsMax: 70, fatMax: 25 };
  }
  return { calMin: 300, calMax: 550, protMin: 20, carbsMax: 60, fatMax: 20 };
}

export async function getRecommendationRulesData(): Promise<RulesPageDataDto> {
  const raw = await fetchRecommendationRulesRaw();
  const mealNameById = new Map(raw.meals.map((m) => [m.id, m.name]));

  const savedTargets = raw.savedSettings?.goalTargets ?? {};
  const goalTargets: Record<string, GoalTargetConfig> = {};
  for (const goal of raw.goals) {
    goalTargets[goal.id] = savedTargets[goal.id] ?? defaultTargetForSlug(goal.slug || goal.name);
  }

  const rankingOrder =
    raw.savedSettings?.rankingOrder && raw.savedSettings.rankingOrder.length > 0
      ? raw.savedSettings.rankingOrder
      : DEFAULT_RANKING_ORDER;

  const meals: RuleMealRowDto[] = raw.meals.map((m) => {
    const nut = Array.isArray(m.meal_nutrition) ? m.meal_nutrition[0] : m.meal_nutrition;
    const allergens = m.meal_allergens
      .map((a) => a.allergens?.name)
      .filter((n): n is string => Boolean(n));

    const goalPriorities: Record<string, number> = {};
    for (const gm of m.goal_meal_mappings) {
      goalPriorities[gm.goal_id] = gm.priority_score;
    }

    const compat = raw.compatibilities.find((c) => c.meal_id === m.id);
    const swapOffered = compat ? (mealNameById.get(compat.alternative_meal_id) ?? "Not set") : "Not set";

    return {
      id: m.id,
      name: m.name,
      status: m.status,
      dietName: m.dietary_preferences?.name ?? "Vegetarian",
      dietSlug: m.dietary_preferences?.slug ?? "vegetarian",
      kcal: nut?.calories_kcal ?? 0,
      proteinG: Number(nut?.protein_g ?? 0),
      carbsG: Number(nut?.carbs_g ?? 0),
      fatG: Number(nut?.fat_g ?? 0),
      allergens,
      goalPriorities,
      alternativeMealId: compat?.alternative_meal_id ?? null,
      swapOffered,
    };
  });

  return {
    goals: raw.goals,
    diets: raw.diets,
    allergens: raw.allergens,
    goalTargets,
    rankingOrder,
    meals,
  };
}

export async function saveRecommendationRules(params: {
  adminId: string | null;
  goalTargets: Record<string, GoalTargetConfig>;
  rankingOrder: string[];
  swapUpdates?: Array<{ mealId: string; alternativeMealId: string | null }>;
}) {
  return saveRecommendationRulesInDb(params);
}
