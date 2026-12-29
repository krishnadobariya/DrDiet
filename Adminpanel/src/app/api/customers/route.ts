import { NextRequest, NextResponse } from "next/server";
import {
  handleCreateManualCustomer,
  handleCustomerStatusUpdate,
  handleListCustomers,
} from "@/controllers/customers.controller";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const outletId = request.nextUrl.searchParams.get("outletId");
    const customers = await handleListCustomers(outletId);
    return NextResponse.json({ customers }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load customers";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const customer = await handleCreateManualCustomer(body);
    return NextResponse.json({ ok: true, customer }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create customer";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const result = await handleCustomerStatusUpdate(body);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update customer";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
