export interface DeliveryBookingInput {
  deliveryGroupId: string;
  idempotencyKey: string;
  pickupPinCode: string;
  dropPinCode: string;
}

export interface DeliveryBookingResult {
  provider: "mock_pidge" | "pidge" | "manual" | "uengage";
  providerBookingId: string;
  status: "pending" | "confirmed" | "failed";
}

export interface DeliveryProvider {
  readonly providerName: "mock_pidge" | "pidge" | "uengage";
  createBooking(input: DeliveryBookingInput): Promise<DeliveryBookingResult>;
  reconcileBooking(idempotencyKey: string): Promise<DeliveryBookingResult | null>;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
}
