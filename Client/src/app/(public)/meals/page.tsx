import React from "react";
import { getCurrentUser } from "@/lib/auth/session";
import { MealController } from "@/controllers/meal.controller";
import { MealCatalogueView } from "@/views/MealCatalogueView";
import { ErrorState } from "@/components/StateBlocks";
import type { RecommendationResult } from "@/services/recommendation.service";

export const dynamic = "force-dynamic";

export default async function MealsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; category?: string; diet?: string }>;
}) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const res = await MealController.listPublicMeals({
    search: sp.search,
    category: sp.category,
    diet: sp.diet,
  });

  if (res.status !== 200 || !("data" in res.body)) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-8">
        <ErrorState message="Could not load the meal menu right now." />
      </main>
    );
  }

  return (
    <MealCatalogueView
      result={res.body.data as RecommendationResult}
      isPersonalised={Boolean(user)}
      search={sp.search}
    />
  );
}
