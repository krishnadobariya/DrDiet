import { NextResponse, type NextRequest } from "next/server";
import { CheckoutController } from "@/controllers/checkout.controller";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ attemptId: string }> }
) {
  const { attemptId } = await context.params;
  const result = await CheckoutController.getStatus(attemptId);
  return NextResponse.json(result.body, { status: result.status });
}
