import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import {
  getCancellationRequests,
  processCancellationDecision,
} from "@/services/cancellations.service";

const outletQuerySchema = z.object({
  outletId: uuidLikeSchema.nullable().optional(),
});

const decisionBodySchema = z.object({
  action: z.enum(["approve", "reject"]),
  waiveFee: z.boolean().default(false),
  adjustedEligiblePaise: z.number().int().min(0).nullable().default(null),
  reason: z.string().max(1000).default(""),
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

export async function handleListCancellations(rawOutletId: string | null) {
  const parsed = outletQuerySchema.safeParse({
    outletId: rawOutletId && rawOutletId !== "all" ? rawOutletId : null,
  });
  const outletId = parsed.success ? (parsed.data.outletId ?? null) : null;
  return getCancellationRequests(outletId);
}

export async function handleCancellationDecision(requestId: string, body: unknown) {
  const idCheck = uuidLikeSchema.safeParse(requestId);
  if (!idCheck.success) {
    throw new Error("Invalid cancellation request ID");
  }

  const parsed = decisionBodySchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid decision payload");
  }

  const adminId = await getOptionalAdminUserId();
  return processCancellationDecision({
    requestId: idCheck.data,
    action: parsed.data.action,
    adminId,
    waiveFee: parsed.data.waiveFee,
    adjustedEligiblePaise: parsed.data.adjustedEligiblePaise,
    reason: parsed.data.reason,
  });
}
