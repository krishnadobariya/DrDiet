import "server-only";
import { CheckoutModel, type CreateCheckoutInput } from "@/models/checkout.model";
import { PricingService } from "@/services/pricing.service";
import { SubscriptionService } from "@/services/subscription.service";
import { getPaymentGateway, MockPaymentAdapter } from "@/integrations/payment/mockPayment.adapter";
import { CashfreePaymentAdapter } from "@/integrations/payment/cashfreePayment.adapter";
import { getServerEnv } from "@/lib/config/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppError } from "@/lib/errors";
import { formatPaiseInr } from "@/lib/money";

export const TRIAL_MEAL_PRICE_PAISE = 9900; // ₹99.00

export function computeEffectiveRateSnapshot(finalPaidPaise: number, totalMeals: number): number {
  if (totalMeals <= 0) throw new AppError("VALIDATION_ERROR", "Total meals must be positive.");
  return Math.round(finalPaidPaise / totalMeals);
}

export const CheckoutService = {
  async startCheckout(customerId: string, input: CreateCheckoutInput) {
    // 1. Idempotency check
    const existing = await CheckoutModel.findCheckoutByIdempotencyKey(input.idempotencyKey);
    if (existing) {
      throw new AppError("CONFLICT", "This checkout was already submitted.");
    }

    // 2. Revalidate customer address & PIN serviceability
    const address = await CheckoutModel.getCustomerAddress(customerId, input.addressId);
    if (!address) {
      throw new AppError("VALIDATION_ERROR", "Selected delivery address was not found.");
    }

    // 3. Revalidate schedule & pricing server-side
    const quote = await PricingService.calculateQuote(
      {
        startDate: input.startDate,
        deliveryDaysCount: input.isTrial ? 1 : input.deliveryDaysCount,
        mealsPerDay: input.isTrial ? 1 : input.mealsPerDay,
        weekdays: input.isTrial ? [1, 2, 3, 4, 5, 6, 7] : input.weekdays,
        pinCode: address.pinCode,
        couponCode: input.isTrial ? undefined : input.couponCode,
        deliveryPreference: input.deliveryPreference,
      },
      customerId
    );

    const basePricePaise = input.isTrial ? TRIAL_MEAL_PRICE_PAISE : quote.basePricePaise;
    const ratePerMealPaise = input.isTrial ? TRIAL_MEAL_PRICE_PAISE : quote.ratePerMealPaise;
    const totalMeals = input.isTrial ? 1 : quote.totalMeals;
    const couponDiscountPaise = input.isTrial ? 0 : quote.couponDiscountPaise;
    const afterCouponPaise = Math.max(0, basePricePaise - couponDiscountPaise);

    // 4. Validate wallet balance if customer wants to redeem wallet credits
    let walletRedeemPaise = 0;
    if (input.walletRedeemPaise > 0) {
      const balance = await CheckoutModel.getWalletBalancePaise(customerId);
      if (input.walletRedeemPaise > balance) {
        throw new AppError(
          "VALIDATION_ERROR",
          `Wallet balance (${formatPaiseInr(balance)}) is less than requested redemption.`
        );
      }
      walletRedeemPaise = Math.min(input.walletRedeemPaise, afterCouponPaise);
    }

    const finalPayablePaise = Math.max(0, afterCouponPaise - walletRedeemPaise);
    const scheduledDates = quote.scheduledDates;
    const endDate = scheduledDates[scheduledDates.length - 1] ?? input.startDate;

    const gateway = getPaymentGateway();
    const serverEnv = getServerEnv();
    const customerContact = await CheckoutModel.getCustomerContact(customerId);
    const appBaseUrl = serverEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const orderResult = await gateway.createOrder({
      checkoutId: input.idempotencyKey,
      amountPaise: finalPayablePaise,
      currency: "INR",
      idempotencyKey: input.idempotencyKey,
      customer: customerContact,
      returnUrl: `${appBaseUrl}/checkout?order_id={order_id}`,
      notifyUrl: `${appBaseUrl}/api/webhooks/payment`,
    });

    const admin = createSupabaseAdminClient();
    await admin
      .from("customers")
      .update({ outlet_id: quote.outletId, updated_at: new Date().toISOString() })
      .eq("id", customerId);

    const pending = await CheckoutModel.createPendingCheckoutAndAttempt({
      customerId,
      idempotencyKey: input.idempotencyKey,
      configSnapshot: {
        outletId: quote.outletId,
        addressId: address.id,
        goalId: input.goalId ?? "",
        deliveryPreference: input.deliveryPreference,
        mealsPerDay: input.isTrial ? 1 : input.mealsPerDay,
        weekdays: input.weekdays,
        startDate: scheduledDates[0] ?? input.startDate,
        endDate,
        scheduledDates,
        isTrial: input.isTrial,
      },
      quoteSnapshot: {
        totalMeals,
        bandName: input.isTrial ? "One-Time Trial (₹99)" : quote.bandName,
        ratePerMealPaise,
        basePricePaise,
        couponDiscountPaise,
        taxPaise: 0,
        deliveryFeePaise: 0,
      },
      couponId: input.isTrial ? null : quote.couponId,
      walletRedeemedPaise: walletRedeemPaise,
      finalPayablePaise,
      provider: orderResult.provider,
      providerOrderId: orderResult.providerOrderId,
    });

    return {
      ...pending,
      finalPayablePaise,
      totalMeals,
      bandName: input.isTrial ? "One-Time Trial (₹99)" : quote.bandName,
      provider: orderResult.provider,
      paymentSessionId: orderResult.paymentSessionId ?? null,
      cashfreeEnv: gateway.providerName === "cashfree" ? serverEnv.CASHFREE_ENV : null,
      demoMode: gateway.providerName === "mock",
    };
  },

  /**
   * Processes a verified payment webhook or server verification event.
   * Idempotent: duplicate events never activate or allocate twice (AC-08).
   */
  async handleVerifiedPaymentEvent(params: {
    provider: string;
    providerEventId: string;
    paymentAttemptId: string;
    providerPaymentId: string;
    status: "succeeded" | "failed" | "pending" | "timed_out";
    rawPayload: Record<string, unknown>;
  }): Promise<{ activated: boolean; subscriptionId: string | null; deduplicated: boolean }> {
    const admin = createSupabaseAdminClient();

    // 1. Deduplicate webhook event
    const { data: existingEvent } = await admin
      .from("webhook_events")
      .select("id")
      .eq("provider", params.provider)
      .eq("provider_event_id", params.providerEventId)
      .maybeSingle();

    if (existingEvent) {
      const { data: existingPay } = await admin
        .from("payments")
        .select("subscription_id")
        .eq("payment_attempt_id", params.paymentAttemptId)
        .maybeSingle();

      return {
        activated: Boolean(existingPay),
        subscriptionId: (existingPay?.subscription_id as string | undefined) ?? null,
        deduplicated: true,
      };
    }

    await admin.from("webhook_events").insert({
      provider: params.provider,
      provider_event_id: params.providerEventId,
      signature_valid: true,
      payload: params.rawPayload,
    });

    // 2. Non-success outcomes MUST NOT activate subscription (AC-07)
    if (params.status !== "succeeded") {
      await admin
        .from("payment_attempts")
        .update({ status: params.status, updated_at: new Date().toISOString() })
        .eq("id", params.paymentAttemptId);

      return { activated: false, subscriptionId: null, deduplicated: false };
    }

    // 3. Atomic activation in one Postgres RPC transaction
    const receiptNumber = `DRD-${Date.now()}-${params.paymentAttemptId.slice(0, 6).toUpperCase()}`;
    const { data: subscriptionId, error } = await admin.rpc("activate_subscription_from_payment", {
      p_payment_attempt_id: params.paymentAttemptId,
      p_provider_payment_id: params.providerPaymentId,
      p_receipt_number: receiptNumber,
    });

    if (error || !subscriptionId) {
      throw new AppError("INTERNAL_ERROR", error?.message ?? "Subscription activation failed.");
    }

    await SubscriptionService.ensureUpcomingOrdersGenerated(subscriptionId as string);

    return {
      activated: true,
      subscriptionId: subscriptionId as string,
      deduplicated: false,
    };
  },

  /**
   * DEMO helper: generates a signed mock webhook payload and processes it through the real webhook path.
   */
  async simulateMockPayment(params: {
    customerId: string;
    paymentAttemptId: string;
    outcome: "succeeded" | "failed" | "pending" | "timed_out" | "duplicate";
  }) {
    const attempt = await CheckoutModel.getPaymentAttemptForCustomer(
      params.paymentAttemptId,
      params.customerId
    );
    if (!attempt) {
      throw new AppError("NOT_FOUND", "Payment attempt not found.");
    }

    const mockAdapter = new MockPaymentAdapter();
    const mappedStatus = params.outcome === "duplicate" ? "succeeded" : params.outcome;
    const eventId =
      params.outcome === "duplicate"
        ? `evt_dup_${params.paymentAttemptId}`
        : `evt_${params.outcome}_${params.paymentAttemptId}_${Date.now()}`;

    const payload = {
      providerEventId: eventId,
      paymentAttemptId: params.paymentAttemptId,
      providerPaymentId: `mock_pay_${params.paymentAttemptId.slice(0, 8)}`,
      status: mappedStatus,
    };

    const rawBody = JSON.stringify(payload);
    const sig = mockAdapter.signWebhookPayload(rawBody);
    if (!mockAdapter.verifyWebhookSignature(rawBody, sig)) {
      throw new AppError("UNAUTHORIZED", "Invalid mock webhook signature.");
    }

    return this.handleVerifiedPaymentEvent({
      provider: "mock",
      providerEventId: payload.providerEventId,
      paymentAttemptId: payload.paymentAttemptId,
      providerPaymentId: payload.providerPaymentId,
      status: mappedStatus,
      rawPayload: payload,
    });
  },

  /**
   * Server-side verification of a Cashfree payment attempt after checkout modal/redirect.
   */
  async verifyGatewayPayment(params: { customerId: string; paymentAttemptId: string }) {
    const attempt = await CheckoutModel.getPaymentAttemptForCustomer(
      params.paymentAttemptId,
      params.customerId
    );
    if (!attempt) {
      throw new AppError("NOT_FOUND", "Payment attempt not found.");
    }

    if (attempt.provider !== "cashfree") {
      throw new AppError("VALIDATION_ERROR", "Server verification is only supported for live gateways.");
    }

    if (!attempt.provider_order_id) {
      throw new AppError("VALIDATION_ERROR", "Missing provider order ID for payment attempt.");
    }

    const adapter = new CashfreePaymentAdapter();
    const verified = await adapter.fetchOrderStatus(attempt.provider_order_id);

    return this.handleVerifiedPaymentEvent({
      provider: "cashfree",
      providerEventId: `cf_verify_${verified.providerOrderId}_${verified.status}`,
      paymentAttemptId: attempt.id,
      providerPaymentId: verified.providerPaymentId,
      status: verified.status,
      rawPayload: verified.rawPayload,
    });
  },

  /**
   * Processes a verified Cashfree webhook payload.
   */
  async handleCashfreeWebhook(params: {
    rawBody: string;
    signature: string;
    timestamp: string;
  }) {
    const adapter = new CashfreePaymentAdapter();
    if (!adapter.verifyWebhookSignature(params.rawBody, params.signature, params.timestamp)) {
      throw new AppError("UNAUTHORIZED", "Invalid Cashfree webhook signature.");
    }

    const parsed = JSON.parse(params.rawBody) as {
      type?: string;
      event_time?: string;
      data?: {
        order?: { order_id?: string };
        payment?: { cf_payment_id?: string | number; payment_status?: string };
      };
    };

    const providerOrderId = parsed.data?.order?.order_id;
    if (!providerOrderId) {
      throw new AppError("VALIDATION_ERROR", "Missing order_id in Cashfree webhook payload.");
    }

    const attempt = await CheckoutModel.findPaymentAttemptByProviderOrderId(providerOrderId);
    if (!attempt) {
      throw new AppError("NOT_FOUND", "Payment attempt not found for Cashfree order.");
    }

    const eventType = (parsed.type ?? "").toUpperCase();
    const paymentStatus = (parsed.data?.payment?.payment_status ?? "").toUpperCase();
    let status: "succeeded" | "failed" | "pending" | "timed_out" = "pending";

    if (eventType === "PAYMENT_SUCCESS_WEBHOOK" || paymentStatus === "SUCCESS") {
      status = "succeeded";
    } else if (
      eventType === "PAYMENT_FAILED_WEBHOOK" ||
      eventType === "PAYMENT_USER_DROPPED_WEBHOOK" ||
      paymentStatus === "FAILED" ||
      paymentStatus === "USER_DROPPED"
    ) {
      status = "failed";
    }

    const providerPaymentId = String(
      parsed.data?.payment?.cf_payment_id ?? attempt.provider_order_id ?? providerOrderId
    );
    const providerEventId = `cf_wh_${providerOrderId}_${eventType || paymentStatus}_${parsed.event_time ?? params.timestamp}`;

    return this.handleVerifiedPaymentEvent({
      provider: "cashfree",
      providerEventId,
      paymentAttemptId: attempt.id,
      providerPaymentId,
      status,
      rawPayload: parsed as unknown as Record<string, unknown>,
    });
  },
};
