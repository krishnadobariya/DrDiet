import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const upsertMealSchema = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(1000),
  categoryId: z.string().uuid(),
  cuisineId: z.string().uuid(),
  dietaryPreferenceId: z.string().uuid(),
  spiceLevel: z.enum(["mild", "medium", "spicy"]).default("medium"),
  portionInfo: z.string().trim().max(120).optional(),
  prepNotes: z.string().trim().max(500).optional(),
  prepLeadMinutes: z.number().int().min(0).max(1440).default(120),
  imageUrls: z.array(z.string().url()).default([]),
  status: z.enum(["draft", "active", "archived"]).default("active"),
  nutrition: z.object({
    caloriesKcal: z.number().int().min(0).max(5000),
    proteinG: z.number().min(0).max(500),
    carbsG: z.number().min(0).max(500),
    fatG: z.number().min(0).max(500),
    fiberG: z.number().min(0).max(200).default(0),
    provenanceNote: z.string().trim().max(250).optional(),
  }),
  allergenIds: z.array(z.string().uuid()).default([]),
});

export type UpsertMealInput = z.infer<typeof upsertMealSchema>;

export interface MealSummary {
  id: string;
  code: string;
  slug?: string;
  name: string;
  description: string;
  status: "draft" | "active" | "archived";
  spiceLevel: "mild" | "medium" | "spicy";
  imageUrls: string[];
  category: { id: string; slug: string; name: string };
  cuisine: { id: string; slug: string; name: string };
  diet: { id: string; slug: string; name: string };
  nutrition: {
    caloriesKcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
    provenanceNote: string | null;
  } | null;
  allergens: Array<{ id: string; code: string; name: string }>;
  goalPriorities: Record<string, number>;
}

interface RawMealRow {
  id: string;
  code: string;
  name: string;
  description: string;
  status: "draft" | "active" | "archived";
  spice_level: "mild" | "medium" | "spicy";
  image_urls: string[] | null;
  meal_categories: { id: string; slug: string; name: string } | null;
  cuisines: { id: string; slug: string; name: string } | null;
  dietary_preferences: { id: string; slug: string; name: string } | null;
  meal_nutrition: {
    calories_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g: number;
    provenance_note: string | null;
  } | null;
  meal_allergens: Array<{ allergens: { id: string; code: string; name: string } | null }> | null;
  goal_meal_mappings: Array<{ goal_id: string; priority_score: number }> | null;
}

export function toMealSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function mapRawMeal(row: RawMealRow): MealSummary {
  const goalPriorities: Record<string, number> = {};
  for (const g of row.goal_meal_mappings ?? []) {
    goalPriorities[g.goal_id] = g.priority_score;
  }

  return {
    id: row.id,
    code: row.code,
    slug: toMealSlug(row.name),
    name: row.name,
    description: row.description,
    status: row.status,
    spiceLevel: row.spice_level,
    imageUrls: row.image_urls ?? [],
    category: row.meal_categories ?? { id: "", slug: "", name: "Uncategorised" },
    cuisine: row.cuisines ?? { id: "", slug: "", name: "General" },
    diet: row.dietary_preferences ?? { id: "", slug: "", name: "Standard" },
    nutrition: row.meal_nutrition
      ? {
          caloriesKcal: row.meal_nutrition.calories_kcal,
          proteinG: Number(row.meal_nutrition.protein_g),
          carbsG: Number(row.meal_nutrition.carbs_g),
          fatG: Number(row.meal_nutrition.fat_g),
          fiberG: Number(row.meal_nutrition.fiber_g),
          provenanceNote: row.meal_nutrition.provenance_note,
        }
      : null,
    allergens: (row.meal_allergens ?? [])
      .map((ma) => ma.allergens)
      .filter((a): a is { id: string; code: string; name: string } => a !== null),
    goalPriorities,
  };
}

