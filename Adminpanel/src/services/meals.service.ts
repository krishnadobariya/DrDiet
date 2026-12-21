import "server-only";
import {
  listCatalogueMealsRaw,
  updateMealInDb,
  type MealLookups,
  type UpdateMealInput,
} from "@/models/meals.model";

export type MealStatus = "Published" | "Draft" | "Archived";

export interface MealItemDto {
  id: string;
  code: string;
  name: string;
  categoryId: string;
  category: string;
  cuisineId: string;
  cuisine: string;
  dietaryPreferenceId: string;
  diet: string;
  dietaryTag: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  dataSource: string;
  ingredients: string[];
  allergens: string[];
  goalId: string | null;
  goalMapping: string;
  priorityScore: number;
  alternativeMealId: string | null;
  compatibleAlternative: string;
  prepLeadMinutes: number;
  prepLeadTime: string;
  dailyLimit: number;
  outletIds: string[];
  outlets: string;
  status: MealStatus;
  available: string;
  imageUrl: string | null;
}

export interface CataloguePageDataDto {
  meals: MealItemDto[];
  lookups: MealLookups;
}

function mapStatus(dbStatus: string): MealStatus {
  if (dbStatus === "active") return "Published";
  if (dbStatus === "archived") return "Archived";
  return "Draft";
}

function formatPrepLeadTime(minutes: number): string {
  if (!minutes || minutes <= 0) return "Not set";
  if (minutes % 60 === 0) {
    const hrs = minutes / 60;
    return `${hrs} hour${hrs > 1 ? "s" : ""}`;
  }
  return `${minutes} mins`;
}

function formatAvailabilitySummary(
  status: MealStatus,
  schedules: Array<{ service_date: string; is_published: boolean }>,
): string {
  if (status === "Archived") return "Not offered";
  if (status === "Draft") return "Not scheduled";
  const published = schedules.filter((s) => s.is_published);
  if (published.length === 0) return "On demand";
  const dayNames = Array.from(
    new Set(
      published.map((s) =>
        new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          weekday: "short",
        }).format(new Date(`${s.service_date}T12:00:00+05:30`)),
      ),
    ),
  );
  return dayNames.slice(0, 4).join(", ");
}

export async function getCatalogueData(outletId: string | null): Promise<CataloguePageDataDto> {
  const raw = await listCatalogueMealsRaw(outletId);
  const mealNameById = new Map(raw.rows.map((r) => [r.id, r.name]));

  const meals: MealItemDto[] = raw.rows.map((row) => {
    const nutrition = Array.isArray(row.meal_nutrition)
      ? row.meal_nutrition[0]
      : row.meal_nutrition;

    const ingredients = row.meal_ingredients
      .map((mi) => mi.ingredients?.name)
      .filter((n): n is string => Boolean(n));

    const allergens = row.meal_allergens
      .map((ma) => ma.allergens?.name)
      .filter((n): n is string => Boolean(n));

    const primaryGoal = [...row.goal_meal_mappings].sort(
      (a, b) => b.priority_score - a.priority_score,
    )[0];

    const primaryCompat = raw.compatibilities.find((c) => c.meal_id === row.id);
    const altName = primaryCompat
      ? (mealNameById.get(primaryCompat.alternative_meal_id) ?? "None")
      : "None";

    const availOutletRows = row.meal_availability.filter((a) => a.is_available && a.outlets?.name);
    const availOutlets = availOutletRows.map((a) => a.outlets!.name);
    const availOutletIds = Array.from(new Set(availOutletRows.map((a) => a.outlet_id)));

    const stockLimit =
      row.meal_availability.find((a) => typeof a.daily_stock_limit === "number")
        ?.daily_stock_limit ?? 60;

    const uiStatus = mapStatus(row.status);
    const dietName = row.dietary_preferences?.name ?? "Veg";

    return {
      id: row.id,
      code: row.code,
      name: row.name,
      categoryId: row.category_id,
      category: row.meal_categories?.name ?? "Lunch",
      cuisineId: row.cuisine_id,
      cuisine: row.cuisines?.name ?? "Indian",
      dietaryPreferenceId: row.dietary_preference_id,
      diet: dietName,
      dietaryTag: dietName,
      kcal: nutrition?.calories_kcal ?? 0,
      proteinG: Number(nutrition?.protein_g ?? 0),
      carbsG: Number(nutrition?.carbs_g ?? 0),
      fatG: Number(nutrition?.fat_g ?? 0),
      dataSource: nutrition?.provenance_note || "Not recorded",
      ingredients,
      allergens,
      goalId: primaryGoal?.goal_id ?? null,
      goalMapping: primaryGoal?.nutrition_goals?.name ?? "Unassigned",
      priorityScore: primaryGoal?.priority_score ?? 0,
      alternativeMealId: primaryCompat?.alternative_meal_id ?? null,
      compatibleAlternative: altName,
      prepLeadMinutes: row.prep_lead_minutes,
      prepLeadTime: formatPrepLeadTime(row.prep_lead_minutes),
      dailyLimit: stockLimit,
      outletIds: availOutletIds,
      outlets: availOutlets.length > 0 ? Array.from(new Set(availOutlets)).join(", ") : "All active outlets",
      status: uiStatus,
      available: formatAvailabilitySummary(uiStatus, row.menu_schedules),
      imageUrl: row.image_urls[0] ?? null,
    };
  });

  return {
    meals,
    lookups: raw.lookups,
  };
}

export async function saveMealChanges(input: UpdateMealInput) {
  return updateMealInDb(input);
}
