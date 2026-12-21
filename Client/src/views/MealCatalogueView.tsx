import React from "react";
import Link from "next/link";
import Image from "next/image";
import type { RecommendationResult } from "@/services/recommendation.service";
import { BlockedState } from "@/components/StateBlocks";

interface MealCatalogueViewProps {
  result: RecommendationResult;
  isPersonalised: boolean;
  search?: string;
}

function getMealImage(name?: string | null): string {
  const lower = (name ?? "").toLowerCase();
  if (lower.includes("burrito") || lower.includes("mexican") || lower.includes("taco")) {
    return "/images/cuisine-mexican.png";
  }
  if (lower.includes("biryani") || lower.includes("tikka") || lower.includes("indian")) {
    return "/images/cuisine-indian.png";
  }
  if (lower.includes("paneer") || lower.includes("salad") || lower.includes("mediterranean")) {
    return "/images/dashboard-today-bowl.png";
  }
  if (lower.includes("thai") || lower.includes("tofu") || lower.includes("stir-fry")) {
    return "/images/cuisine-thai.png";
  }
  if (lower.includes("italian") || lower.includes("pasta")) return "/images/cuisine-italian.png";
  return "/images/dashboard-upcoming-meal.png";
}

export function MealCatalogueView({ result, isPersonalised, search }: MealCatalogueViewProps) {
  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[1120px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#ebe0c9] bg-white p-5">
          <div>
            <h1 className="text-[22px] font-medium text-[#1a1818]">Fresh Meal Menu</h1>
            <p className="mt-1 text-[13px] text-[#7b7b7b]">
              {isPersonalised
                ? "Sorted for your health goal. Meals with your declared allergies are hidden automatically."
                : "Browse our chef-crafted meals. Sign in to filter out your allergies automatically."}
            </p>
          </div>

          <form method="GET" action="/meals" className="flex gap-2">
            <input
              name="search"
              defaultValue={search ?? ""}
              placeholder="Search meals..."
              aria-label="Search meals"
              className="rounded-full border border-[#ebe0c9] bg-[#f8f4ec] px-4 py-2 text-[13px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            />
            <button
              type="submit"
              className="cursor-pointer rounded-full bg-[#414c3c] px-5 py-2 text-[13px] font-medium text-white transition hover:bg-[#353f31]"
            >
              Search
            </button>
          </form>
        </div>

        {result.noEligibleMeal ? (
          <BlockedState
            reason={result.blockedReason ?? "No meals match your filters."}
            nextStep={
              result.nextActions?.join(" ") ??
              "Try clearing your search filter or contact support for help."
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {result.recommended.map(({ meal, matchReasons }) => (
              <article
                key={meal.id}
                className="group flex flex-col justify-between overflow-hidden rounded-[16px] border border-[#ebe0c9] bg-white p-4 transition hover:border-[#414c3c]/50"
              >
                <div className="space-y-3">
                  <Link
                    href={`/meals/${meal.slug}`}
                    className="relative block h-[170px] w-full overflow-hidden rounded-[10px] bg-[#f8f4ec]"
                  >
                    <Image
                      src={getMealImage(meal.name)}
                      alt={meal.name}
                      fill
                      unoptimized
                      className="object-cover transition duration-300 group-hover:scale-[1.02]"
                    />
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-[#e2e573] px-2.5 py-0.5 text-[11px] font-medium text-[#1a1818]">
                      {meal.category.name}
                    </span>
                  </Link>

                  <div className="space-y-1">
                    <p className="text-[11px] font-medium text-[#7b7b7b]">
                      {meal.diet.name} · {meal.cuisine.name}
                    </p>
                    <h2 className="text-[18px] leading-[24px] font-medium text-[#1a1818]">
                      <Link href={`/meals/${meal.slug}`} className="hover:underline">
                        {meal.name}
                      </Link>
                    </h2>
                    <p className="line-clamp-2 text-[12px] leading-[18px] text-[#7b7b7b]">
                      {meal.description}
                    </p>
                  </div>

                  {meal.nutrition ? (
                    <div className="grid grid-cols-4 gap-1.5 rounded-[10px] bg-[#f2f5f1] p-2.5 text-center text-[11px]">
                      <div>
                        <p className="font-semibold text-[#1a1818]">{meal.nutrition.caloriesKcal}</p>
                        <p className="text-[#7b7b7b]">kcal</p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#1a1818]">{meal.nutrition.proteinG} g</p>
                        <p className="text-[#7b7b7b]">protein</p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#1a1818]">{meal.nutrition.carbsG} g</p>
                        <p className="text-[#7b7b7b]">carbs</p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#1a1818]">{meal.nutrition.fatG} g</p>
                        <p className="text-[#7b7b7b]">fat</p>
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    {meal.allergens.length > 0 ? (
                      <span className="rounded bg-[#fef2f2] px-2 py-0.5 font-medium text-[#b91c1c]">
                        Contains: {meal.allergens.map((a) => a.name).join(", ")}
                      </span>
                    ) : (
                      <span className="rounded bg-[#f2f5f1] px-2 py-0.5 font-medium text-[#414c3c]">
                        No listed allergens
                      </span>
                    )}
                    {matchReasons.length > 0 ? (
                      <span className="text-[#414c3c]">✓ {matchReasons[0]}</span>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 border-t border-[#ebe0c9] pt-3">
                  <Link
                    href={`/meals/${meal.slug}`}
                    className="inline-flex items-center gap-1 text-[13px] font-medium text-[#414c3c] hover:underline"
                  >
                    <span>View nutrition &amp; swaps</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
