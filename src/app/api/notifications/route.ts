import { NextResponse, type NextRequest } from "next/server";
import { EngagementController } from "@/controllers/engagement.controller";

export async function GET() {
  const result = await EngagementController.listNotifications();
  return NextResponse.json(result.body, { status: result.status });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const result = await EngagementController.markNotificationsRead(body);
  return NextResponse.json(result.body, { status: result.status });
}
