import { NextResponse } from "next/server";
import { ContentController } from "@/controllers/content.controller";

export async function GET() {
  const result = await ContentController.adminListTickets();
  return NextResponse.json(result.body, { status: result.status });
}
