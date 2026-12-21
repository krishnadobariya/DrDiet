import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import {
  createTaxonomyItem,
  getCategoriesPageData,
  updateIngredient,
} from "@/services/categories.service";

const createSchema = z.object({
  kind: z.enum(["ingredient", "category", "cuisine", "diet", "tag"]),
  name: z.string().trim().min(1, "Name is required").max(120),
  allergenId: uuidLikeSchema.nullable().optional(),
});

const updateIngredientSchema = z.object({
  id: uuidLikeSchema,
  name: z.string().trim().min(1, "Ingredient name is required").max(120),
  allergenId: uuidLikeSchema.nullable(),
  reason: z.string().trim().min(1, "A reason is required for the audit log").max(500),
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

export async function handleGetCategories() {
  return getCategoriesPageData();
}

export async function handleCreateTaxonomyItem(body: unknown) {
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid payload");
  }
  const adminId = await getOptionalAdminUserId();
  return createTaxonomyItem({
    kind: parsed.data.kind,
    name: parsed.data.name,
    allergenId: parsed.data.allergenId ?? null,
    adminId,
  });
}

export async function handleUpdateIngredient(body: unknown) {
  const parsed = updateIngredientSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid ingredient update payload");
  }
  const adminId = await getOptionalAdminUserId();
  return updateIngredient({
    id: parsed.data.id,
    name: parsed.data.name,
    allergenId: parsed.data.allergenId,
    reason: parsed.data.reason,
    adminId,
  });
}
