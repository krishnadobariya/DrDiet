import { NextResponse, type NextRequest } from "next/server";
import { MealController } from "@/controllers/meal.controller";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const result = await MealController.updateAdminMealStatus(id, body);
  return NextResponse.json(result.body, { status: result.status });
}
