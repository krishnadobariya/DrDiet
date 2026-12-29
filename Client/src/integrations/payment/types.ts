export type PaymentProviderName = "mock" | "razorpay" | "cashfree";

export interface PaymentCustomerInfo {
  id: string;
  phone: string;
  email?: string | null;
  name?: string | null;
}

export interface PaymentOrderInput {
  checkoutId: string;
  amountPaise: number;
  currency: "INR";
  idempotencyKey: string;
  customer?: PaymentCustomerInfo;
  returnUrl?: string;
  notifyUrl?: string;
}

export interface PaymentOrderResult {
  provider: PaymentProviderName;
  providerOrderId: string;
  paymentSessionId?: string;
  status: "created" | "pending" | "succeeded" | "failed" | "timed_out";
}

export interface VerifiedOrderStatus {
  providerOrderId: string;
  providerPaymentId: string;
  status: "succeeded" | "failed" | "pending" | "timed_out";
  rawPayload: Record<string, unknown>;
}

export interface PaymentGateway {
  readonly providerName: PaymentProviderName;
  createOrder(input: PaymentOrderInput): Promise<PaymentOrderResult>;
  verifyWebhookSignature(rawBody: string, signature: string, timestamp?: string): boolean;
  fetchOrderStatus?(providerOrderId: string): Promise<VerifiedOrderStatus>;
}
