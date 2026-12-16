import { NextResponse, type NextRequest } from "next/server";
import { MealController } from "@/controllers/meal.controller";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const result = await MealController.getPublicMeal(id);
  return NextResponse.json(result.body, { status: result.status });
}
