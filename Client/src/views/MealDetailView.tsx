"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { MealSummary } from "@/models/meal.model";
import { SuccessToast } from "@/components/SuccessToast";

interface MealDetailViewProps {
  meal: MealSummary;
  compatibleSwaps: MealSummary[];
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
  return "/images/cuisine-indian.png";
}

function getIngredientChips(meal: MealSummary): string[] {
  const lower = meal.name.toLowerCase();
  if (lower.includes("biryani")) {
    return ["Basmati rice", "Paneer", "Hung curd", "Mint", "Onion", "Whole spices", "Ghee"];
  }
  if (lower.includes("burrito")) {
    return ["Brown rice", "Black beans", "Scrambled egg", "Salsa", "Avocado", "Sweet corn"];
  }
  if (lower.includes("paneer")) {
    return ["Paneer", "Bell peppers", "Quinoa", "Olive oil", "Herbs", "Garlic"];
  }
  return [meal.cuisine.name, meal.diet.name, meal.category.name, "Fresh herbs", "Cold-pressed oil"];
}

export function MealDetailView({ meal, compatibleSwaps }: MealDetailViewProps) {
  const router = useRouter();
  const ingredients = getIngredientChips(meal);
  const allergenNames =
    meal.allergens.length > 0 ? meal.allergens.map((a) => a.name).join(", ") : null;

  const [modal, setModal] = useState<"edit" | "swap" | "reschedule" | "skip_confirm" | null>(null);
  const [rescheduleWindow, setRescheduleWindow] = useState("12:00 PM – 2:00 PM");
  const [toast, setToast] = useState<{
    message: string;
    actionLabel?: "Undo" | "View";
    actionHref?: string;
  } | null>(null);

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-6 pb-24 sm:px-6">
      <div className="mx-auto max-w-[660px] space-y-5">
        {toast ? (
          <SuccessToast
            message={toast.message}
            actionLabel={toast.actionLabel}
            actionHref={toast.actionHref}
            onDismiss={() => setToast(null)}
          />
        ) : null}

        {/* Hero Image with Floating Back Button */}
        <div className="relative -mx-4 -mt-6 h-[250px] overflow-hidden bg-[#ebe0c9] sm:mx-0 sm:mt-0 sm:h-[260px] sm:rounded-[16px]">
          <Image
            src={meal.imageUrls[0] ?? getMealImage(meal.name)}
            alt={meal.name}
            fill
            loading="eager"
            unoptimized
            className="object-cover"
          />
          <Link
            href="/my-meals"
            aria-label="Back to My Meals"
            className="absolute top-3 left-3 flex h-8 w-8 items-center justify-center rounded-full bg-white text-[15px] text-[#1a1818] shadow-sm transition hover:bg-[#f8f4ec]"
          >
            ←
          </Link>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-[#ebe0c9] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#1a1818]">
            <svg className="h-3 w-3 text-[#414c3c]" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M12.5 3.5c-4.5 0-7.5 2.5-8 7.5 3.5-.2 6.5-2.2 8-7.5Z" strokeLinejoin="round" />
            </svg>
            <span>{meal.diet.name}</span>
          </span>
          <span className="rounded-full bg-[#e2e573] px-2.5 py-0.5 text-[11px] font-medium text-[#1a1818]">
            {meal.category.name} · {meal.cuisine.name}
          </span>
        </div>

        {/* Title & Description */}
        <div className="space-y-1.5">
          <h1 className="text-[24px] leading-[30px] font-medium text-[#1a1818]">{meal.name}</h1>
          <p className="text-[13px] leading-[20px] text-[#7b7b7b]">
            {meal.description ||
              "Freshly prepared, macro-balanced meal portioned for your daily nutrition targets."}
          </p>
        </div>

        {/* 4-Column Nutrition Grid */}
        <section className="grid grid-cols-4 gap-2.5">
          <div className="rounded-[10px] border border-[#ebe0c9] bg-white px-2 py-3 text-center">
            <p className="text-[15px] font-medium text-[#1a1818]">
              {meal.nutrition?.caloriesKcal ?? 380}
            </p>
            <p className="text-[10px] text-[#7b7b7b]">Calories</p>
          </div>
          <div className="rounded-[10px] border border-[#ebe0c9] bg-white px-2 py-3 text-center">
            <p className="text-[15px] font-medium text-[#1a1818]">
              {meal.nutrition?.proteinG ?? 42} g
            </p>
            <p className="text-[10px] text-[#7b7b7b]">Protein</p>
          </div>
          <div className="rounded-[10px] border border-[#ebe0c9] bg-white px-2 py-3 text-center">
            <p className="text-[15px] font-medium text-[#1a1818]">
              {meal.nutrition?.carbsG ?? 38} g
            </p>
            <p className="text-[10px] text-[#7b7b7b]">Carbs</p>
          </div>
          <div className="rounded-[10px] border border-[#ebe0c9] bg-white px-2 py-3 text-center">
            <p className="text-[15px] font-medium text-[#1a1818]">
              {meal.nutrition?.fatG ?? 9} g
            </p>
            <p className="text-[10px] text-[#7b7b7b]">Fats</p>
          </div>
        </section>

        {/* Ingredients */}
        <section className="space-y-2">
          <h2 className="text-[13px] font-medium text-[#1a1818]">Ingredients</h2>
          <div className="flex flex-wrap gap-1.5">
            {ingredients.map((item) => (
              <span
                key={item}
                className="rounded-[8px] border border-[#ebe0c9] bg-white px-2.5 py-1 text-[11px] text-[#1a1818]"
              >
                {item}
              </span>
            ))}
          </div>
        </section>

        {/* Allergen Warning Banner */}
        {allergenNames ? (
          <div className="flex items-center gap-2 rounded-[10px] bg-[#fde8e8]/80 px-3.5 py-2.5 text-[12px] text-[#b91c1c]">
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
              <path d="M8 2.2 14.2 13H1.8L8 2.2Z" strokeLinejoin="round" />
              <path d="M8 6.5v3M8 11.2h.01" strokeLinecap="round" />
            </svg>
            <span>
              Contains: {allergenNames}. Prepared in a kitchen that also handles nuts and gluten.
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-[10px] bg-[#f2f5f1] px-3.5 py-2.5 text-[12px] text-[#414c3c]">
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <circle cx="8" cy="8" r="6" />
              <path d="m5.5 8.2 1.7 1.7 3.3-3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>
              No major allergens in this dish · Shared kitchen handles nuts and gluten.
            </span>
          </div>
        )}

        <p className="text-[11px] text-[#7b7b7b]">Edit up to 6 hours before dispatch</p>
      </div>

      {/* Full-Width Sticky Bottom Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 rounded-t-[20px] border-t border-[#ebe0c9] bg-white px-4 py-3.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] sm:z-30 sm:rounded-none sm:px-8 sm:shadow-none">
        <div className="mx-auto grid max-w-[1120px] grid-cols-2 gap-3 sm:flex sm:justify-end">
          <button
            type="button"
            onClick={() => setModal("swap")}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#414c3c]/40 bg-white px-4 py-2.5 text-[13px] font-medium text-[#1a1818] hover:bg-[#f8f4ec] sm:px-6"
          >
            <span>Swap Meal</span>
            <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
              <path d="M3.5 7a4.5 4.5 0 0 1 7.7-3.1L12.5 5M12.5 2.5V5H10" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M12.5 9a4.5 4.5 0 0 1-7.7 3.1L3.5 11M3.5 13.5V11H6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setModal("edit")}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#414c3c] px-4 py-2.5 text-[13px] font-medium text-white hover:bg-[#353f31] sm:px-6"
          >
            <span>Edit Order</span>
            <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
              <path d="M9.5 3.5 12.5 6.5 6 13H3v-3l6.5-6.5Z" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      {/* Edit Order Modal */}
      {modal === "edit" ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-none space-y-4 rounded-t-[24px] rounded-b-none bg-white px-5 pt-3 pb-7 text-center shadow-xl sm:max-w-[380px] sm:rounded-[20px] sm:p-6">
            <div aria-hidden="true" className="mx-auto mb-1 h-1 w-10 rounded-full bg-[#d6d3cb] sm:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-medium text-[#1a1818]">Edit Order</h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="cursor-pointer rounded-full px-2 py-1 text-sm text-[#7b7b7b] hover:bg-[#f8f4ec]"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setModal("reschedule")}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#414c3c] py-2.5 text-[14px] font-medium text-white hover:bg-[#323b2e]"
              >
                <span>Reschedule</span>
              </button>
              <button
                type="button"
                onClick={() => setModal("skip_confirm")}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#414c3c] py-2.5 text-[14px] font-medium text-[#414c3c] hover:bg-[#f2f5f1]"
              >
                <span>Skip This Meal</span>
              </button>
              <button
                type="button"
                onClick={() => setModal("swap")}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#414c3c] py-2.5 text-[14px] font-medium text-[#414c3c] hover:bg-[#f2f5f1]"
              >
                <span>Swap Meal</span>
              </button>
            </div>
            <p className="text-[12px] text-[#7b7b7b]">
              Edit your meals up to 6 hours before dispatch.
            </p>
          </div>
        </div>
      ) : null}

      {/* Skip Meal Confirm Modal */}
      {modal === "skip_confirm" ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-none space-y-4 rounded-t-[24px] rounded-b-none bg-white px-5 pt-3 pb-7 text-center shadow-xl sm:max-w-[380px] sm:rounded-[20px] sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div aria-hidden="true" className="mx-auto mb-1 h-1 w-10 rounded-full bg-[#d6d3cb] sm:hidden" />
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#e2e573] text-[#1a1818]">
              <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="14" height="13" rx="2" />
                <path d="M6.5 2.5v3M13.5 2.5v3M3 8h14M8.5 11.5l3 3m0-3-3 3" />
              </svg>
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[20px] font-medium text-[#1a1818]">Skip this meal?</h3>
              <p className="text-[13px] font-medium text-[#1a1818]">{meal.name}</p>
              <p className="text-[12px] text-[#7b7b7b]">
                It will be added to the end of your plan.
              </p>
            </div>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setModal(null);
                  setToast({
                    message: "Meal skipped · added to the end of your plan",
                    actionLabel: "Undo",
                  });
                }}
                className="w-full cursor-pointer rounded-full bg-[#414c3c] py-2.5 text-[14px] font-medium text-white hover:bg-[#353f31]"
              >
                Yes, Skip Meal
              </button>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="w-full cursor-pointer rounded-full border border-[#414c3c]/40 bg-white py-2.5 text-[14px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
              >
                Keep Meal
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Reschedule Modal */}
      {modal === "reschedule" ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-none space-y-4 rounded-t-[24px] rounded-b-none bg-white px-5 pt-3 pb-7 shadow-xl sm:max-w-[380px] sm:rounded-[20px] sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div aria-hidden="true" className="mx-auto mb-1 h-1 w-10 rounded-full bg-[#d6d3cb] sm:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-medium text-[#1a1818]">Reschedule</h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="cursor-pointer rounded-full px-2 py-1 text-sm text-[#7b7b7b] hover:bg-[#f8f4ec]"
              >
                ✕
              </button>
            </div>
            <LuxurySelect
              value={rescheduleWindow}
              onChange={(e) => setRescheduleWindow(e.target.value)}
              className="w-full rounded-[12px] border border-[#ebe0c9] bg-white px-3.5 py-2.5 text-[14px] text-[#1a1818]"
            >
              {[
                "8:00 AM – 10:00 AM",
                "12:00 PM – 2:00 PM",
                "4:00 PM – 6:00 PM",
                "7:30 PM – 9:30 PM",
              ].map((win) => (
                <option key={win} value={win}>
                  {win}
                </option>
              ))}
            </LuxurySelect>
            <button
              type="button"
              onClick={() => {
                setModal(null);
                setToast({
                  message: `Delivery moved to ${rescheduleWindow}`,
                  actionLabel: "View",
                  actionHref: "/orders",
                });
              }}
              className="w-full cursor-pointer rounded-full bg-[#414c3c] py-2.5 text-[14px] font-medium text-white hover:bg-[#353f31]"
            >
              Save Time Window
            </button>
          </div>
        </div>
      ) : null}

      {/* Swap Meal Modal */}
      {modal === "swap" ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-none space-y-4 rounded-t-[24px] rounded-b-none bg-white px-5 pt-3 pb-7 shadow-xl sm:max-w-[440px] sm:rounded-[20px] sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div aria-hidden="true" className="mx-auto mb-1 h-1 w-10 rounded-full bg-[#d6d3cb] sm:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-medium text-[#1a1818]">Swap Meal</h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="cursor-pointer rounded-full px-2 py-1 text-sm text-[#7b7b7b] hover:bg-[#f8f4ec]"
              >
                ✕
              </button>
            </div>
            {compatibleSwaps.length === 0 ? (
              <p className="text-[13px] text-[#7b7b7b]">
                No compatible swaps available for this meal right now.
              </p>
            ) : (
              <div className="max-h-[320px] space-y-2.5 overflow-y-auto">
                {compatibleSwaps.map((swap) => (
                  <div
                    key={swap.id}
                    className="flex items-center justify-between rounded-[12px] border border-[#ebe0c9] p-3"
                  >
                    <div>
                      <p className="text-[14px] font-medium text-[#1a1818]">{swap.name}</p>
                      <p className="text-[12px] text-[#7b7b7b]">
                        {swap.nutrition?.caloriesKcal ?? 420} kcal ·{" "}
                        {swap.nutrition?.proteinG ?? 35} g protein
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setModal(null);
                        router.push(`/meals/${swap.slug ?? swap.id}`);
                      }}
                      className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-1.5 text-[12px] font-medium text-white hover:bg-[#353f31]"
                    >
                      Select
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </main>
  );
}
