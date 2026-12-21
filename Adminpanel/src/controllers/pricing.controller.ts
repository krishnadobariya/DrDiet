import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import { createPricingBandInDb, saveOrPublishPricingInDb } from "@/models/pricing.model";
import { getPricingPageData } from "@/services/pricing.service";

const addBandSchema = z.object({
  minMeals: z.number().int().min(1),
  maxMeals: z.number().int().min(1).nullable(),
  ratePerMealPaise: z.number().int().min(100),
  effectiveFrom: z.string().nullable().optional(),
  reason: z.string().trim().min(1, "A reason is required").max(500),
});

const savePricingSchema = z.object({
  mode: z.enum(["draft", "publish"]),
  bands: z.array(
    z.object({
      id: uuidLikeSchema,
      ratePerMealPaise: z.number().int().min(100),
    }),
  ),
  trialMealPaise: z.number().int().min(0),
  gstPercent: z.number().int().min(0).max(28),
  effectiveFrom: z.string().default(""),
  approvedBy: z.string().default(""),
  reason: z.string().default(""),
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

export async function handleGetPricing() {
  return getPricingPageData();
}

export async function handleAddPricingBand(body: unknown) {
  const parsed = addBandSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid pricing band payload");
  }
  if (parsed.data.maxMeals !== null && parsed.data.maxMeals < parsed.data.minMeals) {
    throw new Error("Max meals must be greater than or equal to min meals");
  }
  const adminId = await getOptionalAdminUserId();
  return createPricingBandInDb({
    minMeals: parsed.data.minMeals,
    maxMeals: parsed.data.maxMeals,
    ratePerMealPaise: parsed.data.ratePerMealPaise,
    effectiveFrom: parsed.data.effectiveFrom ?? null,
    reason: parsed.data.reason,
    adminId,
  });
}

export async function handleSaveOrPublishPricing(body: unknown) {
  const parsed = savePricingSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid pricing payload");
  }

  if (parsed.data.mode === "publish") {
    if (!parsed.data.approvedBy.trim()) {
      throw new Error("Commercial approver name is required to publish");
    }
    if (!parsed.data.effectiveFrom.trim()) {
      throw new Error("Effective from date is required to publish");
    }
    if (!parsed.data.reason.trim()) {
      throw new Error("Reason for change is required to publish");
    }
  }

  const adminId = await getOptionalAdminUserId();
  await saveOrPublishPricingInDb({
    ...parsed.data,
    adminId,
  });
  return { saved: true };
}
