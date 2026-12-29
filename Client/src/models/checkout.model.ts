import "server-only";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { PaymentProviderName } from "@/integrations/payment/types";

export const createCheckoutSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(100),
  addressId: z.string().uuid("Please select a delivery address."),
  goalId: z.string().uuid().nullable().optional(),
  isTrial: z.boolean().default(false),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  deliveryDaysCount: z.number().int().min(1).max(180).default(1),
  mealsPerDay: z.number().int().min(1).max(6).default(1),
  weekdays: z.array(z.number().int().min(1).max(7)).min(1),
  deliveryPreference: z.enum(["separate", "consolidated"]).default("separate"),
  couponCode: z.string().trim().max(40).optional(),
  walletRedeemPaise: z.number().int().min(0).default(0),
});

export const simulatePaymentSchema = z.object({
  paymentAttemptId: z.string().uuid(),
  outcome: z.enum(["succeeded", "failed", "pending", "timed_out", "duplicate"]),
});

export type CreateCheckoutInput = z.infer<typeof createCheckoutSchema>;

export const CheckoutModel = {
  async getCustomerAddress(customerId: string, addressId: string) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("addresses")
      .select("id, pin_code, locality, city")
      .eq("id", addressId)
      .eq("customer_id", customerId)
      .is("deleted_at", null)
      .maybeSingle();

    if (error || !data) return null;
    return {
      id: data.id as string,
      pinCode: data.pin_code as string,
      locality: data.locality as string,
      city: data.city as string,
    };
  },

  async getWalletBalancePaise(customerId: string): Promise<number> {
    const admin = createSupabaseAdminClient();
    const { data: wallet } = await admin
      .from("wallets")
      .select("id")
      .eq("customer_id", customerId)
      .maybeSingle();

    if (!wallet) return 0;

    const { data: txs } = await admin
      .from("wallet_transactions")
      .select("direction, amount_paise")
      .eq("wallet_id", wallet.id);

    let balance = 0;
    for (const tx of txs ?? []) {
      balance += tx.direction === "credit" ? (tx.amount_paise as number) : -(tx.amount_paise as number);
    }
    return Math.max(0, balance);
  },

  async findCheckoutByIdempotencyKey(key: string) {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("checkouts")
      .select("id, final_payable_paise, status")
      .eq("idempotency_key", key)
      .maybeSingle();
    return data as { id: string; final_payable_paise: number; status: string } | null;
  },

  async createPendingCheckoutAndAttempt(params: {
    customerId: string;
    idempotencyKey: string;
    configSnapshot: Record<string, unknown>;
    quoteSnapshot: Record<string, unknown>;
    couponId: string | null;
    walletRedeemedPaise: number;
    finalPayablePaise: number;
    provider: PaymentProviderName;
    providerOrderId: string;
  }) {
    const admin = createSupabaseAdminClient();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    const { data: checkout, error: coErr } = await admin
      .from("checkouts")
      .insert({
        customer_id: params.customerId,
        idempotency_key: params.idempotencyKey,
        config_snapshot: params.configSnapshot,
        quote_snapshot: params.quoteSnapshot,
        coupon_id: params.couponId,
        wallet_redeemed_paise: params.walletRedeemedPaise,
        final_payable_paise: params.finalPayablePaise,
        status: "pending",
        expires_at: expiresAt,
      })
      .select("id")
      .single();

    if (coErr || !checkout) {
      throw new Error(coErr?.message ?? "Failed to create checkout.");
    }

    const { data: attempt, error: attErr } = await admin
      .from("payment_attempts")
      .insert({
        checkout_id: checkout.id,
        customer_id: params.customerId,
        provider: params.provider,
        idempotency_key: `attempt_${params.idempotencyKey}`,
        provider_order_id: params.providerOrderId,
        amount_paise: params.finalPayablePaise,
        currency: "INR",
        status: "pending",
      })
      .select("id, provider_order_id, amount_paise, status")
      .single();

    if (attErr || !attempt) {
      throw new Error(attErr?.message ?? "Failed to create payment attempt.");
    }

    return {
      checkoutId: checkout.id as string,
      paymentAttemptId: attempt.id as string,
      providerOrderId: attempt.provider_order_id as string,
      amountPaise: attempt.amount_paise as number,
    };
  },

  async getCustomerContact(customerId: string) {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("customers")
      .select("id, full_name, email, phone")
      .eq("id", customerId)
      .maybeSingle();

    return {
      id: customerId,
      name: (data?.full_name as string | null) ?? null,
      email: (data?.email as string | null) ?? null,
      phone: (data?.phone as string | null) ?? "",
    };
  },

  async getPaymentAttemptForCustomer(attemptId: string, customerId: string) {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("payment_attempts")
      .select("id, checkout_id, customer_id, provider, amount_paise, status, provider_order_id, provider_payment_id")
      .eq("id", attemptId)
      .eq("customer_id", customerId)
      .maybeSingle();
    return data;
  },

  async findPaymentAttemptByProviderOrderId(providerOrderId: string) {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("payment_attempts")
      .select("id, checkout_id, customer_id, provider, amount_paise, status, provider_order_id")
      .eq("provider_order_id", providerOrderId)
      .maybeSingle();
    return data;
  },

  async getPaymentResultByAttempt(attemptId: string, customerId: string) {
    const admin = createSupabaseAdminClient();
    const { data: attempt } = await admin
      .from("payment_attempts")
      .select("id, status, amount_paise, provider_order_id, provider_payment_id")
      .eq("id", attemptId)
      .eq("customer_id", customerId)
      .maybeSingle();

    if (!attempt) return null;

    const { data: payment } = await admin
      .from("payments")
      .select("id, subscription_id, receipt_number, paid_at, amount_paise")
      .eq("payment_attempt_id", attemptId)
      .maybeSingle();

    return { attempt, payment };
  },
};
