import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function listCategoriesPageRaw() {
  const supabase = createSupabaseAdminClient();

  const [
    ingredientsRes,
    allergensRes,
    categoriesRes,
    cuisinesRes,
    dietsRes,
    tagsRes,
    mealsRes,
    mealIngRes,
  ] = await Promise.all([
    supabase
      .from("ingredients")
      .select("id, name, is_allergen_source, allergen_id, allergens ( id, name )")
      .order("name", { ascending: true }),
    supabase
      .from("allergens")
      .select("id, code, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("meal_categories")
      .select("id, slug, name, is_active")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("cuisines")
      .select("id, slug, name, is_active")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("dietary_preferences")
      .select("id, slug, name, is_active")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase.from("meal_tags").select("id, slug, name").order("name", { ascending: true }),
    supabase
      .from("meals")
      .select("id, name, category_id, cuisine_id, dietary_preference_id")
      .neq("status", "archived"),
    supabase.from("meal_ingredients").select("meal_id, ingredient_id, meals ( name )"),
  ]);

  if (ingredientsRes.error) throw new Error(ingredientsRes.error.message);
  if (allergensRes.error) throw new Error(allergensRes.error.message);
  if (categoriesRes.error) throw new Error(categoriesRes.error.message);
  if (cuisinesRes.error) throw new Error(cuisinesRes.error.message);
  if (dietsRes.error) throw new Error(dietsRes.error.message);
  if (tagsRes.error) throw new Error(tagsRes.error.message);
  if (mealsRes.error) throw new Error(mealsRes.error.message);
  if (mealIngRes.error) throw new Error(mealIngRes.error.message);

  return {
    ingredients: (ingredientsRes.data ?? []) as unknown as Array<{
      id: string;
      name: string;
      is_allergen_source: boolean;
      allergen_id: string | null;
      allergens: { id: string; name: string } | null;
    }>,
    allergens: (allergensRes.data ?? []) as Array<{ id: string; code: string; name: string }>,
    categories: (categoriesRes.data ?? []) as Array<{ id: string; slug: string; name: string }>,
    cuisines: (cuisinesRes.data ?? []) as Array<{ id: string; slug: string; name: string }>,
    diets: (dietsRes.data ?? []) as Array<{ id: string; slug: string; name: string }>,
    tags: (tagsRes.data ?? []) as Array<{ id: string; slug: string; name: string }>,
    meals: (mealsRes.data ?? []) as Array<{
      id: string;
      name: string;
      category_id: string;
      cuisine_id: string;
      dietary_preference_id: string;
    }>,
    mealIngredients: (mealIngRes.data ?? []) as unknown as Array<{
      meal_id: string;
      ingredient_id: string;
      meals: { name: string } | null;
    }>,
  };
}

function toSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function createTaxonomyItemInDb(params: {
  kind: "ingredient" | "category" | "cuisine" | "diet" | "tag";
  name: string;
  allergenId?: string | null;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const cleanName = params.name.trim();
  const slug = toSlug(cleanName);

  if (params.kind === "ingredient") {
    const { data, error } = await supabase
      .from("ingredients")
      .insert({
        name: cleanName,
        is_allergen_source: Boolean(params.allergenId),
        allergen_id: params.allergenId ?? null,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  if (params.kind === "category") {
    const { data, error } = await supabase
      .from("meal_categories")
      .insert({ slug, name: cleanName, is_active: true })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  if (params.kind === "cuisine") {
    const { data, error } = await supabase
      .from("cuisines")
      .insert({ slug, name: cleanName, is_active: true })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  if (params.kind === "diet") {
    const { data, error } = await supabase
      .from("dietary_preferences")
      .insert({ slug, name: cleanName, is_active: true })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  const { data, error } = await supabase
    .from("meal_tags")
    .insert({ slug, name: cleanName })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateIngredientInDb(params: {
  id: string;
  name: string;
  allergenId: string | null;
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("ingredients")
    .select("*")
    .eq("id", params.id)
    .single();

  if (fetchErr || !existing) throw new Error("Ingredient not found");

  const { data: updated, error: updateErr } = await supabase
    .from("ingredients")
    .update({
      name: params.name.trim(),
      allergen_id: params.allergenId,
      is_allergen_source: Boolean(params.allergenId),
    })
    .eq("id", params.id)
    .select("*")
    .single();

  if (updateErr || !updated) throw new Error(updateErr?.message ?? "Failed to update ingredient");

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "ingredient.update",
    entity_type: "ingredient",
    entity_id: params.id,
    reason: params.reason,
    before_state: existing,
    after_state: updated,
  });

  return updated;
}
