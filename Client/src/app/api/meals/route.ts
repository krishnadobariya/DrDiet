import { NextResponse, type NextRequest } from "next/server";
import { MealController } from "@/controllers/meal.controller";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const result = await MealController.listPublicMeals({
    search: sp.get("search") ?? undefined,
    category: sp.get("category") ?? undefined,
    diet: sp.get("diet") ?? undefined,
  });
  return NextResponse.json(result.body, { status: result.status });
}
