import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface LookupOption {
  id: string;
  name: string;
}

export interface MealLookups {
  categories: LookupOption[];
  cuisines: LookupOption[];
  dietaryPreferences: LookupOption[];
  goals: LookupOption[];
  outlets: LookupOption[];
}

export interface RawMealRow {
  id: string;
  code: string;
  name: string;
  description: string;
  category_id: string;
  cuisine_id: string;
  dietary_preference_id: string;
  prep_lead_minutes: number;
  image_urls: string[];
  status: "draft" | "active" | "archived";
  meal_categories: { id: string; name: string } | null;
  cuisines: { id: string; name: string } | null;
  dietary_preferences: { id: string; name: string } | null;
  meal_nutrition:
    | {
        calories_kcal: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        provenance_note: string | null;
      }
    | Array<{
        calories_kcal: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        provenance_note: string | null;
      }>
    | null;
  meal_ingredients: Array<{
    ingredients: { id: string; name: string } | null;
  }>;
  meal_allergens: Array<{
    allergens: { id: string; name: string } | null;
  }>;
  goal_meal_mappings: Array<{
    goal_id: string;
    priority_score: number;
    nutrition_goals: { id: string; name: string } | null;
  }>;
  meal_availability: Array<{
    id: string;
    outlet_id: string;
    daily_stock_limit: number | null;
    is_available: boolean;
    outlets: { id: string; name: string } | null;
  }>;
  menu_schedules: Array<{
    service_date: string;
    outlet_id: string;
    is_published: boolean;
  }>;
}

