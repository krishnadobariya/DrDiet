import { NextRequest, NextResponse } from "next/server";
import { handleListCancellations } from "@/controllers/cancellations.controller";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const outletId = request.nextUrl.searchParams.get("outletId");
    const requests = await handleListCancellations(outletId);
    return NextResponse.json({ requests }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load cancellations";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
