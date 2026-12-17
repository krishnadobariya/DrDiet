import { NextResponse, type NextRequest } from "next/server";
import { AuthController } from "@/controllers/auth.controller";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const result = await AuthController.verifyMobileOtp(body);
  return NextResponse.json(result.body, { status: result.status });
}
