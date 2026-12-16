export interface PosOrderPayload {
  mealOrderId: string;
  outletId: string;
  serviceDate: string;
  mealSlot: string;
}

export interface PosProvider {
  readonly providerName: "mock_petpooja" | "petpooja" | "disabled";
  sendOrder(payload: PosOrderPayload): Promise<{ accepted: boolean; externalRef?: string }>;
}
