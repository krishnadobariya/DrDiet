import { NextRequest, NextResponse } from "next/server";
import { handleGetReviews, handleModerateReview } from "@/controllers/support.controller";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const reviews = await handleGetReviews();
    return NextResponse.json({ reviews }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load reviews";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const result = await handleModerateReview(body);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to moderate review";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
