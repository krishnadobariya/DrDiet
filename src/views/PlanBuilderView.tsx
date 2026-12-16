"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { MealSummary } from "@/models/meal.model";
import type { PriceQuoteResult } from "@/services/pricing.service";
import { formatPaiseInr } from "@/lib/money";
import { BlockedState, ErrorState } from "@/components/StateBlocks";

interface PlanBuilderViewProps {
  goals: Array<{ id: string; slug: string; name: string }>;
  diets: Array<{ id: string; slug: string; name: string }>;
  allergens: Array<{ id: string; code: string; name: string }>;
  cuisines: Array<{ id: string; slug: string; name: string }>;
  ingredients: Array<{ id: string; name: string }>;
  meals: MealSummary[];
  defaultStartDate: string;
}

const GOAL_IMAGE_BY_SLUG: Record<string, string> = {
  weight_loss: "/images/goal-lose-weight.png",
  muscle_building: "/images/goal-gain-muscles.png",
  general_fitness: "/images/goal-maintain-weight.png",
  weight_gain: "/images/goal-eat-healthy.png",
};

const DIET_STYLES = [
  {
    id: "balanced" as const,
    name: "Balanced",
    desc: "A perfect balance of protein, carbs, and healthy fats to fuel your body and keep you going strong.",
    calories: "400-500 Calories",
    protein: "20-25%",
    carbs: "40-50%",
    fat: "25-30%",
  },
  {
    id: "low_carb" as const,
    name: "Low Carb",
    desc: "Reduced carbohydrates with higher healthy fats and clean protein for steady energy.",
    calories: "350-450 Calories",
    protein: "30-35%",
    carbs: "15-20%",
    fat: "45-50%",
  },
  {
    id: "high_protein" as const,
    name: "High Protein",
    desc: "Extra lean protein in every bowl to support muscle recovery and strength goals.",
    calories: "450-580 Calories",
    protein: "35-45%",
    carbs: "35-40%",
    fat: "20-25%",
  },
];

const PROTEIN_OPTIONS = [
  { name: "Paneer", icon: "🧀", bg: "bg-amber-50" },
  { name: "Eggs", icon: "🍳", bg: "bg-yellow-50" },
  { name: "Chicken", icon: "🍗", bg: "bg-orange-50" },
  { name: "Fish", icon: "🐟", bg: "bg-sky-50" },
  { name: "Tofu", icon: "🧈", bg: "bg-stone-100" },
];

const CUISINE_DESCRIPTIONS: Record<string, { desc: string; icon: string }> = {
  indian: { desc: "Dal Chilla, Poha, Paneer Tikka, Makhani, Palak", icon: "🍛" },
  north_indian: { desc: "Dal Chilla, Poha, Paneer Tikka, Makhani, Palak", icon: "🍛" },
  mexican: { desc: "Burrito Bowls, Burrito Wraps, Guacamole", icon: "🌮" },
  asian: { desc: "Thai Green Curry, Stir-Fry Bowls", icon: "🍜" },
  thai: { desc: "Thai Green Curry", icon: "🍜" },
  italian: { desc: "Arrabbiata Pasta, Alfredo Pasta, Pesto Pasta", icon: "🍝" },
  continental: { desc: "Grilled Sandwiches, Omelettes, Burgers", icon: "🥪" },
  mediterranean: { desc: "Hummus Salad, Falafel, Tzatziki", icon: "🥗" },
};

const MEAL_SLOT_OPTIONS = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "snack", label: "Evening Snacks" },
  { id: "dinner", label: "Dinner" },
];

const WEEKDAY_LABELS = [
  { id: 1, label: "Mon" },
  { id: 2, label: "Tue" },
  { id: 3, label: "Wed" },
  { id: 4, label: "Thu" },
  { id: 5, label: "Fri" },
  { id: 6, label: "Sat" },
  { id: 7, label: "Sun" },
];

