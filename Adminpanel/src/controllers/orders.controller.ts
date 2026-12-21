import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import { advanceOrderStatus, getDailyOrdersData } from "@/services/orders.service";

const querySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  outletId: uuidLikeSchema.nullable().optional(),
});

const transitionSchema = z.object({
  nextStatus: z.enum(["in_preparation", "prepared", "dispatched"]),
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

export async function handleGetDailyOrders(
  rawDate: string | null,
  rawOutletId: string | null,
) {
  const parsed = querySchema.safeParse({
    date: rawDate || null,
    outletId: rawOutletId && rawOutletId !== "all" ? rawOutletId : null,
  });

  return getDailyOrdersData({
    serviceDate: parsed.success ? (parsed.data.date ?? null) : null,
    outletId: parsed.success ? (parsed.data.outletId ?? null) : null,
  });
}

export async function handleTransitionOrderStatus(orderId: string, body: unknown) {
  const idCheck = uuidLikeSchema.safeParse(orderId);
  if (!idCheck.success) {
    throw new Error("Invalid order ID");
  }

  const parsed = transitionSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid status transition payload");
  }

  const actorId = await getOptionalAdminUserId();
  return advanceOrderStatus({
    orderId: idCheck.data,
    nextStatus: parsed.data.nextStatus,
    actorId,
  });
}
