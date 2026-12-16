import { NextResponse, type NextRequest } from "next/server";
import { WalletController } from "@/controllers/wallet.controller";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const result = await WalletController.reviewCancellation(id, body);
  return NextResponse.json(result.body, { status: result.status });
}
