import "server-only";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const requestCancellationSchema = z.object({
  subscriptionId: z.string().uuid(),
  reason: z.string().trim().min(5, "Please tell us why you want to cancel.").max(300),
});

export const reviewCancellationSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  waiveFee: z.boolean().default(false),
  adjustedCreditPaise: z.number().int().min(0).nullable().optional(),
  adminReason: z.string().trim().min(3, "Please enter a reason.").max(300),
});

export const adminWalletAdjustSchema = z.object({
  customerId: z.string().uuid(),
  direction: z.enum(["credit", "debit"]),
  amountPaise: z.number().int().min(100, "Amount must be at least ₹1.00."),
  reason: z.string().trim().min(3, "Reason is required.").max(250),
  idempotencyKey: z.string().trim().min(8).max(100),
});

export interface WalletTransactionItem {
  id: string;
  direction: "credit" | "debit";
  amountPaise: number;
  source: string;
  reason: string;
  createdAt: string;
}

export interface WalletSummary {
  walletId: string | null;
  balancePaise: number;
  transactions: WalletTransactionItem[];
}

export interface CancellationRequestItem {
  id: string;
  subscriptionId: string;
  customerId: string;
  status: string;
  consumedMeals: number;
  lockedOrPreparedMeals: number;
  eligibleUnusedMeals: number;
  effectiveRatePaise: number;
  eligibleUnusedValuePaise: number;
  cancellationFeePaise: number;
  feeWaived: boolean;
  creditIssuedPaise: number;
  customerReason: string;
  adminReason: string | null;
  createdAt: string;
}

export const WalletModel = {
  async getCustomerWallet(customerId: string): Promise<WalletSummary> {
    const supabase = await createSupabaseServerClient();
    const { data: wallet } = await supabase
      .from("wallets")
      .select("id")
      .eq("customer_id", customerId)
      .maybeSingle();

    if (!wallet) {
      return { walletId: null, balancePaise: 0, transactions: [] };
    }

    const { data: txs } = await supabase
      .from("wallet_transactions")
      .select("id, direction, amount_paise, source, reason, created_at")
      .eq("wallet_id", wallet.id)
      .order("created_at", { ascending: false });

    let balancePaise = 0;
    const transactions: WalletTransactionItem[] = (txs ?? []).map((t) => {
      const dir = t.direction as "credit" | "debit";
      const amt = t.amount_paise as number;
      balancePaise += dir === "credit" ? amt : -amt;
      return {
        id: t.id as string,
        direction: dir,
        amountPaise: amt,
        source: t.source as string,
        reason: t.reason as string,
        createdAt: t.created_at as string,
      };
    });

    return {
      walletId: wallet.id as string,
      balancePaise: Math.max(0, balancePaise),
      transactions,
    };
  },

  async getSubscriptionCancellationContext(customerId: string, subscriptionId: string) {
    const admin = createSupabaseAdminClient();
    const { data: sub } = await admin
      .from("subscriptions")
      .select("id, customer_id, status, total_meals_purchased, meals_remaining, subscription_pricing_snapshots ( final_paid_paise )")
      .eq("id", subscriptionId)
      .eq("customer_id", customerId)
      .maybeSingle();

    if (!sub) return null;

    const { data: orders } = await admin
      .from("meal_orders")
      .select("status, cutoff_at")
      .eq("subscription_id", subscriptionId);

    const nowMs = Date.now();
    let consumedMeals = 0;
    let lockedOrPreparedMeals = 0;

    for (const o of orders ?? []) {
      const st = o.status as string;
      if (st === "delivered" || st === "dispatched") {
        consumedMeals += 1;
      } else if (
        st === "locked" ||
        st === "in_preparation" ||
        st === "prepared" ||
        ((st === "scheduled" || st === "confirmed") && new Date(o.cutoff_at as string).getTime() <= nowMs)
      ) {
        lockedOrPreparedMeals += 1;
      }
    }

    const totalMeals = sub.total_meals_purchased as number;
    const snap = sub.subscription_pricing_snapshots as unknown as { final_paid_paise: number } | null;
    const finalPaidPaise = snap?.final_paid_paise ?? 0;

    const eligibleUnusedMeals = Math.max(0, (sub.meals_remaining as number) - lockedOrPreparedMeals);

    return {
      subscriptionId: sub.id as string,
      status: sub.status as string,
      totalMeals,
      finalPaidPaise,
      consumedMeals,
      lockedOrPreparedMeals,
      eligibleUnusedMeals,
    };
  },

  async createCancellationRequest(row: {
    subscriptionId: string;
    customerId: string;
    consumedMeals: number;
    lockedOrPreparedMeals: number;
    eligibleUnusedMeals: number;
    effectiveRatePaise: number;
    eligibleUnusedValuePaise: number;
    cancellationFeePaise: number;
    creditIssuedPaise: number;
    customerReason: string;
  }): Promise<string> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("cancellation_requests")
      .insert({
        subscription_id: row.subscriptionId,
        customer_id: row.customerId,
        status: "pending_admin_approval",
        consumed_meals: row.consumedMeals,
        locked_or_prepared_meals: row.lockedOrPreparedMeals,
        eligible_unused_meals: row.eligibleUnusedMeals,
        effective_rate_paise: row.effectiveRatePaise,
        eligible_unused_value_paise: row.eligibleUnusedValuePaise,
        cancellation_fee_paise: row.cancellationFeePaise,
        credit_issued_paise: row.creditIssuedPaise,
        customer_reason: row.customerReason,
      })
      .select("id")
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Could not submit cancellation request.");
    }
    return data.id as string;
  },

  async listCustomerCancellations(customerId: string): Promise<CancellationRequestItem[]> {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("cancellation_requests")
      .select("*")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false });

    return (data ?? []).map(mapCancellationRow);
  },

  async listAllCancellationsAdmin(): Promise<CancellationRequestItem[]> {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("cancellation_requests")
      .select("*")
      .order("created_at", { ascending: false });

    return (data ?? []).map(mapCancellationRow);
  },
};

function mapCancellationRow(r: Record<string, unknown>): CancellationRequestItem {
  return {
    id: r.id as string,
    subscriptionId: r.subscription_id as string,
    customerId: r.customer_id as string,
    status: r.status as string,
    consumedMeals: r.consumed_meals as number,
    lockedOrPreparedMeals: r.locked_or_prepared_meals as number,
    eligibleUnusedMeals: r.eligible_unused_meals as number,
    effectiveRatePaise: r.effective_rate_paise as number,
    eligibleUnusedValuePaise: r.eligible_unused_value_paise as number,
    cancellationFeePaise: r.cancellation_fee_paise as number,
    feeWaived: Boolean(r.fee_waived),
    creditIssuedPaise: r.credit_issued_paise as number,
    customerReason: r.customer_reason as string,
    adminReason: (r.admin_reason as string | null) ?? null,
    createdAt: r.created_at as string,
  };
}
