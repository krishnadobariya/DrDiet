import { NextResponse, type NextRequest } from "next/server";
import { EngagementController } from "@/controllers/engagement.controller";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const result = await EngagementController.adminRewardReferral(id);
  return NextResponse.json(result.body, { status: result.status });
}
