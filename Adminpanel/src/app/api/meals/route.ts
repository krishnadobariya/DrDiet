import { NextRequest, NextResponse } from "next/server";
import { handleCreateMeal, handleGetCatalogue } from "@/controllers/meals.controller";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const outletId = request.nextUrl.searchParams.get("outletId");
    const data = await handleGetCatalogue(outletId);
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load catalogue";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const result = await handleCreateMeal(body);
    return NextResponse.json({ ok: true, meal: result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create meal";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
