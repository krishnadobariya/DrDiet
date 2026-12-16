import React from "react";
import Link from "next/link";
import type { RecommendationResult } from "@/services/recommendation.service";
import { BlockedState } from "@/components/StateBlocks";

interface MealCatalogueViewProps {
  result: RecommendationResult;
  isPersonalised: boolean;
  search?: string;
}

export function MealCatalogueView({ result, isPersonalised, search }: MealCatalogueViewProps) {
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xs">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--text-primary)]">Fresh Meal Menu</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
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
            className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-full bg-[var(--accent-primary)] px-5 py-2 text-sm font-bold text-white transition hover:bg-[var(--accent-primary-hover)]"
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
          {result.recommended.map(({ meal, matchReasons, nutritionImpactNote }) => (
            <article
              key={meal.id}
              className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs transition-all hover:-translate-y-1 hover:border-[var(--accent-primary)] hover:shadow-md"
            >
              <div className="bg-gradient-to-r from-[#eaf5ef] to-[#f4faf6] px-5 py-4 border-b border-[var(--border-subtle)]/70">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-bold text-[var(--accent-primary)] shadow-2xs">
                    {meal.category.name}
                  </span>
                  <span className="rounded-full bg-white/80 px-2.5 py-0.5 font-medium text-[var(--text-secondary)]">
                    {meal.diet.name} · {meal.cuisine.name}
                  </span>
                </div>
                <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
                  <Link href={`/meals/${meal.id}`} className="group-hover:text-[var(--accent-primary)]">
                    {meal.name}
                  </Link>
                </h2>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{meal.description}</p>

                  {meal.nutrition ? (
                    <div className="mt-4 grid grid-cols-4 gap-1.5 rounded-xl bg-[var(--bg-page)] p-2.5 text-center text-[11px]">
                      <div>
                        <p className="font-bold text-[var(--text-primary)]">{meal.nutrition.caloriesKcal}</p>
                        <p className="text-[var(--text-secondary)]">kcal</p>
                      </div>
                      <div>
                        <p className="font-bold text-[var(--text-primary)]">{meal.nutrition.proteinG}g</p>
                        <p className="text-[var(--text-secondary)]">protein</p>
                      </div>
                      <div>
                        <p className="font-bold text-[var(--text-primary)]">{meal.nutrition.carbsG}g</p>
                        <p className="text-[var(--text-secondary)]">carbs</p>
                      </div>
                      <div>
                        <p className="font-bold text-[var(--text-primary)]">{meal.nutrition.fatG}g</p>
                        <p className="text-[var(--text-secondary)]">fat</p>
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    {meal.allergens.length > 0 ? (
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                        Contains: {meal.allergens.map((a) => a.name).join(", ")}
                      </span>
                    ) : (
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800">
                        No listed allergens
                      </span>
                    )}
                  </div>

                  {matchReasons.length > 0 ? (
                    <p className="mt-2 text-xs font-medium text-[var(--accent-primary)]">
                      ✓ {matchReasons[0]}
                    </p>
                  ) : null}
                  {nutritionImpactNote ? (
                    <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                      {nutritionImpactNote}
                    </p>
                  ) : null}
                </div>

                <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                  <Link
                    href={`/meals/${meal.id}`}
                    className="inline-flex items-center text-sm font-bold text-[var(--accent-primary)] hover:underline"
                  >
                    View nutrition &amp; swaps →
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
