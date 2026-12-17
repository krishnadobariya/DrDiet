import { NextResponse, type NextRequest } from "next/server";
import { PricingController } from "@/controllers/pricing.controller";

export async function GET() {
  const result = await PricingController.listAdminPricing();
  return NextResponse.json(result.body, { status: result.status });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const result = await PricingController.createPricingBand(body);
  return NextResponse.json(result.body, { status: result.status });
}
