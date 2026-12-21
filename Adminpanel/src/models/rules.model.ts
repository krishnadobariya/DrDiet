import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface GoalTargetConfig {
  calMin: number;
  calMax: number;
  protMin: number;
  carbsMax: number;
  fatMax: number;
}

export interface RecommendationRulesSettings {
  goalTargets: Record<string, GoalTargetConfig>;
  rankingOrder: string[];
}

export const DEFAULT_RANKING_ORDER = [
  "Match with the goal",
  "Nutrition targets",
  "Diet preference",
  "Cuisine and ingredients liked",
  "Dislikes (ranked lower)",
];

export async function fetchRecommendationRulesRaw() {
  const supabase = createSupabaseAdminClient();

  const [goalsRes, dietsRes, allergensRes, mealsRes, compatRes, settingsRes] = await Promise.all([
    supabase
      .from("nutrition_goals")
      .select("id, slug, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("dietary_preferences")
      .select("id, slug, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("allergens")
      .select("id, code, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("meals")
      .select(
        `
        id,
        name,
        status,
        dietary_preferences ( id, slug, name ),
        meal_nutrition ( calories_kcal, protein_g, carbs_g, fat_g ),
        meal_allergens ( allergens ( id, name ) ),
        goal_meal_mappings ( goal_id, priority_score )
      `,
      )
      .neq("status", "archived")
      .order("name", { ascending: true }),
    supabase
      .from("meal_compatibilities")
      .select("meal_id, alternative_meal_id, priority")
      .order("priority", { ascending: true }),
    supabase
      .from("business_settings")
      .select("key, value")
      .eq("key", "recommendation_rules")
      .maybeSingle(),
  ]);

  if (goalsRes.error) throw new Error(goalsRes.error.message);
  if (dietsRes.error) throw new Error(dietsRes.error.message);
  if (allergensRes.error) throw new Error(allergensRes.error.message);
  if (mealsRes.error) throw new Error(mealsRes.error.message);
  if (compatRes.error) throw new Error(compatRes.error.message);
  if (settingsRes.error) throw new Error(settingsRes.error.message);

  return {
    goals: (goalsRes.data ?? []) as Array<{ id: string; slug: string; name: string }>,
    diets: (dietsRes.data ?? []) as Array<{ id: string; slug: string; name: string }>,
    allergens: (allergensRes.data ?? []) as Array<{ id: string; code: string; name: string }>,
    meals: (mealsRes.data ?? []) as unknown as Array<{
      id: string;
      name: string;
      status: string;
      dietary_preferences: { id: string; slug: string; name: string } | null;
      meal_nutrition:
        | { calories_kcal: number; protein_g: number; carbs_g: number; fat_g: number }
        | Array<{ calories_kcal: number; protein_g: number; carbs_g: number; fat_g: number }>
        | null;
      meal_allergens: Array<{ allergens: { id: string; name: string } | null }>;
      goal_meal_mappings: Array<{ goal_id: string; priority_score: number }>;
    }>,
    compatibilities: (compatRes.data ?? []) as Array<{
      meal_id: string;
      alternative_meal_id: string;
      priority: number;
    }>,
    savedSettings: (settingsRes.data?.value ?? null) as Partial<RecommendationRulesSettings> | null,
  };
}

export async function saveRecommendationRulesInDb(params: {
  adminId: string | null;
  goalTargets: Record<string, GoalTargetConfig>;
  rankingOrder: string[];
  swapUpdates?: Array<{ mealId: string; alternativeMealId: string | null }>;
}) {
  const supabase = createSupabaseAdminClient();

  const { data: existingSetting } = await supabase
    .from("business_settings")
    .select("*")
    .eq("key", "recommendation_rules")
    .maybeSingle();

  const payloadValue: RecommendationRulesSettings = {
    goalTargets: params.goalTargets,
    rankingOrder: params.rankingOrder,
  };

  const { error: upsertErr } = await supabase.from("business_settings").upsert(
    {
      key: "recommendation_rules",
      value: payloadValue,
      is_demo: false,
      description: "Per-goal nutrition targets and recommendation ranking order",
      updated_by: params.adminId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );

  if (upsertErr) {
    throw new Error(`Failed to save rules: ${upsertErr.message}`);
  }

  if (params.swapUpdates && params.swapUpdates.length > 0) {
    for (const sw of params.swapUpdates) {
      if (sw.alternativeMealId && sw.alternativeMealId !== sw.mealId) {
        await supabase.from("meal_compatibilities").upsert(
          {
            meal_id: sw.mealId,
            alternative_meal_id: sw.alternativeMealId,
            priority: 1,
          },
          { onConflict: "meal_id,alternative_meal_id" },
        );
      }
    }
  }

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "recommendation_rules.update",
    entity_type: "business_settings",
    entity_id: "recommendation_rules",
    reason: "Updated nutrition targets and recommendation ranking rules",
    before_state: existingSetting?.value ?? null,
    after_state: payloadValue,
  });

  return payloadValue;
}
