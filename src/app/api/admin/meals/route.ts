import { NextResponse, type NextRequest } from "next/server";
import { MealController } from "@/controllers/meal.controller";

export async function GET() {
  const result = await MealController.listAdminMeals();
  return NextResponse.json(result.body, { status: result.status });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const result = await MealController.createAdminMeal(body);
  return NextResponse.json(result.body, { status: result.status });
}
