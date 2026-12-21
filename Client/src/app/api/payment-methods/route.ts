import { NextResponse, type NextRequest } from "next/server";
import { ContentController } from "@/controllers/content.controller";

export async function GET() {
  const result = await ContentController.listMyPaymentMethods();
  return NextResponse.json(result.body, { status: result.status });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const result = await ContentController.addMyPaymentMethod(body);
  return NextResponse.json(result.body, { status: result.status });
}

export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const result = await ContentController.setDefaultMyPaymentMethod(body);
  return NextResponse.json(result.body, { status: result.status });
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  const result = await ContentController.removeMyPaymentMethod(id);
  return NextResponse.json(result.body, { status: result.status });
}
