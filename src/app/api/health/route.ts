import { NextResponse, type NextRequest } from "next/server";
import { SystemStatusController } from "@/controllers/systemStatus.controller";

export async function GET(request: NextRequest) {
  const includeAdapters = request.nextUrl.searchParams.get("includeAdapters") ?? undefined;
  const result = SystemStatusController.getHealth({ includeAdapters });
  return NextResponse.json(result.body, { status: result.status });
}
