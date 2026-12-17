import { NextResponse, type NextRequest } from "next/server";
import { ContentController } from "@/controllers/content.controller";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const body = await request.json().catch(() => ({}));
  const result = await ContentController.adminUpdateCms(slug, body);
  return NextResponse.json(result.body, { status: result.status });
}
