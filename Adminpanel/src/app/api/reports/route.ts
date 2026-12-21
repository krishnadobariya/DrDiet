import { NextRequest, NextResponse } from "next/server";
import { handleGetReports } from "@/controllers/reports.controller";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const data = await handleGetReports({
      period: sp.get("period"),
      fromDate: sp.get("from"),
      toDate: sp.get("to"),
      outletId: sp.get("outletId"),
    });
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load reports";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
