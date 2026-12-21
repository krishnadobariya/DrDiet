import "server-only";
import {
  createTaxonomyItemInDb,
  listCategoriesPageRaw,
  updateIngredientInDb,
} from "@/models/categories.model";

export interface IngredientItemDto {
  id: string;
  name: string;
  allergenId: string | null;
  allergenName: string;
  usedInCount: number;
  usedInMeals: string[];
}

export interface CountItemDto {
  id: string;
  name: string;
  count: string;
}

export interface CategoriesPageDataDto {
  ingredients: IngredientItemDto[];
  allergens: Array<{ id: string; code: string; name: string }>;
  categories: CountItemDto[];
  cuisines: CountItemDto[];
  diets: CountItemDto[];
  tags: Array<{ id: string; name: string }>;
}

export async function getCategoriesPageData(): Promise<CategoriesPageDataDto> {
  const raw = await listCategoriesPageRaw();

  const ingredients: IngredientItemDto[] = raw.ingredients.map((ing) => {
    const usages = raw.mealIngredients.filter((mi) => mi.ingredient_id === ing.id);
    const mealNames = usages
      .map((u) => u.meals?.name)
      .filter((n): n is string => Boolean(n));

    return {
      id: ing.id,
      name: ing.name,
      allergenId: ing.allergen_id,
      allergenName: ing.allergens?.name ?? "None",
      usedInCount: mealNames.length,
      usedInMeals: mealNames,
    };
  });

  const categories: CountItemDto[] = raw.categories.map((c) => {
    const count = raw.meals.filter((m) => m.category_id === c.id).length;
    return { id: c.id, name: c.name, count: `${count} meal${count === 1 ? "" : "s"}` };
  });

  const cuisines: CountItemDto[] = raw.cuisines.map((c) => {
    const count = raw.meals.filter((m) => m.cuisine_id === c.id).length;
    return { id: c.id, name: c.name, count: `${count} meal${count === 1 ? "" : "s"}` };
  });

  const diets: CountItemDto[] = raw.diets.map((d) => {
    const count = raw.meals.filter((m) => m.dietary_preference_id === d.id).length;
    return { id: d.id, name: d.name, count: `${count} meal${count === 1 ? "" : "s"}` };
  });

  return {
    ingredients,
    allergens: raw.allergens,
    categories,
    cuisines,
    diets,
    tags: raw.tags.map((t) => ({ id: t.id, name: t.name })),
  };
}

export async function createTaxonomyItem(params: {
  kind: "ingredient" | "category" | "cuisine" | "diet" | "tag";
  name: string;
  allergenId?: string | null;
  adminId: string | null;
}) {
  return createTaxonomyItemInDb(params);
}

export async function updateIngredient(params: {
  id: string;
  name: string;
  allergenId: string | null;
  reason: string;
  adminId: string | null;
}) {
  return updateIngredientInDb(params);
}
