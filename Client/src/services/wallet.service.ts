import "server-only";
import { WalletModel } from "@/models/wallet.model";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireStaffPermission } from "@/services/authorization.service";
import { CANCELLATION_FEE_PAISE, calculateCancellationCreditPaise } from "@/lib/money";
import { AppError } from "@/lib/errors";

export const WalletService = {
  async getCustomerWalletAndCancellations(customerId: string) {
    const [wallet, cancellations] = await Promise.all([
      WalletModel.getCustomerWallet(customerId),
      WalletModel.listCustomerCancellations(customerId),
    ]);
    return { wallet, cancellations };
  },

  async submitCancellationRequest(customerId: string, subscriptionId: string, reason: string) {
    const ctx = await WalletModel.getSubscriptionCancellationContext(customerId, subscriptionId);
    if (!ctx) {
      throw new AppError("NOT_FOUND", "Subscription not found.");
    }
    if (!["active", "paused"].includes(ctx.status)) {
      throw new AppError("VALIDATION_ERROR", "Only active or paused subscriptions can be cancelled.");
    }

    const calc = calculateCancellationCreditPaise({
      totalPaidPaise: ctx.finalPaidPaise,
      totalMeals: ctx.totalMeals,
      eligibleUnusedMeals: ctx.eligibleUnusedMeals,
      feePaise: CANCELLATION_FEE_PAISE,
      waiveFee: false,
    });

    const id = await WalletModel.createCancellationRequest({
      subscriptionId: ctx.subscriptionId,
      customerId,
      consumedMeals: ctx.consumedMeals,
      lockedOrPreparedMeals: ctx.lockedOrPreparedMeals,
      eligibleUnusedMeals: ctx.eligibleUnusedMeals,
      effectiveRatePaise: calc.effectiveRatePaise,
      eligibleUnusedValuePaise: calc.eligibleUnusedValuePaise,
      cancellationFeePaise: CANCELLATION_FEE_PAISE,
      creditIssuedPaise: calc.creditPaise,
      customerReason: reason,
    });

    return {
      id,
      status: "pending_admin_approval",
      consumedMeals: ctx.consumedMeals,
      lockedOrPreparedMeals: ctx.lockedOrPreparedMeals,
      eligibleUnusedMeals: ctx.eligibleUnusedMeals,
      eligibleUnusedValuePaise: calc.eligibleUnusedValuePaise,
      cancellationFeePaise: CANCELLATION_FEE_PAISE,
      estimatedCreditPaise: calc.creditPaise,
    };
  },

  async listAdminCancellations(actorUserId: string) {
    await requireStaffPermission({
      userId: actorUserId,
      permission: "cancellation.approve",
      entityType: "cancellation_request",
      entityId: "list",
    });
    return WalletModel.listAllCancellationsAdmin();
  },

  async reviewCancellation(params: {
    actorUserId: string;
    requestId: string;
    decision: "approve" | "reject";
    waiveFee: boolean;
    adjustedCreditPaise?: number | null;
    adminReason: string;
  }) {
    const staff = await requireStaffPermission({
      userId: params.actorUserId,
      permission: "cancellation.approve",
      entityType: "cancellation_request",
      entityId: params.requestId,
    });

    const admin = createSupabaseAdminClient();

    if (params.decision === "approve") {
      const { data, error } = await admin.rpc("approve_cancellation_request", {
        p_request_id: params.requestId,
        p_admin_id: params.actorUserId,
        p_waive_fee: params.waiveFee,
        p_adjusted_credit_paise: params.adjustedCreditPaise ?? null,
        p_admin_reason: params.adminReason,
      });

      if (error) {
        if (error.message.includes("already processed")) {
          throw new AppError("CONFLICT", "This cancellation request was already processed.");
        }
        throw new AppError("VALIDATION_ERROR", error.message);
      }

      return data;
    }

    // Reject path: keep subscription at prior status and record reason (AC-13)
    const { data: existing } = await admin
      .from("cancellation_requests")
      .select("*")
      .eq("id", params.requestId)
      .maybeSingle();

    if (!existing) {
      throw new AppError("NOT_FOUND", "Cancellation request not found.");
    }
    if (existing.status !== "pending_admin_approval") {
      throw new AppError("CONFLICT", "This cancellation request was already processed.");
    }

    const { data: rejected, error: rejErr } = await admin
      .from("cancellation_requests")
      .update({
        status: "rejected",
        admin_reason: params.adminReason,
        reviewed_by: params.actorUserId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", params.requestId)
      .eq("status", "pending_admin_approval")
      .select("*")
      .single();

    if (rejErr || !rejected) {
      throw new AppError("CONFLICT", "Could not reject cancellation request.");
    }

    await admin.from("audit_logs").insert({
      actor_id: params.actorUserId,
      actor_role: staff.roles.join(","),
      action: "cancellation.reject",
      entity_type: "cancellation_request",
      entity_id: params.requestId,
      reason: params.adminReason,
      before_state: existing,
      after_state: rejected,
    });

    return rejected;
  },

  async adminAdjustWallet(params: {
    actorUserId: string;
    customerId: string;
    direction: "credit" | "debit";
    amountPaise: number;
    reason: string;
    idempotencyKey: string;
  }) {
    const staff = await requireStaffPermission({
      userId: params.actorUserId,
      permission: "wallet.adjust",
      entityType: "wallet",
      entityId: params.customerId,
    });

    const admin = createSupabaseAdminClient();
    await admin
      .from("wallets")
      .upsert({ customer_id: params.customerId }, { onConflict: "customer_id", ignoreDuplicates: true });

    const { data: wallet } = await admin
      .from("wallets")
      .select("id")
      .eq("customer_id", params.customerId)
      .single();

    if (!wallet) {
      throw new AppError("NOT_FOUND", "Customer wallet not found.");
    }

    const { data: tx, error } = await admin.rpc("post_wallet_transaction", {
      p_wallet_id: wallet.id,
      p_direction: params.direction,
      p_amount_paise: params.amountPaise,
      p_source: "admin_adjustment",
      p_source_id: null,
      p_reason: params.reason,
      p_idempotency_key: params.idempotencyKey,
      p_actor_id: params.actorUserId,
    });

    if (error) {
      throw new AppError("VALIDATION_ERROR", error.message);
    }

    await admin.from("audit_logs").insert({
      actor_id: params.actorUserId,
      actor_role: staff.roles.join(","),
      action: `wallet.${params.direction}`,
      entity_type: "wallet",
      entity_id: wallet.id,
      reason: params.reason,
      after_state: tx,
    });

    return tx;
  },
};
