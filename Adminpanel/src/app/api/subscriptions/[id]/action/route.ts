import { NextRequest, NextResponse } from "next/server";
import { handleSubscriptionAction } from "@/controllers/subscriptions.controller";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as unknown;
    const result = await handleSubscriptionAction(id, body);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update subscription";
    const status =
      message.includes("required") ||
      message.includes("Invalid") ||
      message.includes("Only ") ||
      message.includes("End date") ||
      message.includes("already pending")
        ? 400
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
