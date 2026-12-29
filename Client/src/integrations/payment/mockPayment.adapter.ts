import "server-only";
import crypto from "node:crypto";
import type {
  PaymentGateway,
  PaymentOrderInput,
  PaymentOrderResult,
} from "@/integrations/payment/types";
import { getServerEnv } from "@/lib/config/env";
import { CashfreePaymentAdapter } from "@/integrations/payment/cashfreePayment.adapter";

export class MockPaymentAdapter implements PaymentGateway {
  public readonly providerName = "mock" as const;

  async createOrder(input: PaymentOrderInput): Promise<PaymentOrderResult> {
    return {
      provider: "mock",
      providerOrderId: `mock_order_${input.checkoutId.slice(0, 8)}_${Date.now()}`,
      status: "created",
    };
  }

  signWebhookPayload(rawBody: string): string {
    const { MOCK_WEBHOOK_SECRET } = getServerEnv();
    return crypto.createHmac("sha256", MOCK_WEBHOOK_SECRET).update(rawBody).digest("hex");
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    if (!signature) return false;
    const expected = this.signWebhookPayload(rawBody);
    const sigBuf = Buffer.from(signature, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  }
}

export function getPaymentGateway(): PaymentGateway {
  const { PAYMENT_PROVIDER } = getServerEnv();
  if (PAYMENT_PROVIDER === "mock") {
    return new MockPaymentAdapter();
  }
  if (PAYMENT_PROVIDER === "cashfree") {
    return new CashfreePaymentAdapter();
  }
  throw new Error("Razorpay adapter is not configured yet. Add official docs in docs/providers/ first.");
}
