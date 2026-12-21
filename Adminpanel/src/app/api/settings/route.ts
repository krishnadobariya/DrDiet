import { NextRequest, NextResponse } from "next/server";
import { handleGetSettings, handleSettingsAction } from "@/controllers/settings.controller";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await handleGetSettings();
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const result = await handleSettingsAction(body);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save settings";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
