import { NextResponse, type NextRequest } from "next/server";
import { ContentController } from "@/controllers/content.controller";

export async function GET() {
  const result = await ContentController.listMyTickets();
  return NextResponse.json(result.body, { status: result.status });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const result = await ContentController.createTicket(body);
  return NextResponse.json(result.body, { status: result.status });
}