const MEAL_SELECT = `
  id, code, name, description, status, spice_level, image_urls,
  meal_categories ( id, slug, name ),
  cuisines ( id, slug, name ),
  dietary_preferences ( id, slug, name ),
  meal_nutrition ( calories_kcal, protein_g, carbs_g, fat_g, fiber_g, provenance_note ),
  meal_allergens ( allergens ( id, code, name ) ),
  goal_meal_mappings ( goal_id, priority_score )
`;

export const MealModel = {
  async listActiveMeals(): Promise<MealSummary[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("meals")
      .select(MEAL_SELECT)
      .eq("status", "active")
      .order("name");

    if (error) {
      throw new Error(error.message);
    }

    return ((data ?? []) as unknown as RawMealRow[]).map(mapRawMeal);
  },

  async getActiveMealById(idOrSlug: string): Promise<MealSummary | null> {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

    if (!isUuid) {
      const normalized = idOrSlug.toLowerCase();
      const meals = await this.listActiveMeals();
      return (
        meals.find((m) => m.slug === normalized || m.code.toLowerCase() === normalized) ?? null
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("meals")
      .select(MEAL_SELECT)
      .eq("id", idOrSlug)
      .eq("status", "active")
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return mapRawMeal(data as unknown as RawMealRow);
  },

  async listAllMealsAdmin(): Promise<MealSummary[]> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.from("meals").select(MEAL_SELECT).order("created_at", { ascending: false });
    if (error) {
      throw new Error(error.message);
    }
    return ((data ?? []) as unknown as RawMealRow[]).map(mapRawMeal);
  },

  async getCatalogueOptions() {
    const admin = createSupabaseAdminClient();
    const [{ data: categories }, { data: cuisines }, { data: diets }, { data: allergens }] = await Promise.all([
      admin.from("meal_categories").select("id, slug, name").eq("is_active", true).order("sort_order"),
      admin.from("cuisines").select("id, slug, name").eq("is_active", true).order("name"),
      admin.from("dietary_preferences").select("id, slug, name").eq("is_active", true).order("name"),
      admin.from("allergens").select("id, code, name").eq("is_active", true).order("name"),
    ]);

    return {
      categories: (categories ?? []) as Array<{ id: string; slug: string; name: string }>,
      cuisines: (cuisines ?? []) as Array<{ id: string; slug: string; name: string }>,
      diets: (diets ?? []) as Array<{ id: string; slug: string; name: string }>,
      allergens: (allergens ?? []) as Array<{ id: string; code: string; name: string }>,
    };
  },

  async createMeal(input: UpsertMealInput): Promise<string> {
    const admin = createSupabaseAdminClient();
    const { data: created, error } = await admin
      .from("meals")
      .insert({
        code: input.code,
        name: input.name,
        description: input.description,
        category_id: input.categoryId,
        cuisine_id: input.cuisineId,
        dietary_preference_id: input.dietaryPreferenceId,
        spice_level: input.spiceLevel,
        portion_info: input.portionInfo ?? null,
        prep_notes: input.prepNotes ?? null,
        prep_lead_minutes: input.prepLeadMinutes,
        image_urls: input.imageUrls,
        status: input.status,
      })
      .select("id")
      .single();

    if (error || !created) {
      throw new Error(error?.message ?? "Failed to create meal.");
    }

    const mealId = created.id as string;

    await admin.from("meal_nutrition").insert({
      meal_id: mealId,
      calories_kcal: input.nutrition.caloriesKcal,
      protein_g: input.nutrition.proteinG,
      carbs_g: input.nutrition.carbsG,
      fat_g: input.nutrition.fatG,
      fiber_g: input.nutrition.fiberG,
      provenance_note: input.nutrition.provenanceNote ?? null,
    });

    if (input.allergenIds.length > 0) {
      await admin.from("meal_allergens").insert(
        input.allergenIds.map((allergenId) => ({ meal_id: mealId, allergen_id: allergenId }))
      );
    }

    return mealId;
  },

  async updateMealStatus(mealId: string, status: "draft" | "active" | "archived"): Promise<void> {
    const admin = createSupabaseAdminClient();
    const { error } = await admin
      .from("meals")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", mealId);

    if (error) {
      throw new Error(error.message);
    }
  },
};
