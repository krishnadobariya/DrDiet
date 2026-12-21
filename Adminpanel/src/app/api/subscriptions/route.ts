import { NextRequest, NextResponse } from "next/server";
import { handleListSubscriptions } from "@/controllers/subscriptions.controller";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const outletId = request.nextUrl.searchParams.get("outletId");
    const subscriptions = await handleListSubscriptions(outletId);
    return NextResponse.json(
      { subscriptions },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load subscriptions";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
