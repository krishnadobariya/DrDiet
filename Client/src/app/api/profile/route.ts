import { NextResponse, type NextRequest } from "next/server";
import { ProfileController } from "@/controllers/profile.controller";

export async function GET() {
  const result = await ProfileController.getMyProfile();
  return NextResponse.json(result.body, { status: result.status });
}

export async function PUT(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const result = await ProfileController.updateMyProfile(body);
  return NextResponse.json(result.body, { status: result.status });
}
