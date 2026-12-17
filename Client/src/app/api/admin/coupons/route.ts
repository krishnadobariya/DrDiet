import { NextResponse, type NextRequest } from "next/server";
import { PricingController } from "@/controllers/pricing.controller";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const result = await PricingController.createCoupon(body);
  return NextResponse.json(result.body, { status: result.status });
}
