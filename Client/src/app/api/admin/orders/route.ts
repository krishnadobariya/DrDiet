import { NextResponse, type NextRequest } from "next/server";
import { FulfilmentController } from "@/controllers/fulfilment.controller";

export async function GET(request: NextRequest) {
  const status = request.nextUrl.searchParams.get("status") ?? undefined;
  const result = await FulfilmentController.adminListOrders(status);
  return NextResponse.json(result.body, { status: result.status });
}
