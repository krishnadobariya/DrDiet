import { NextResponse, type NextRequest } from "next/server";
import { ProfileController } from "@/controllers/profile.controller";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const result = await ProfileController.addAddress(body);
  return NextResponse.json(result.body, { status: result.status });
}
