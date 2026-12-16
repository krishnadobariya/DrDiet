import { NextResponse } from "next/server";
import { WalletController } from "@/controllers/wallet.controller";

export async function GET() {
  const result = await WalletController.getMyWallet();
  return NextResponse.json(result.body, { status: result.status });
}
