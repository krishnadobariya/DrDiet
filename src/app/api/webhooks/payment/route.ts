import { NextResponse, type NextRequest } from "next/server";
import { CheckoutController } from "@/controllers/checkout.controller";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-mock-signature") ?? "";
  const result = await CheckoutController.handlePaymentWebhook(rawBody, signature);
  return NextResponse.json(result.body, { status: result.status });
}
