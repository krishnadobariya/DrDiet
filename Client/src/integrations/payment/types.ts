export interface PaymentOrderInput {
  checkoutId: string;
  amountPaise: number;
  currency: "INR";
  idempotencyKey: string;
}

export interface PaymentOrderResult {
  provider: "mock" | "razorpay";
  providerOrderId: string;
  status: "created" | "pending" | "succeeded" | "failed" | "timed_out";
}

export interface PaymentGateway {
  readonly providerName: "mock" | "razorpay";
  createOrder(input: PaymentOrderInput): Promise<PaymentOrderResult>;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
}
