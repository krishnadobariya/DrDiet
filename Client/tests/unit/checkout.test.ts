import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const seenEvents = new Set<string>();
const activatedAttempts = new Map<string, string>();
const rpcCalls: string[] = [];

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    from: (table: string) => {
      if (table === "webhook_events") {
        return {
          select: () => ({
            eq: () => ({
              eq: (_col: string, eventId: string) => ({
                maybeSingle: async () => ({
                  data: seenEvents.has(eventId) ? { id: eventId } : null,
                }),
              }),
            }),
          }),
          insert: async (row: { provider_event_id: string }) => {
            seenEvents.add(row.provider_event_id);
            return { error: null };
          },
        };
      }
      if (table === "payments") {
        return {
          select: () => ({
            eq: (_col: string, attemptId: string) => ({
              maybeSingle: async () => ({
                data: activatedAttempts.has(attemptId)
                  ? { subscription_id: activatedAttempts.get(attemptId) }
                  : null,
              }),
            }),
          }),
        };
      }
      if (table === "payment_attempts") {
        return {
          update: () => ({
            eq: async () => ({ error: null }),
          }),
        };
      }
      return {};
    },
    rpc: async (fnName: string, args: { p_payment_attempt_id: string }) => {
      rpcCalls.push(fnName);
      const subId = `sub_${args.p_payment_attempt_id}`;
      activatedAttempts.set(args.p_payment_attempt_id, subId);
      return { data: subId, error: null };
    },
  }),
}));

import { MockPaymentAdapter } from "@/integrations/payment/mockPayment.adapter";
import { CheckoutService, computeEffectiveRateSnapshot, TRIAL_MEAL_PRICE_PAISE } from "@/services/checkout.service";

describe("Phase 6 checkout, webhooks & activation (AC-03, AC-07, AC-08)", () => {
  beforeEach(() => {
    seenEvents.clear();
    activatedAttempts.clear();
    rpcCalls.length = 0;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    process.env.SUPABASE_SECRET_KEY = "sb_secret_test";
    process.env.MOCK_WEBHOOK_SECRET = "test_webhook_secret_1234";
  });

  it("verifies HMAC webhook signatures and rejects tampered payloads", () => {
    const adapter = new MockPaymentAdapter();
    const payload = JSON.stringify({ status: "succeeded", amount: 9900 });
    const sig = adapter.signWebhookPayload(payload);

    expect(adapter.verifyWebhookSignature(payload, sig)).toBe(true);
    expect(adapter.verifyWebhookSignature(payload, "bad-sig")).toBe(false);
    expect(adapter.verifyWebhookSignature('{"status":"succeeded","amount":1}', sig)).toBe(false);
  });

  it("does NOT activate subscription on pending or failed payments (AC-07)", async () => {
    const pendingRes = await CheckoutService.handleVerifiedPaymentEvent({
      provider: "mock",
      providerEventId: "evt_pending_1",
      paymentAttemptId: "att-1",
      providerPaymentId: "pay-1",
      status: "pending",
      rawPayload: {},
    });

    expect(pendingRes.activated).toBe(false);
    expect(pendingRes.subscriptionId).toBeNull();
    expect(rpcCalls).toHaveLength(0);

    const failedRes = await CheckoutService.handleVerifiedPaymentEvent({
      provider: "mock",
      providerEventId: "evt_failed_1",
      paymentAttemptId: "att-2",
      providerPaymentId: "pay-2",
      status: "failed",
      rawPayload: {},
    });

    expect(failedRes.activated).toBe(false);
    expect(rpcCalls).toHaveLength(0);
  });

  it("activates subscription exactly once when duplicate webhook arrives (AC-08)", async () => {
    const first = await CheckoutService.handleVerifiedPaymentEvent({
      provider: "mock",
      providerEventId: "evt_success_dup",
      paymentAttemptId: "att-dup",
      providerPaymentId: "pay-dup",
      status: "succeeded",
      rawPayload: {},
    });

    expect(first.activated).toBe(true);
    expect(first.deduplicated).toBe(false);
    expect(rpcCalls).toHaveLength(1);

    const second = await CheckoutService.handleVerifiedPaymentEvent({
      provider: "mock",
      providerEventId: "evt_success_dup",
      paymentAttemptId: "att-dup",
      providerPaymentId: "pay-dup",
      status: "succeeded",
      rawPayload: {},
    });

    expect(second.activated).toBe(true);
    expect(second.deduplicated).toBe(true);
    expect(second.subscriptionId).toBe(first.subscriptionId);
    expect(rpcCalls).toHaveLength(1);
  });

  it("computes effective rate snapshot and ₹99 trial price accurately (AC-03)", () => {
    expect(TRIAL_MEAL_PRICE_PAISE).toBe(9900);
    expect(computeEffectiveRateSnapshot(599900, 30)).toBe(19997);
  });
});