export async function listCatalogueMealsRaw(outletId: string | null) {
  const supabase = createSupabaseAdminClient();

  const [
    mealsRes,
    compatRes,
    categoriesRes,
    cuisinesRes,
    dietsRes,
    goalsRes,
    outletsRes,
  ] = await Promise.all([
    supabase
      .from("meals")
      .select(
        `
        id,
        code,
        name,
        description,
        category_id,
        cuisine_id,
        dietary_preference_id,
        prep_lead_minutes,
        image_urls,
        status,
        meal_categories ( id, name ),
        cuisines ( id, name ),
        dietary_preferences ( id, name ),
        meal_nutrition ( calories_kcal, protein_g, carbs_g, fat_g, provenance_note ),
        meal_ingredients ( ingredients ( id, name ) ),
        meal_allergens ( allergens ( id, name ) ),
        goal_meal_mappings ( goal_id, priority_score, nutrition_goals ( id, name ) ),
        meal_availability ( id, outlet_id, daily_stock_limit, is_available, outlets ( id, name ) ),
        menu_schedules ( service_date, outlet_id, is_published )
      `,
      )
      .order("name", { ascending: true }),
    supabase
      .from("meal_compatibilities")
      .select("meal_id, alternative_meal_id, priority")
      .order("priority", { ascending: true }),
    supabase
      .from("meal_categories")
      .select("id, name")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("cuisines")
      .select("id, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase.from("dietary_preferences").select("id, name").order("name", { ascending: true }),
    supabase
      .from("nutrition_goals")
      .select("id, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("outlets")
      .select("id, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
  ]);

  if (mealsRes.error) throw new Error(`Failed to fetch meals: ${mealsRes.error.message}`);
  if (compatRes.error) throw new Error(compatRes.error.message);
  if (categoriesRes.error) throw new Error(categoriesRes.error.message);
  if (cuisinesRes.error) throw new Error(cuisinesRes.error.message);
  if (dietsRes.error) throw new Error(dietsRes.error.message);
  if (goalsRes.error) throw new Error(goalsRes.error.message);
  if (outletsRes.error) throw new Error(outletsRes.error.message);

  let rows = (mealsRes.data ?? []) as unknown as RawMealRow[];
  if (outletId) {
    rows = rows.filter(
      (r) =>
        r.meal_availability.length === 0 ||
        r.meal_availability.some((a) => a.outlet_id === outletId),
    );
  }

  return {
    rows,
    compatibilities: (compatRes.data ?? []) as Array<{
      meal_id: string;
      alternative_meal_id: string;
      priority: number;
    }>,
    lookups: {
      categories: (categoriesRes.data ?? []) as LookupOption[],
      cuisines: (cuisinesRes.data ?? []) as LookupOption[],
      dietaryPreferences: (dietsRes.data ?? []) as LookupOption[],
      goals: (goalsRes.data ?? []) as LookupOption[],
      outlets: (outletsRes.data ?? []) as LookupOption[],
    } satisfies MealLookups,
  };
}

export interface UpdateMealInput {
  mealId: string;
  adminId: string | null;
  name: string;
  categoryId: string;
  cuisineId: string;
  dietaryPreferenceId: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  provenanceNote: string | null;
  goalId: string | null;
  priorityScore: number;
  alternativeMealId: string | null;
  prepLeadMinutes: number;
  dailyLimit: number | null;
  outletIds?: string[];
  status: "draft" | "active" | "archived";
}

export async function updateMealInDb(input: UpdateMealInput) {
  const supabase = createSupabaseAdminClient();

  const { data: existing, error: fetchErr } = await supabase
    .from("meals")
    .select("*")
    .eq("id", input.mealId)
    .single();

  if (fetchErr || !existing) {
    throw new Error("Meal not found");
  }

  const { data: updatedMeal, error: mealErr } = await supabase
    .from("meals")
    .update({
      name: input.name,
      category_id: input.categoryId,
      cuisine_id: input.cuisineId,
      dietary_preference_id: input.dietaryPreferenceId,
      prep_lead_minutes: input.prepLeadMinutes,
      status: input.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.mealId)
    .select("*")
    .single();

  if (mealErr || !updatedMeal) {
    throw new Error(mealErr?.message ?? "Failed to update meal");
  }

  // Upsert nutrition
  const { error: nutrErr } = await supabase.from("meal_nutrition").upsert(
    {
      meal_id: input.mealId,
      calories_kcal: input.kcal,
      protein_g: input.proteinG,
      carbs_g: input.carbsG,
      fat_g: input.fatG,
      provenance_note: input.provenanceNote,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "meal_id" },
  );
  if (nutrErr) throw new Error(`Failed to save nutrition: ${nutrErr.message}`);

  // Update primary goal mapping if provided
  if (input.goalId) {
    const { error: goalErr } = await supabase.from("goal_meal_mappings").upsert(
      {
        goal_id: input.goalId,
        meal_id: input.mealId,
        priority_score: input.priorityScore,
      },
      { onConflict: "goal_id,meal_id" },
    );
    if (goalErr) throw new Error(`Failed to save goal mapping: ${goalErr.message}`);
  }

  // Update primary compatible alternative if provided
  if (input.alternativeMealId && input.alternativeMealId !== input.mealId) {
    const { error: compatErr } = await supabase.from("meal_compatibilities").upsert(
      {
        meal_id: input.mealId,
        alternative_meal_id: input.alternativeMealId,
        priority: 1,
      },
      { onConflict: "meal_id,alternative_meal_id" },
    );
    if (compatErr) throw new Error(`Failed to save compatible alternative: ${compatErr.message}`);
  }

  // Update outlet availability & daily stock limit
  const targetOutletIds =
    input.outletIds && input.outletIds.length > 0
      ? input.outletIds
      : (
          (
            await supabase
              .from("outlets")
              .select("id")
              .eq("is_active", true)
          ).data ?? []
        ).map((o) => (o as { id: string }).id);

  if (targetOutletIds.length > 0) {
    // Mark unselected outlets unavailable (only for default rows where service_date is null)
    const { data: existingAvail } = await supabase
      .from("meal_availability")
      .select("id, outlet_id")
      .eq("meal_id", input.mealId)
      .is("service_date", null);

    const existingMap = new Map(
      (existingAvail ?? []).map((a) => [
        (a as { outlet_id: string }).outlet_id,
        (a as { id: string }).id,
      ]),
    );

    for (const [oId, availId] of existingMap.entries()) {
      if (!targetOutletIds.includes(oId)) {
        await supabase
          .from("meal_availability")
          .update({ is_available: false })
          .eq("id", availId);
      }
    }

    for (const oId of targetOutletIds) {
      const existingId = existingMap.get(oId);
      if (existingId) {
        await supabase
          .from("meal_availability")
          .update({
            is_available: true,
            daily_stock_limit: input.dailyLimit,
          })
          .eq("id", existingId);
      } else {
        await supabase.from("meal_availability").insert({
          meal_id: input.mealId,
          outlet_id: oId,
          daily_stock_limit: input.dailyLimit,
          is_available: true,
        });
      }
    }
  }

  const actionName =
    input.status === "archived"
      ? "meal.archive"
      : input.status === "active"
        ? "meal.publish"
        : "meal.save_draft";

  await supabase.from("audit_logs").insert({
    actor_id: input.adminId,
    actor_role: "admin",
    action: actionName,
    entity_type: "meal",
    entity_id: input.mealId,
    reason: `Updated meal "${input.name}" (${input.status})`,
    before_state: existing,
    after_state: updatedMeal,
  });

  return updatedMeal;
}

export async function fetchAddMealLookupsRaw() {
  const supabase = createSupabaseAdminClient();
  const [catsRes, cuisRes, dietsRes, goalsRes, allergensRes, tagsRes, outletsRes, mealsRes] =
    await Promise.all([
      supabase
        .from("meal_categories")
        .select("id, name")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("cuisines")
        .select("id, name")
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("dietary_preferences")
        .select("id, name")
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("nutrition_goals")
        .select("id, name")
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("allergens")
        .select("id, name")
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase.from("meal_tags").select("id, name").order("name", { ascending: true }),
      supabase
        .from("outlets")
        .select("id, name")
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase.from("meals").select("name"),
    ]);

  if (catsRes.error) throw new Error(catsRes.error.message);
  if (cuisRes.error) throw new Error(cuisRes.error.message);
  if (dietsRes.error) throw new Error(dietsRes.error.message);
  if (goalsRes.error) throw new Error(goalsRes.error.message);
  if (allergensRes.error) throw new Error(allergensRes.error.message);
  if (tagsRes.error) throw new Error(tagsRes.error.message);
  if (outletsRes.error) throw new Error(outletsRes.error.message);
  if (mealsRes.error) throw new Error(mealsRes.error.message);

  return {
    categories: (catsRes.data ?? []) as LookupOption[],
    cuisines: (cuisRes.data ?? []) as LookupOption[],
    dietaryPreferences: (dietsRes.data ?? []) as LookupOption[],
    goals: (goalsRes.data ?? []) as LookupOption[],
    allergens: (allergensRes.data ?? []) as LookupOption[],
    tags: (tagsRes.data ?? []) as LookupOption[],
    outlets: (outletsRes.data ?? []) as LookupOption[],
    existingNames: (mealsRes.data ?? []).map((m) => (m as { name: string }).name.toLowerCase()),
  };
}

export interface CreateMealInput {
  adminId: string | null;
  name: string;
  description: string;
  categoryId: string;
  cuisineId: string;
  dietaryPreferenceId: string;
  portionInfo: string | null;
  prepNotes: string | null;
  prepLeadMinutes: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  provenanceNote: string | null;
  ingredientNames: string[];
  allergenIds: string[];
  tagIds: string[];
  goalIds: string[];
  outletIds: string[];
  dailyLimit: number | null;
  status: "draft" | "active";
}

export async function createMealInDb(input: CreateMealInput) {
  const supabase = createSupabaseAdminClient();
  const codeSlug = input.name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 24);
  const code = `${codeSlug || "MEAL"}_${Date.now().toString(36).toUpperCase()}`;

  const { data: created, error: createErr } = await supabase
    .from("meals")
    .insert({
      code,
      name: input.name.trim(),
      description: input.description.trim() || input.name.trim(),
      category_id: input.categoryId,
      cuisine_id: input.cuisineId,
      dietary_preference_id: input.dietaryPreferenceId,
      portion_info: input.portionInfo,
      prep_notes: input.prepNotes,
      prep_lead_minutes: input.prepLeadMinutes,
      status: input.status,
    })
    .select("*")
    .single();

  if (createErr || !created) {
    throw new Error(createErr?.message ?? "Failed to create meal");
  }

  const mealId = (created as { id: string }).id;

  await supabase.from("meal_nutrition").insert({
    meal_id: mealId,
    calories_kcal: input.kcal,
    protein_g: input.proteinG,
    carbs_g: input.carbsG,
    fat_g: input.fatG,
    provenance_note: input.provenanceNote,
  });

  if (input.allergenIds.length > 0) {
    await supabase.from("meal_allergens").insert(
      input.allergenIds.map((allergenId) => ({ meal_id: mealId, allergen_id: allergenId })),
    );
  }

  if (input.tagIds.length > 0) {
    await supabase.from("meal_tag_map").insert(
      input.tagIds.map((tagId) => ({ meal_id: mealId, tag_id: tagId })),
    );
  }

  if (input.goalIds.length > 0) {
    await supabase.from("goal_meal_mappings").insert(
      input.goalIds.map((goalId, idx) => ({
        goal_id: goalId,
        meal_id: mealId,
        priority_score: Math.max(1, 10 - idx),
      })),
    );
  }

  for (const ingName of input.ingredientNames) {
    const clean = ingName.trim();
    if (!clean) continue;
    const { data: existingIng } = await supabase
      .from("ingredients")
      .select("id")
      .ilike("name", clean)
      .maybeSingle();

    let ingId = (existingIng as { id: string } | null)?.id;
    if (!ingId) {
      const { data: newIng } = await supabase
        .from("ingredients")
        .insert({ name: clean, is_allergen_source: false })
        .select("id")
        .single();
      ingId = (newIng as { id: string } | null)?.id;
    }
    if (ingId) {
      await supabase
        .from("meal_ingredients")
        .upsert({ meal_id: mealId, ingredient_id: ingId }, { onConflict: "meal_id,ingredient_id" });
    }
  }

  if (input.outletIds.length > 0) {
    await supabase.from("meal_availability").insert(
      input.outletIds.map((outletId) => ({
        meal_id: mealId,
        outlet_id: outletId,
        daily_stock_limit: input.dailyLimit,
        is_available: true,
      })),
    );
  }

  await supabase.from("audit_logs").insert({
    actor_id: input.adminId,
    actor_role: "admin",
    action: input.status === "active" ? "meal.create_publish" : "meal.create_draft",
    entity_type: "meal",
    entity_id: mealId,
    reason: `Created meal "${input.name}" (${input.status})`,
    before_state: null,
    after_state: created,
  });

  return created;
}
