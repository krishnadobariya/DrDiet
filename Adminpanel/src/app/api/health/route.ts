import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "dr-diet-adminpanel",
    timestamp: new Date().toISOString(),
  });
}
