import { NextRequest, NextResponse } from "next/server";
import { handleGetDashboard } from "@/controllers/dashboard.controller";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const outletId = request.nextUrl.searchParams.get("outletId");
    const data = await handleGetDashboard(outletId);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load dashboard data";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
