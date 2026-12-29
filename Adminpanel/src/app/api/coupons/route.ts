import { NextRequest, NextResponse } from "next/server";
import {
  handleCreateCoupon,
  handleListCoupons,
  handleUpdateCoupon,
} from "@/controllers/coupons.controller";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const outletId = request.nextUrl.searchParams.get("outletId");
    const coupons = await handleListCoupons(outletId);
    return NextResponse.json({ coupons }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load coupons";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const coupon = await handleCreateCoupon(body);
    return NextResponse.json({ ok: true, coupon });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create coupon";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const coupon = await handleUpdateCoupon(body);
    return NextResponse.json({ ok: true, coupon });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update coupon";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
