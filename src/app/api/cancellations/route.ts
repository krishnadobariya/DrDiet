import { NextResponse, type NextRequest } from "next/server";
import { WalletController } from "@/controllers/wallet.controller";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const result = await WalletController.requestCancellation(body);
  return NextResponse.json(result.body, { status: result.status });
}
