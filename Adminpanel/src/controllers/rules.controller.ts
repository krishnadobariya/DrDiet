import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import { getRecommendationRulesData, saveRecommendationRules } from "@/services/rules.service";

const goalTargetSchema = z.object({
  calMin: z.number().int().min(0).max(5000),
  calMax: z.number().int().min(0).max(5000),
  protMin: z.number().min(0).max(500),
  carbsMax: z.number().min(0).max(500),
  fatMax: z.number().min(0).max(500),
});

const saveRulesBodySchema = z.object({
  goalTargets: z.record(uuidLikeSchema, goalTargetSchema),
  rankingOrder: z.array(z.string().min(1)).min(1),
  swapUpdates: z
    .array(
      z.object({
        mealId: uuidLikeSchema,
        alternativeMealId: uuidLikeSchema.nullable(),
      }),
    )
    .optional(),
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

export async function handleGetRecommendationRules() {
  return getRecommendationRulesData();
}

export async function handleSaveRecommendationRules(body: unknown) {
  const parsed = saveRulesBodySchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid recommendation rules payload");
  }

  const adminId = await getOptionalAdminUserId();
  return saveRecommendationRules({
    adminId,
    goalTargets: parsed.data.goalTargets,
    rankingOrder: parsed.data.rankingOrder,
    swapUpdates: parsed.data.swapUpdates,
  });
}
