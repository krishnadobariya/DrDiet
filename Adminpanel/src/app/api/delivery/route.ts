import { NextRequest, NextResponse } from "next/server";
import { handleDeliveryAction, handleGetDelivery } from "@/controllers/delivery.controller";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const date = request.nextUrl.searchParams.get("date");
    const outletId = request.nextUrl.searchParams.get("outletId");
    const data = await handleGetDelivery(date, outletId);
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load delivery groups";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const result = await handleDeliveryAction(body);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to process delivery action";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
