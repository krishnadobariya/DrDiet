import { NextRequest, NextResponse } from "next/server";
import { handleGetDailyOrders } from "@/controllers/orders.controller";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const date = request.nextUrl.searchParams.get("date");
    const outletId = request.nextUrl.searchParams.get("outletId");
    const data = await handleGetDailyOrders(date, outletId);
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load daily orders";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
