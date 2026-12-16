import { NextResponse } from "next/server";
import { AuthController } from "@/controllers/auth.controller";

export async function POST() {
  const result = await AuthController.logout();
  return NextResponse.json(result.body, { status: result.status });
}
