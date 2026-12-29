import { NextResponse, type NextRequest } from "next/server";
import { CheckoutController } from "@/controllers/checkout.controller";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const mockSignature = request.headers.get("x-mock-signature") ?? "";
  const cashfreeSignature = request.headers.get("x-webhook-signature") ?? "";
  const cashfreeTimestamp = request.headers.get("x-webhook-timestamp") ?? "";

  const result = await CheckoutController.handlePaymentWebhook({
    rawBody,
    mockSignature,
    cashfreeSignature,
    cashfreeTimestamp,
  });
  return NextResponse.json(result.body, { status: result.status });
}
