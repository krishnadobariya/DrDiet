import "server-only";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { createCheckoutSchema, simulatePaymentSchema, CheckoutModel } from "@/models/checkout.model";
import { CheckoutService } from "@/services/checkout.service";
import { MockPaymentAdapter } from "@/integrations/payment/mockPayment.adapter";
import { AppError, toErrorResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";

const webhookSchema = z.object({
  providerEventId: z.string().min(3),
  paymentAttemptId: z.string().uuid(),
  providerPaymentId: z.string().min(3),
  status: z.enum(["succeeded", "failed", "pending", "timed_out"]),
});

export const CheckoutController = {
  async createCheckout(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = createCheckoutSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid checkout details.");
      }

      const result = await CheckoutService.startCheckout(user.id, parsed.data);
      return { status: 201, body: { ok: true, data: result } };
    } catch (error) {
      logger.warn("Create checkout failed", {
        error: error instanceof Error ? error.message : "unknown",
      });
      return toErrorResponse(error);
    }
  },

  async simulateMockPayment(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = simulatePaymentSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", "Invalid payment simulation request.");
      }

      const result = await CheckoutService.simulateMockPayment({
        customerId: user.id,
        paymentAttemptId: parsed.data.paymentAttemptId,
        outcome: parsed.data.outcome,
      });

      return { status: 200, body: { ok: true, data: result } };
    } catch (error) {
      logger.warn("Simulate payment failed", {
        error: error instanceof Error ? error.message : "unknown",
      });
      return toErrorResponse(error);
    }
  },

  async handlePaymentWebhook(params: {
    rawBody: string;
    mockSignature: string;
    cashfreeSignature: string;
    cashfreeTimestamp: string;
  }) {
    try {
      if (params.cashfreeSignature) {
        const result = await CheckoutService.handleCashfreeWebhook({
          rawBody: params.rawBody,
          signature: params.cashfreeSignature,
          timestamp: params.cashfreeTimestamp,
        });
        return { status: 200, body: { ok: true, data: result } };
      }

      const adapter = new MockPaymentAdapter();
      if (!adapter.verifyWebhookSignature(params.rawBody, params.mockSignature)) {
        throw new AppError("UNAUTHORIZED", "Invalid webhook signature.");
      }

      const parsedJson = JSON.parse(params.rawBody) as unknown;
      const parsed = webhookSchema.safeParse(parsedJson);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", "Invalid webhook payload.");
      }

      const result = await CheckoutService.handleVerifiedPaymentEvent({
        provider: "mock",
        providerEventId: parsed.data.providerEventId,
        paymentAttemptId: parsed.data.paymentAttemptId,
        providerPaymentId: parsed.data.providerPaymentId,
        status: parsed.data.status,
        rawPayload: parsedJson as Record<string, unknown>,
      });

      return { status: 200, body: { ok: true, data: result } };
    } catch (error) {
      logger.warn("Payment webhook failed", {
        error: error instanceof Error ? error.message : "unknown",
      });
      return toErrorResponse(error);
    }
  },

  async verifyPayment(attemptId: string) {
    try {
      const user = await requireAuthenticatedUser();
      const result = await CheckoutService.verifyGatewayPayment({
        customerId: user.id,
        paymentAttemptId: attemptId,
      });
      return { status: 200, body: { ok: true, data: result } };
    } catch (error) {
      logger.warn("Payment verification failed", {
        error: error instanceof Error ? error.message : "unknown",
      });
      return toErrorResponse(error);
    }
  },

  async getStatus(attemptId: string) {
    try {
      const user = await requireAuthenticatedUser();
      const data = await CheckoutModel.getPaymentResultByAttempt(attemptId, user.id);
      if (!data) {
        throw new AppError("NOT_FOUND", "Checkout attempt not found.");
      }
      return { status: 200, body: { ok: true, data } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },
};
