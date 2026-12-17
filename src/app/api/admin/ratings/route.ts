import { NextResponse } from "next/server";
import { EngagementController } from "@/controllers/engagement.controller";

export async function GET() {
  const result = await EngagementController.adminListRatings();
  return NextResponse.json(result.body, { status: result.status });
}
