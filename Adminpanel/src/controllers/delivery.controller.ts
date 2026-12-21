import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import {
  bookDeliveryGroupInDb,
  recordManualDeliveryInDb,
} from "@/models/delivery.model";
import { getDeliveryPageData } from "@/services/delivery.service";

const querySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  outletId: uuidLikeSchema.nullable().optional(),
});

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.enum(["book", "retry"]),
    groupId: uuidLikeSchema,
  }),
  z.object({
    action: z.literal("manual_delivery"),
    groupId: uuidLikeSchema,
    carrier: z.string().trim().min(1, "Carrier is required").max(120),
    carrierRef: z.string().trim().min(1, "Carrier reference is required").max(120),
    reason: z.string().trim().min(1, "Reason is required").max(500),
  }),
]);

async function getOptionalAdminUserId(): Promise<string | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function handleGetDelivery(rawDate: string | null, rawOutletId: string | null) {
  const parsed = querySchema.safeParse({
    date: rawDate || null,
    outletId: rawOutletId && rawOutletId !== "all" ? rawOutletId : null,
  });

  return getDeliveryPageData({
    serviceDate: parsed.success ? (parsed.data.date ?? null) : null,
    outletId: parsed.success ? (parsed.data.outletId ?? null) : null,
  });
}

export async function handleDeliveryAction(body: unknown) {
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid delivery action payload");
  }

  const adminId = await getOptionalAdminUserId();
  const payload = parsed.data;

  if (payload.action === "manual_delivery") {
    return recordManualDeliveryInDb({
      groupId: payload.groupId,
      carrier: payload.carrier,
      carrierRef: payload.carrierRef,
      reason: payload.reason,
      adminId,
    });
  }

  return bookDeliveryGroupInDb({ groupId: payload.groupId, adminId });
}
