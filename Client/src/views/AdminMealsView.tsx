"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useState } from "react";
import type { MealSummary } from "@/models/meal.model";
import { ErrorState } from "@/components/StateBlocks";

interface AdminMealsViewProps {
  initialMeals: MealSummary[];
  options: {
    categories: Array<{ id: string; slug: string; name: string }>;
    cuisines: Array<{ id: string; slug: string; name: string }>;
    diets: Array<{ id: string; slug: string; name: string }>;
    allergens: Array<{ id: string; code: string; name: string }>;
  };
}

export function AdminMealsView({ initialMeals, options }: AdminMealsViewProps) {
  const [meals, setMeals] = useState<MealSummary[]>(initialMeals);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState(options.categories[0]?.id ?? "");
  const [cuisineId, setCuisineId] = useState(options.cuisines[0]?.id ?? "");
  const [dietId, setDietId] = useState(options.diets[0]?.id ?? "");
  const [calories, setCalories] = useState("450");
  const [protein, setProtein] = useState("30");
  const [carbs, setCarbs] = useState("40");
  const [fat, setFat] = useState("15");
  const [allergenIds, setAllergenIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/admin/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          name,
          description,
          categoryId,
          cuisineId,
          dietaryPreferenceId: dietId,
          status: "active",
          nutrition: {
            caloriesKcal: Number(calories),
            proteinG: Number(protein),
            carbsG: Number(carbs),
            fatG: Number(fat),
            fiberG: 5,
          },
          allergenIds,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Could not add meal.");
        return;
      }

      const refreshed = await fetch("/api/admin/meals").then((r) => r.json());
      if (refreshed.ok) {
        setMeals(refreshed.data.meals);
      }
      setCode("");
      setName("");
      setDescription("");
      setAllergenIds([]);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleArchive(meal: MealSummary) {
    const nextStatus = meal.status === "archived" ? "active" : "archived";
    const res = await fetch(`/api/admin/meals/${meal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: nextStatus,
        reason: `Admin marked meal as ${nextStatus}`,
      }),
    });
    if (res.ok) {
      setMeals((prev) =>
        prev.map((m) => (m.id === meal.id ? { ...m, status: nextStatus } : m))
      );
    }
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-[var(--text-primary)]">Manage Meals</h1>
      {error ? <ErrorState message={error} /> : null}

      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
      >
        <h2 className="text-lg font-semibold">Add a New Meal</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            placeholder="Meal code (e.g. MEAL-OATS-01)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          <input
            placeholder="Meal name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm sm:col-span-2"
          />
          <input
            placeholder="Short description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm sm:col-span-3"
          />
          <LuxurySelect
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
          >
            {options.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </LuxurySelect>
          <LuxurySelect
            value={cuisineId}
            onChange={(e) => setCuisineId(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
          >
            {options.cuisines.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </LuxurySelect>
          <LuxurySelect
            value={dietId}
            onChange={(e) => setDietId(e.target.value)}
            className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
          >
            {options.diets.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </LuxurySelect>
          <input
            type="number"
            placeholder="Calories"
            value={calories}
            onChange={(e) => setCalories(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="Protein (g)"
            value={protein}
            onChange={(e) => setProtein(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="Carbs (g)"
            value={carbs}
            onChange={(e) => setCarbs(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="Fat (g)"
            value={fat}
            onChange={(e) => setFat(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          {options.allergens.map((al) => (
            <label key={al.id} className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={allergenIds.includes(al.id)}
                onChange={() =>
                  setAllergenIds((prev) =>
                    prev.includes(al.id) ? prev.filter((x) => x !== al.id) : [...prev, al.id]
                  )
                }
              />
              {al.name}
            </label>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
        >
          {saving ? "Saving..." : "Add meal"}
        </button>
      </form>

      <div className="space-y-3">
        {meals.map((meal) => (
          <div
            key={meal.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-sm"
          >
            <div>
              <p className="font-semibold text-[var(--text-primary)]">
                {meal.name} <span className="font-mono text-xs text-[var(--text-secondary)]">({meal.code})</span>
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Status: {meal.status} · {meal.category.name} · {meal.diet.name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleToggleArchive(meal)}
              className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)]"
            >
              {meal.status === "archived" ? "Publish" : "Archive"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
