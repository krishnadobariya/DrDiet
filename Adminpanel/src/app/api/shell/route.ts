import { NextResponse } from "next/server";
import { handleGetShellMeta } from "@/controllers/dashboard.controller";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await handleGetShellMeta();
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load shell metadata";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
