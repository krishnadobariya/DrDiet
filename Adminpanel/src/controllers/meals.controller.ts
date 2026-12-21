import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import {
  createMealInDb,
  fetchAddMealLookupsRaw,
} from "@/models/meals.model";
import { getCatalogueData, saveMealChanges } from "@/services/meals.service";

const outletQuerySchema = z.object({
  outletId: uuidLikeSchema.nullable().optional(),
});

const updateMealSchema = z.object({
  name: z.string().trim().min(1, "Meal name is required").max(160),
  categoryId: uuidLikeSchema,
  cuisineId: uuidLikeSchema,
  dietaryPreferenceId: uuidLikeSchema,
  kcal: z.number().int().min(0).max(5000),
  proteinG: z.number().min(0).max(500),
  carbsG: z.number().min(0).max(500),
  fatG: z.number().min(0).max(500),
  provenanceNote: z.string().max(300).nullable().optional(),
  goalId: uuidLikeSchema.nullable().optional(),
  priorityScore: z.number().int().min(0).max(100).default(0),
  alternativeMealId: uuidLikeSchema.nullable().optional(),
  prepLeadMinutes: z.number().int().min(0).max(2880).default(120),
  dailyLimit: z.number().int().min(0).max(10000).nullable().optional(),
  outletIds: z.array(uuidLikeSchema).optional(),
  status: z.enum(["draft", "active", "archived"]),
});

async function getOptionalAdminUserId(): Promise<string | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function handleGetCatalogue(rawOutletId: string | null) {
  const parsed = outletQuerySchema.safeParse({
    outletId: rawOutletId && rawOutletId !== "all" ? rawOutletId : null,
  });
  const outletId = parsed.success ? (parsed.data.outletId ?? null) : null;
  return getCatalogueData(outletId);
}

const createMealSchema = z.object({
  name: z.string().trim().min(1, "Meal name is required").max(160),
  description: z.string().max(1000).default(""),
  categoryId: uuidLikeSchema,
  cuisineId: uuidLikeSchema,
  dietaryPreferenceId: uuidLikeSchema,
  portionInfo: z.string().max(200).nullable().optional(),
  prepNotes: z.string().max(500).nullable().optional(),
  prepLeadMinutes: z.number().int().min(0).max(2880).default(120),
  kcal: z.number().int().min(0).max(5000),
  proteinG: z.number().min(0).max(500),
  carbsG: z.number().min(0).max(500),
  fatG: z.number().min(0).max(500),
  provenanceNote: z.string().max(300).nullable().optional(),
  ingredientNames: z.array(z.string()).default([]),
  allergenIds: z.array(uuidLikeSchema).default([]),
  tagIds: z.array(uuidLikeSchema).default([]),
  goalIds: z.array(uuidLikeSchema).default([]),
  outletIds: z.array(uuidLikeSchema).default([]),
  dailyLimit: z.number().int().min(0).max(10000).nullable().optional(),
  status: z.enum(["draft", "active"]).default("draft"),
});

export async function handleGetAddMealLookups() {
  return fetchAddMealLookupsRaw();
}

export async function handleCreateMeal(body: unknown) {
  const parsed = createMealSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid meal payload");
  }
  const adminId = await getOptionalAdminUserId();
  return createMealInDb({
    adminId,
    name: parsed.data.name,
    description: parsed.data.description,
    categoryId: parsed.data.categoryId,
    cuisineId: parsed.data.cuisineId,
    dietaryPreferenceId: parsed.data.dietaryPreferenceId,
    portionInfo: parsed.data.portionInfo ?? null,
    prepNotes: parsed.data.prepNotes ?? null,
    prepLeadMinutes: parsed.data.prepLeadMinutes,
    kcal: parsed.data.kcal,
    proteinG: parsed.data.proteinG,
    carbsG: parsed.data.carbsG,
    fatG: parsed.data.fatG,
    provenanceNote: parsed.data.provenanceNote ?? null,
    ingredientNames: parsed.data.ingredientNames,
    allergenIds: parsed.data.allergenIds,
    tagIds: parsed.data.tagIds,
    goalIds: parsed.data.goalIds,
    outletIds: parsed.data.outletIds,
    dailyLimit: parsed.data.dailyLimit ?? null,
    status: parsed.data.status,
  });
}

export async function handleUpdateMeal(mealId: string, body: unknown) {
  const idCheck = uuidLikeSchema.safeParse(mealId);
  if (!idCheck.success) {
    throw new Error("Invalid meal ID");
  }

  const parsed = updateMealSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid meal update payload");
  }

  const adminId = await getOptionalAdminUserId();
  return saveMealChanges({
    mealId: idCheck.data,
    adminId,
    name: parsed.data.name,
    categoryId: parsed.data.categoryId,
    cuisineId: parsed.data.cuisineId,
    dietaryPreferenceId: parsed.data.dietaryPreferenceId,
    kcal: parsed.data.kcal,
    proteinG: parsed.data.proteinG,
    carbsG: parsed.data.carbsG,
    fatG: parsed.data.fatG,
    provenanceNote: parsed.data.provenanceNote ?? null,
    goalId: parsed.data.goalId ?? null,
    priorityScore: parsed.data.priorityScore,
    alternativeMealId: parsed.data.alternativeMealId ?? null,
    prepLeadMinutes: parsed.data.prepLeadMinutes,
    dailyLimit: parsed.data.dailyLimit ?? null,
    outletIds: parsed.data.outletIds,
    status: parsed.data.status,
  });
}
