import { NextRequest, NextResponse } from "next/server";
import { handleGetSupport, handleSupportAction } from "@/controllers/support.controller";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await handleGetSupport();
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load support tickets";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const result = await handleSupportAction(body);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to process support action";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