export function PlanBuilderView({
  goals,
  diets,
  allergens,
  cuisines,
  ingredients,
  meals,
  defaultStartDate,
}: PlanBuilderViewProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [goalId, setGoalId] = useState(goals[0]?.id ?? "");
  const [selectedGoalLabel, setSelectedGoalLabel] = useState("Gain Muscles");

  // Customize Your Plan (Screen 2)
  const [dietStyle, setDietStyle] = useState<"balanced" | "low_carb" | "high_protein">("balanced");
  const [dietaryPreferenceId, setDietaryPreferenceId] = useState(diets[0]?.id ?? "");
  const [selectedAllergenIds, setSelectedAllergenIds] = useState<string[]>([]);
  const [selectedProteins, setSelectedProteins] = useState<string[]>(["Paneer", "Eggs"]);
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>(
    cuisines.slice(0, 2).map((c) => c.slug)
  );
  const [dislikedIngredients, setDislikedIngredients] = useState<string[]>([]);
  const [showDislikesPicker, setShowDislikesPicker] = useState(false);
  const [mealSlots, setMealSlots] = useState<string[]>(["breakfast", "lunch"]);
  const [serveQuantity, setServeQuantity] = useState<1 | 2 | 3>(1);
  const [spiceLevel, setSpiceLevel] = useState<"mild" | "medium" | "spicy">("medium");
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Delivery & Price Quote (Screen 3)
  const [deliveryDaysCount, setDeliveryDaysCount] = useState(15);
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [deliveryPreference, setDeliveryPreference] = useState<"separate" | "consolidated">("separate");
  const [pinCode, setPinCode] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [quote, setQuote] = useState<PriceQuoteResult | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeDietInfo = DIET_STYLES.find((d) => d.id === dietStyle) ?? DIET_STYLES[0]!;

  function handleSelectGoalCard(slug: string, title: string) {
    const matched = goals.find((g) => g.slug === slug) ?? goals[0];
    if (matched) setGoalId(matched.id);
    setSelectedGoalLabel(title);
    setStep(2);
  }

  function handleBuildOwnPlan() {
    setSelectedGoalLabel("Build Your Own Plan");
    setStep(2);
  }

  function toggleItem(list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>, value: string) {
    setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  }

  function toggleWeekday(day: number) {
    setWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  }

  async function handleSaveCustomizeAndContinue() {
    setSavingPrefs(true);
    setError(null);
    try {
      await fetch("/api/plans/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: goalId || null,
          dietStyle,
          dietaryPreferenceId: dietaryPreferenceId || null,
          allergenIds: selectedAllergenIds,
          proteins: selectedProteins,
          cuisines: selectedCuisines,
          dislikedIngredients,
          mealSlots: mealSlots.length > 0 ? mealSlots : ["lunch"],
          serveQuantity,
          spiceLevel,
        }),
      });
      setStep(3);
    } catch {
      setError("Could not save preferences. Please try again.");
    } finally {
      setSavingPrefs(false);
    }
  }

  async function fetchServerQuote() {
    setLoadingQuote(true);
    setError(null);
    setQuote(null);

    try {
      const res = await fetch("/api/plans/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate,
          deliveryDaysCount,
          mealsPerDay: Math.max(1, mealSlots.length) * serveQuantity,
          weekdays,
          pinCode,
          couponCode: couponCode.trim() || undefined,
          deliveryPreference,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Could not calculate price.");
        return;
      }
      setQuote(json.data);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoadingQuote(false);
    }
  }

  return (
    <main className="min-h-[calc(100vh-108px)] bg-[#f8f4ec] px-4 py-8 sm:px-6 sm:py-10">
      {/* SCREEN 1: What's Your Goal? */}
      {step === 1 ? (
        <div className="mx-auto max-w-[1088px] space-y-6">
          <h1 className="text-[28px] leading-[36px] font-medium text-[#414c3c]">
            What&apos;s Your Goal?
          </h1>

          {goals.length === 0 ? (
            <ErrorState message="No health goals found in the database yet." />
          ) : (
            <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2 lg:grid-cols-4">
              {goals.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSelectGoalCard(g.slug, g.name)}
                  className="group flex cursor-pointer flex-col gap-[12px] rounded-[12px] border border-[#ebe0c9] bg-white p-[12px] text-left transition hover:border-[#414c3c] hover:shadow-md"
                >
                  <div className="relative aspect-square w-full overflow-hidden rounded-[8px] bg-[#f8f4ec]">
                    <Image
                      src={GOAL_IMAGE_BY_SLUG[g.slug] ?? "/images/goal-eat-healthy.png"}
                      alt={g.name}
                      fill
                      unoptimized
                      className="object-cover transition duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex w-full items-center justify-between text-[#414c3c]">
                    <span className="text-[16px] leading-[24px] font-medium">{g.name}</span>
                    <span className="text-[18px] transition-transform group-hover:translate-x-1">→</span>
                  </div>
                </button>
              ))}
            </div>
          )}

          <div className="text-center text-sm font-medium text-[#7b7b7b]">or</div>

          <button
            type="button"
            onClick={handleBuildOwnPlan}
            className="group relative flex w-full cursor-pointer flex-col items-start justify-between overflow-hidden rounded-[16px] bg-gradient-to-r from-[#3a4535] to-[#4c5945] p-6 text-left text-white shadow-sm transition hover:brightness-105 sm:min-h-[190px] sm:flex-row sm:items-center sm:p-8"
          >
            <div className="z-10 max-w-lg space-y-2">
              <h2 className="text-[26px] leading-[32px] font-semibold sm:text-[32px] sm:leading-[38px]">
                Build Your Own Plan
              </h2>
              <p className="text-sm text-[#e8e4d8]">
                Heavy lunch? Light dinner? Low-carb breakfast?
              </p>
              <p className="text-sm font-medium text-[#e2e573]">Your day decides your plan.</p>
              <div className="flex flex-wrap gap-5 pt-2 text-xs text-[#f8f4ec]">
                <span>◎ Custom meal size, types &amp; calories</span>
                <span>👥 Solo or shared plans</span>
              </div>
            </div>

            <div className="relative mt-4 h-[140px] w-full shrink-0 sm:mt-0 sm:h-[170px] sm:w-[320px]">
              <Image
                src="/images/byop-bowl.png"
                alt="Build your own healthy bowl"
                fill
                unoptimized
                className="object-contain object-right"
              />
            </div>

            <span className="absolute top-6 right-6 text-xl text-white transition-transform group-hover:translate-x-1">
              →
            </span>
          </button>
        </div>
      ) : null}

      {/* SCREEN 2: Customize Your Plan (Exact Figma Layout) */}
      {step === 2 ? (
        <div className="mx-auto max-w-[720px] space-y-4 pb-24">
          {/* Top 3-segment Progress Bar */}
          <div className="grid grid-cols-3 gap-2">
            <div className="h-[3px] rounded-full bg-[#414c3c]" />
            <div className="h-[3px] rounded-full bg-[#e6dfd1]" />
            <div className="h-[3px] rounded-full bg-[#e6dfd1]" />
          </div>

          <h1 className="text-[22px] font-medium text-[#414c3c]">Customize Your Plan</h1>

          {/* Selected Goal Pill Bar */}
          <div className="flex items-center justify-between rounded-[12px] border border-[#ebe0c9] bg-white px-4 py-3 text-sm">
            <span className="font-medium text-[#414c3c]">{selectedGoalLabel}</span>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-xs font-medium text-[#414c3c] underline"
            >
              Change
            </button>
          </div>

          {error ? <ErrorState message={error} /> : null}

          {/* Card 1: Select Your Diet */}
          <section className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white p-5">
            <h2 className="text-[15px] font-medium text-[#414c3c]">Select Your Diet</h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {DIET_STYLES.map((d) => {
                const selected = dietStyle === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDietStyle(d.id)}
                    className={`flex items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-sm transition ${
                      selected
                        ? "border-[#414c3c] bg-[#eef1e8] font-medium text-[#414c3c]"
                        : "border-[#ebe0c9] bg-white text-[#5a6554]"
                    }`}
                  >
                    <span>{d.name}</span>
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full border text-[10px] ${
                        selected ? "border-[#414c3c] bg-[#414c3c] text-white" : "border-[#ccc5b5]"
                      }`}
                    >
                      {selected ? "✓" : ""}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 rounded-[10px] bg-[#f8f4ec] p-4 text-xs text-[#5a6554]">
              <p>{activeDietInfo.desc}</p>
              <p className="font-semibold text-[#414c3c]">{activeDietInfo.calories}</p>
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#e6dfd1]">
                <div className="w-[25%] bg-[#414c3c]" />
                <div className="w-[48%] bg-[#e2e573]" />
                <div className="w-[27%] bg-[#e67e22]" />
              </div>
              <div className="grid grid-cols-3 text-[11px]">
                <div>
                  <strong className="text-[#414c3c]">{activeDietInfo.protein}</strong>
                  <br />
                  Protein
                </div>
                <div>
                  <strong className="text-[#414c3c]">{activeDietInfo.carbs}</strong>
                  <br />
                  Carb
                </div>
                <div className="text-right">
                  <strong className="text-[#414c3c]">{activeDietInfo.fat}</strong>
                  <br />
                  Fat
                </div>
              </div>
              <div className="pt-1 text-center">
                <Link href="/meals" className="font-semibold text-[#414c3c] hover:underline">
                  View Menu →
                </Link>
              </div>
            </div>
          </section>

          {/* Card 2: Food Preference */}
          <section className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white p-5">
            <h2 className="text-[15px] font-medium text-[#414c3c]">Food Preference</h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {diets.map((d) => {
                const selected = dietaryPreferenceId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDietaryPreferenceId(d.id)}
                    className={`flex items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-sm ${
                      selected
                        ? "border-[#414c3c] bg-[#eef1e8] font-medium text-[#414c3c]"
                        : "border-[#ebe0c9] bg-white text-[#5a6554]"
                    }`}
                  >
                    <span>{d.name}</span>
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full border text-[10px] ${
                        selected ? "border-[#414c3c] bg-[#414c3c] text-white" : "border-[#ccc5b5]"
                      }`}
                    >
                      {selected ? "✓" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 3: Any Allergies? */}
          <section className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white p-5">
            <h2 className="text-[15px] font-medium text-[#414c3c]">Any Allergies?</h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {allergens.map((a) => {
                const selected = selectedAllergenIds.includes(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggleItem(selectedAllergenIds, setSelectedAllergenIds, a.id)}
                    className={`flex items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-sm ${
                      selected
                        ? "border-[#414c3c] bg-[#eef1e8] font-medium text-[#414c3c]"
                        : "border-[#ebe0c9] bg-white text-[#5a6554]"
                    }`}
                  >
                    <span>{a.name}</span>
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full border text-[10px] ${
                        selected ? "border-[#414c3c] bg-[#414c3c] text-white" : "border-[#ccc5b5]"
                      }`}
                    >
                      {selected ? "✓" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 4: Select Protein */}
          <section className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white p-5">
            <h2 className="text-[15px] font-medium text-[#414c3c]">Select Protein</h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {PROTEIN_OPTIONS.map((p) => {
                const selected = selectedProteins.includes(p.name);
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => toggleItem(selectedProteins, setSelectedProteins, p.name)}
                    className={`flex items-center justify-between rounded-[10px] border px-3 py-2 text-sm ${
                      selected
                        ? "border-[#414c3c] bg-[#eef1e8] font-medium text-[#414c3c]"
                        : "border-[#ebe0c9] bg-white text-[#5a6554]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#ebe0c9] text-base ${p.bg}`}
                      >
                        {p.icon}
                      </span>
                      <span>{p.name}</span>
                    </span>
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full border text-[10px] ${
                        selected ? "border-[#414c3c] bg-[#414c3c] text-white" : "border-[#ccc5b5]"
                      }`}
                    >
                      {selected ? "✓" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 5: Select Cuisine */}
          <section className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white p-5">
            <h2 className="text-[15px] font-medium text-[#414c3c]">Select Cuisine</h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {cuisines.map((c) => {
                const selected = selectedCuisines.includes(c.slug);
                const meta = CUISINE_DESCRIPTIONS[c.slug] ?? {
                  desc: "Chef-crafted balanced bowls",
                  icon: "🍽️",
                };
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleItem(selectedCuisines, setSelectedCuisines, c.slug)}
                    className={`flex items-start justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-left text-sm ${
                      selected
                        ? "border-[#414c3c] bg-[#eef1e8] font-medium text-[#414c3c]"
                        : "border-[#ebe0c9] bg-white text-[#5a6554]"
                    }`}
                  >
                    <span className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#ebe0c9] bg-[#f8f4ec] text-lg"
                      >
                        {meta.icon}
                      </span>
                      <span>
                        <span className="block text-sm font-medium text-[#414c3c]">{c.name}</span>
                        <span className="block text-[11px] leading-snug text-[#7b7b7b]">
                          {meta.desc}
                        </span>
                      </span>
                    </span>
                    <span
                      className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                        selected ? "border-[#414c3c] bg-[#414c3c] text-white" : "border-[#ccc5b5]"
                      }`}
                    >
                      {selected ? "✓" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 6: Select Ingredients You Dislike */}
          <section className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white p-5">
            <h2 className="text-[15px] font-medium text-[#414c3c]">
              Select Ingredients You Dislike
            </h2>
            <button
              type="button"
              onClick={() => setShowDislikesPicker((p) => !p)}
              className="rounded-[10px] border border-[#ebe0c9] px-3.5 py-2 text-xs font-medium text-[#414c3c] hover:bg-[#f8f4ec]"
            >
              Add Ingredients +
            </button>
            {showDislikesPicker ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {ingredients.length === 0 ? (
                  <span className="text-xs text-[#7b7b7b]">No ingredients listed yet.</span>
                ) : (
                  ingredients.map((ing) => {
                    const active = dislikedIngredients.includes(ing.id);
                    return (
                      <button
                        key={ing.id}
                        type="button"
                        onClick={() => toggleItem(dislikedIngredients, setDislikedIngredients, ing.id)}
                        className={`rounded-full border px-3 py-1 text-xs ${
                          active
                            ? "border-[#414c3c] bg-[#414c3c] text-white"
                            : "border-[#ebe0c9] text-[#5a6554]"
                        }`}
                      >
                        {ing.name}
                      </button>
                    );
                  })
                )}
              </div>
            ) : null}
          </section>

          {/* Card 7: Select Meals Per Day */}
          <section className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-medium text-[#414c3c]">Select Meals Per Day</h2>
              <span
                title="Choose which meal slots you want delivered each day"
                className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[#7b7b7b] text-[10px] text-[#7b7b7b]"
              >
                i
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {MEAL_SLOT_OPTIONS.map((slot) => {
                const selected = mealSlots.includes(slot.id);
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => toggleItem(mealSlots, setMealSlots, slot.id)}
                    className={`flex items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-sm ${
                      selected
                        ? "border-[#414c3c] bg-[#eef1e8] font-medium text-[#414c3c]"
                        : "border-[#ebe0c9] bg-white text-[#5a6554]"
                    }`}
                  >
                    <span>{slot.label}</span>
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full border text-[10px] ${
                        selected ? "border-[#414c3c] bg-[#414c3c] text-white" : "border-[#ccc5b5]"
                      }`}
                    >
                      {selected ? "✓" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 8: Select Quantity Per Meal */}
          <section className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white p-5">
            <h2 className="text-[15px] font-medium text-[#414c3c]">Select Quantity Per Meal</h2>
            <div className="flex flex-wrap gap-2.5">
              {([1, 2, 3] as const).map((qty) => (
                <button
                  key={qty}
                  type="button"
                  onClick={() => setServeQuantity(qty)}
                  className={`rounded-[10px] border py-2.5 text-sm ${
                    qty === 1 ? "px-5" : "flex-1 px-4"
                  } ${
                    serveQuantity === qty
                      ? "border-[#414c3c] bg-[#eef1e8] font-medium text-[#414c3c]"
                      : "border-[#ebe0c9] bg-white text-[#5a6554]"
                  }`}
                >
                  {qty} Serve
                </button>
              ))}
            </div>
          </section>

          {/* Card 9: Spice Level */}
          <section className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white p-5">
            <h2 className="text-[15px] font-medium text-[#414c3c]">Spice Level</h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(["medium", "mild", "spicy"] as const).map((lvl) => {
                const selected = spiceLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSpiceLevel(lvl)}
                    className={`flex items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-sm capitalize ${
                      selected
                        ? "border-[#414c3c] bg-[#eef1e8] font-medium text-[#414c3c]"
                        : "border-[#ebe0c9] bg-white text-[#5a6554]"
                    }`}
                  >
                    <span>{lvl}</span>
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full border text-[10px] ${
                        selected ? "border-[#414c3c] bg-[#414c3c] text-white" : "border-[#ccc5b5]"
                      }`}
                    >
                      {selected ? "✓" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <p className="text-[11px] text-[#7b7b7b]">
            Nutrition values are estimates, not medical advice.
          </p>

          {/* Sticky Bottom Bar matching Figma Back / Continue */}
          <div className="fixed right-0 bottom-0 left-0 z-20 border-t border-[#ebe0c9] bg-white px-4 py-3">
            <div className="mx-auto flex max-w-[720px] items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-40 rounded-full border border-[#ebe0c9] bg-white py-2.5 text-sm font-medium text-[#414c3c] hover:bg-[#f8f4ec]"
              >
                Back
              </button>
              <button
                type="button"
                disabled={savingPrefs}
                onClick={() => void handleSaveCustomizeAndContinue()}
                className="w-48 rounded-full bg-[#414c3c] py-2.5 text-sm font-medium text-white hover:bg-[#323b2e] disabled:opacity-60"
              >
                {savingPrefs ? "Saving..." : "Continue"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* SCREEN 3: Delivery Schedule, PIN & Live Price Quote */}
      {step === 3 ? (
        <div className="mx-auto max-w-[720px] space-y-5">
          <div className="grid grid-cols-3 gap-2">
            <div className="h-[3px] rounded-full bg-[#414c3c]" />
            <div className="h-[3px] rounded-full bg-[#414c3c]" />
            <div className="h-[3px] rounded-full bg-[#e6dfd1]" />
          </div>

          <h1 className="text-[22px] font-medium text-[#414c3c]">
            Delivery Schedule &amp; Price Quote
          </h1>

          {error ? (
            <BlockedState
              reason={error}
              nextStep="Check your PIN code (e.g. 560034), weekdays, or coupon code."
            />
          ) : null}

          <section className="space-y-5 rounded-[16px] border border-[#ebe0c9] bg-white p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium">Start date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#ebe0c9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium">Delivery days</label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={deliveryDaysCount}
                  onChange={(e) => setDeliveryDaysCount(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#ebe0c9] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <p className="text-sm font-medium">Delivery weekdays</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {WEEKDAY_LABELS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => toggleWeekday(w.id)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                      weekdays.includes(w.id)
                        ? "border-[#414c3c] bg-[#414c3c] text-white"
                        : "border-[#ebe0c9] bg-white text-[#414c3c]"
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium">Delivery preference</p>
              <div className="mt-2 flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="delPref"
                    checked={deliveryPreference === "separate"}
                    onChange={() => setDeliveryPreference("separate")}
                  />
                  Separate deliveries
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="delPref"
                    checked={deliveryPreference === "consolidated"}
                    onChange={() => setDeliveryPreference("consolidated")}
                  />
                  Single combined delivery
                </label>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-sm font-medium">Delivery PIN code</label>
                <input
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  placeholder="Enter 6-digit PIN"
                  className="mt-1 w-full rounded-xl border border-[#ebe0c9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium">Coupon code</label>
                <input
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-xl border border-[#ebe0c9] px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={fetchServerQuote}
                  disabled={loadingQuote}
                  className="w-full rounded-full bg-[#414c3c] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {loadingQuote ? "Checking..." : "Calculate price"}
                </button>
              </div>
            </div>

            {meals.length > 0 ? (
              <p className="text-xs text-[#5a6554]">
                {meals.length} active meals matched to your dietary preferences.
              </p>
            ) : null}

            {quote ? (
              <div className="space-y-2 rounded-2xl bg-[#f8f4ec] p-5 text-sm">
                <div className="flex justify-between">
                  <span>Kitchen &amp; Area</span>
                  <span className="font-semibold">
                    {quote.outletName} ({quote.locality})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Schedule</span>
                  <span>
                    {quote.actualDeliveryDays} days × {quote.mealsPerDay} meals/day ={" "}
                    <strong>{quote.totalMeals} total meals</strong>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Price Band {quote.isProposedRate ? "(Proposed)" : ""}</span>
                  <span>
                    {quote.bandName} · {formatPaiseInr(quote.ratePerMealPaise)} / meal
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Base Price</span>
                  <span>{formatPaiseInr(quote.basePricePaise)}</span>
                </div>
                {quote.couponDiscountPaise > 0 ? (
                  <div className="flex justify-between text-emerald-800">
                    <span>Coupon ({quote.couponCode})</span>
                    <span>-{formatPaiseInr(quote.couponDiscountPaise)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t border-[#ebe0c9] pt-2 text-base font-bold">
                  <span>Final Payable</span>
                  <span>{formatPaiseInr(quote.finalPayablePaise)}</span>
                </div>
                <div className="pt-2">
                  <Link
                    href={goalId ? `/checkout?goalId=${encodeURIComponent(goalId)}` : "/checkout"}
                    className="inline-block rounded-full bg-[#e2e573] px-5 py-2 text-xs font-bold text-[#414c3c]"
                  >
                    Continue to Checkout →
                  </Link>
                </div>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-full border border-[#ebe0c9] px-5 py-2 text-sm"
            >
              ← Back to Customize
            </button>
          </section>
        </div>
      ) : null}
    </main>
  );
}
