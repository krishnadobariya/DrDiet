import React from "react";
import Link from "next/link";
import type { MealSummary } from "@/models/meal.model";

interface MealDetailViewProps {
  meal: MealSummary;
  compatibleSwaps: MealSummary[];
}

export function MealDetailView({ meal, compatibleSwaps }: MealDetailViewProps) {
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <Link href="/meals" className="text-sm font-medium text-[var(--accent-primary)] hover:underline">
        ← Back to Meal Menu
      </Link>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-[var(--bg-muted)] px-3 py-1 font-medium text-[var(--accent-primary)]">
            {meal.category.name}
          </span>
          <span className="rounded-full bg-[var(--bg-muted)] px-3 py-1 text-[var(--text-secondary)]">
            {meal.cuisine.name}
          </span>
          <span className="rounded-full bg-[var(--bg-muted)] px-3 py-1 text-[var(--text-secondary)]">
            {meal.diet.name}
          </span>
          <span className="rounded-full bg-[var(--bg-muted)] px-3 py-1 text-[var(--text-secondary)] capitalize">
            {meal.spiceLevel} spice
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-bold text-[var(--text-primary)]">{meal.name}</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)] sm:text-base">{meal.description}</p>

        {meal.nutrition ? (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl bg-[var(--bg-muted)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Calories</p>
              <p className="mt-1 text-base font-bold">{meal.nutrition.caloriesKcal} kcal</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-muted)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Protein</p>
              <p className="mt-1 text-base font-bold">{meal.nutrition.proteinG}g</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-muted)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Carbs</p>
              <p className="mt-1 text-base font-bold">{meal.nutrition.carbsG}g</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-muted)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Fat</p>
              <p className="mt-1 text-base font-bold">{meal.nutrition.fatG}g</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-muted)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Fiber</p>
              <p className="mt-1 text-base font-bold">{meal.nutrition.fiberG}g</p>
            </div>
          </div>
        ) : null}

        <div className="mt-6 rounded-xl border border-[var(--border-subtle)] p-4">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Allergen Information</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {meal.allergens.length > 0
              ? `Contains: ${meal.allergens.map((a) => a.name).join(", ")}`
              : "No listed allergens in this meal."}
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">Safe Swap Options</h2>
        {compatibleSwaps.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            No other compatible meals are available in this category right now.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {compatibleSwaps.map((swap) => (
              <Link
                key={swap.id}
                href={`/meals/${swap.id}`}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--accent-primary)]"
              >
                <p className="font-semibold text-[var(--text-primary)]">{swap.name}</p>
                {swap.nutrition ? (
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {swap.nutrition.caloriesKcal} kcal · {swap.nutrition.proteinG}g protein
                  </p>
                ) : null}
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
