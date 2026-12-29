import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import {
  postWalletAdjustmentInDb,
  reconcileAttemptInDb,
  requestPaymentReversalInDb,
} from "@/models/payments.model";
import { getPaymentsPageData } from "@/services/payments.service";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("wallet_adjustment"),
    customerId: uuidLikeSchema,
    direction: z.enum(["credit", "debit"]),
    amountPaise: z.number().int().min(100, "Amount must be at least ₹1"),
    source: z.enum(["admin_adjustment", "promotion"]).default("admin_adjustment"),
    reason: z.string().trim().min(1, "A reason is required for the audit log").max(500),
  }),
  z.object({
    action: z.literal("reconcile"),
    attemptId: uuidLikeSchema,
  }),
  z.object({
    action: z.literal("request_reversal"),
    paymentId: uuidLikeSchema,
    reason: z.string().trim().min(1, "A reason is required for payment reversal").max(500),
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

export async function handleGetPayments(rawOutletId?: string | null) {
  const parsedOutlet =
    rawOutletId && rawOutletId !== "all" ? uuidLikeSchema.safeParse(rawOutletId) : null;
  const outletId = parsedOutlet?.success ? parsedOutlet.data : null;
  return getPaymentsPageData(outletId);
}

export async function handlePaymentsAction(body: unknown) {
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid payments action payload");
  }

  const adminId = await getOptionalAdminUserId();
  const payload = parsed.data;

  switch (payload.action) {
    case "wallet_adjustment":
      return postWalletAdjustmentInDb({ ...payload, adminId });
    case "reconcile":
      return reconcileAttemptInDb({ attemptId: payload.attemptId, adminId });
    case "request_reversal":
      return requestPaymentReversalInDb({
        paymentId: payload.paymentId,
        reason: payload.reason,
        adminId,
      });
  }
}
