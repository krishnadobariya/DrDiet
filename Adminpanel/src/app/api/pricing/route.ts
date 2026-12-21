import { NextRequest, NextResponse } from "next/server";
import {
  handleAddPricingBand,
  handleGetPricing,
  handleSaveOrPublishPricing,
} from "@/controllers/pricing.controller";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await handleGetPricing();
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load pricing";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const band = await handleAddPricingBand(body);
    return NextResponse.json({ ok: true, band });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to add pricing band";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const result = await handleSaveOrPublishPricing(body);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save pricing";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
