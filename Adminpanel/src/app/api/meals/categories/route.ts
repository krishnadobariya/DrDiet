import { NextRequest, NextResponse } from "next/server";
import {
  handleCreateTaxonomyItem,
  handleGetCategories,
  handleUpdateIngredient,
} from "@/controllers/categories.controller";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await handleGetCategories();
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load categories";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const result = await handleCreateTaxonomyItem(body);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create item";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const result = await handleUpdateIngredient(body);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update ingredient";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
