import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import {
  executeSubscriptionAdminAction,
  getSubscriptionsList,
} from "@/services/subscriptions.service";

const outletQuerySchema = z.object({
  outletId: uuidLikeSchema.nullable().optional(),
});

const actionBodySchema = z.object({
  action: z.enum(["pause", "resume", "adjust", "cancel"]),
  reason: z.string().trim().min(1, "A reason is required for this action.").max(1000),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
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

export async function handleListSubscriptions(rawOutletId: string | null) {
  const parsed = outletQuerySchema.safeParse({
    outletId: rawOutletId && rawOutletId !== "all" ? rawOutletId : null,
  });
  const outletId = parsed.success ? (parsed.data.outletId ?? null) : null;
  return getSubscriptionsList(outletId);
}

export async function handleSubscriptionAction(subscriptionId: string, body: unknown) {
  const idCheck = uuidLikeSchema.safeParse(subscriptionId);
  if (!idCheck.success) {
    throw new Error("Invalid subscription ID");
  }

  const parsed = actionBodySchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid action payload");
  }

  const adminId = await getOptionalAdminUserId();
  return executeSubscriptionAdminAction({
    subscriptionId: idCheck.data,
    action: parsed.data.action,
    adminId,
    reason: parsed.data.reason,
    startDate: parsed.data.startDate,
    endDate: parsed.data.endDate,
  });
}
