import { NextResponse, type NextRequest } from "next/server";
import { ContentController } from "@/controllers/content.controller";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const result = await ContentController.adminReplyTicket(id, body);
  return NextResponse.json(result.body, { status: result.status });
}
