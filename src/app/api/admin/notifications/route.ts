import { NextResponse, type NextRequest } from "next/server";
import { EngagementController } from "@/controllers/engagement.controller";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const result = await EngagementController.adminSendNotification(body);
  return NextResponse.json(result.body, { status: result.status });
}
