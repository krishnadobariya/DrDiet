import { NextRequest, NextResponse } from "next/server";
import { handleGetOutlets, handleOutletsAction } from "@/controllers/settings.controller";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const outlets = await handleGetOutlets();
    return NextResponse.json({ outlets }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load outlets";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const result = await handleOutletsAction(body);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to process outlet action";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
