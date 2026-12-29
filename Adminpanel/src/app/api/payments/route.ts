import { NextRequest, NextResponse } from "next/server";
import { handleGetPayments, handlePaymentsAction } from "@/controllers/payments.controller";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const outletId = request.nextUrl.searchParams.get("outletId");
    const data = await handleGetPayments(outletId);
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load payments";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const result = await handlePaymentsAction(body);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to process payment action";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
