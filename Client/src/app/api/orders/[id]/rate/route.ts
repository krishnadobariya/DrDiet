import { NextResponse, type NextRequest } from "next/server";
import { EngagementController } from "@/controllers/engagement.controller";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const result = await EngagementController.rateOrder(id, body);
  return NextResponse.json(result.body, { status: result.status });
}
