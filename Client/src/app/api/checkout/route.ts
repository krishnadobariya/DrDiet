import { NextResponse, type NextRequest } from "next/server";
import { CheckoutController } from "@/controllers/checkout.controller";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const result = await CheckoutController.createCheckout(body);
  return NextResponse.json(result.body, { status: result.status });
}
