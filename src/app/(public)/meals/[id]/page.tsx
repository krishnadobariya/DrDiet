import React from "react";
import { notFound } from "next/navigation";
import { MealController } from "@/controllers/meal.controller";
import { MealDetailView } from "@/views/MealDetailView";
import type { MealSummary } from "@/models/meal.model";

export const dynamic = "force-dynamic";

export default async function MealDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const res = await MealController.getPublicMeal(id);

  if (res.status === 404 || !("data" in res.body)) {
    notFound();
  }

  const data = res.body.data as { meal: MealSummary; compatibleSwaps: MealSummary[] };
  return <MealDetailView meal={data.meal} compatibleSwaps={data.compatibleSwaps} />;
}
