import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toErrorResponse } from "@/lib/errors";

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase
      .from("outlets")
      .select("city")
      .eq("is_active", true);

    if (error) {
      throw new Error(error.message);
    }

    const citySet = new Set<string>();
    for (const row of data ?? []) {
      const c = (row.city as string | null)?.trim();
      if (c) citySet.add(c);
    }

    const cities = Array.from(citySet)
      .filter((c) => !q || c.toLowerCase().includes(q))
      .sort((a, b) => a.localeCompare(b));

    return NextResponse.json({ ok: true, data: { cities } });
  } catch (error) {
    const err = toErrorResponse(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
