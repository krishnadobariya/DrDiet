import { NextResponse } from "next/server";
import { SubscriptionController } from "@/controllers/subscription.controller";

export async function GET() {
  const result = await SubscriptionController.getDashboard();
  return NextResponse.json(result.body, { status: result.status });
}
