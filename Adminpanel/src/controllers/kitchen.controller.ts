import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import { markKitchenMealReadyInDb } from "@/models/kitchen.model";
import { getKitchenPageData } from "@/services/kitchen.service";

const querySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  outletId: uuidLikeSchema.nullable().optional(),
});

const markReadySchema = z.object({
  orderIds: z.array(uuidLikeSchema).min(1),
  mealName: z.string().trim().min(1),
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

export async function handleGetKitchen(rawDate: string | null, rawOutletId: string | null) {
  const parsed = querySchema.safeParse({
    date: rawDate || null,
    outletId: rawOutletId && rawOutletId !== "all" ? rawOutletId : null,
  });

  return getKitchenPageData({
    serviceDate: parsed.success ? (parsed.data.date ?? null) : null,
    outletId: parsed.success ? (parsed.data.outletId ?? null) : null,
  });
}

export async function handleMarkKitchenReady(body: unknown) {
  const parsed = markReadySchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid mark ready payload");
  }
  const adminId = await getOptionalAdminUserId();
  return markKitchenMealReadyInDb({
    orderIds: parsed.data.orderIds,
    mealName: parsed.data.mealName,
    adminId,
  });
}
