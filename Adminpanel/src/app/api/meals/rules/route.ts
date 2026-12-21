import { NextRequest, NextResponse } from "next/server";
import {
  handleGetRecommendationRules,
  handleSaveRecommendationRules,
} from "@/controllers/rules.controller";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await handleGetRecommendationRules();
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load rules";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const result = await handleSaveRecommendationRules(body);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save rules";
    const status = message.includes("Invalid") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
