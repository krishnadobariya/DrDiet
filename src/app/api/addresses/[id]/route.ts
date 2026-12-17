import { NextResponse, type NextRequest } from "next/server";
import { ProfileController } from "@/controllers/profile.controller";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const result = await ProfileController.updateAddress(id, body);
  return NextResponse.json(result.body, { status: result.status });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const result = await ProfileController.removeAddress(id);
  return NextResponse.json(result.body, { status: result.status });
}
