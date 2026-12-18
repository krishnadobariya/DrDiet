"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";

type MealStatus = "Published" | "Draft" | "Archived";
type DietType = "Veg" | "Egg" | "Vegan";
type CategoryType = "Breakfast" | "Lunch" | "Dinner";

interface MealItem {
  id: string;
  name: string;
  category: CategoryType;
  cuisine: string;
  diet: DietType;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  dataSource: string;
  ingredients: string[];
  allergens: string[];
  dietaryTag: string;
  goalMapping: string;
  priority: string;
  compatibleAlternative: string;
  prepLeadTime: string;
  dailyLimit: number;
  outlets: string;
  status: MealStatus;
  available: string;
}

const INITIAL_MEALS: MealItem[] = [
  {
    id: "M-01",
    name: "Paneer Biryani",
    category: "Lunch",
    cuisine: "Indian",
    diet: "Veg",
    kcal: 520,
    proteinG: 28,
    carbsG: 55,
    fatG: 18,
    dataSource: "Not recorded",
    ingredients: ["Paneer", "Basmati rice", "Yoghurt", "Spices"],
    allergens: ["Dairy"],
    dietaryTag: "Vegetarian",
    goalMapping: "Weight Loss",
    priority: "2 of 6",
    compatibleAlternative: "Paneer Tikka Salad",
    prepLeadTime: "Not set",
    dailyLimit: 60,
    outlets: "HSR Layout",
    status: "Published",
    available: "Mon, Wed, Fri",
  },
  {
    id: "M-02",
    name: "Egg Burrito Bowl",
    category: "Lunch",
    cuisine: "Mexican",
    diet: "Egg",
    kcal: 460,
    proteinG: 30,
    carbsG: 44,
    fatG: 16,
    dataSource: "Lab tested",
    ingredients: ["Eggs", "Black beans", "Brown rice", "Salsa"],
    allergens: ["Egg"],
    dietaryTag: "Eggetarian",
    goalMapping: "High Protein",
    priority: "1 of 6",
    compatibleAlternative: "Masala Omelette",
    prepLeadTime: "4 hours",
    dailyLimit: 75,
    outlets: "HSR Layout, Bellandur",
    status: "Published",
    available: "Mon–Fri",
  },
  {
    id: "M-03",
    name: "Stuffed Paneer Capsicum",
    category: "Lunch",
    cuisine: "Indian",
    diet: "Veg",
    kcal: 390,
    proteinG: 26,
    carbsG: 32,
    fatG: 15,
    dataSource: "Not recorded",
    ingredients: ["Paneer", "Capsicum", "Tomato", "Herbs"],
    allergens: ["Dairy"],
    dietaryTag: "Vegetarian",
    goalMapping: "Weight Loss",
    priority: "3 of 6",
    compatibleAlternative: "Paneer Tikka Salad",
    prepLeadTime: "Not set",
    dailyLimit: 50,
    outlets: "HSR Layout",
    status: "Published",
    available: "Tue, Thu",
  },
  {
    id: "M-04",
    name: "Paneer Tikka Salad",
    category: "Lunch",
    cuisine: "Indian",
    diet: "Veg",
    kcal: 340,
    proteinG: 25,
    carbsG: 22,
    fatG: 14,
    dataSource: "Lab tested",
    ingredients: ["Paneer", "Mixed greens", "Cucumber", "Mint yoghurt"],
    allergens: ["Dairy"],
    dietaryTag: "Vegetarian",
    goalMapping: "Weight Loss",
    priority: "1 of 6",
    compatibleAlternative: "Stuffed Paneer Capsicum",
    prepLeadTime: "3 hours",
    dailyLimit: 80,
    outlets: "All outlets",
    status: "Published",
    available: "Mon–Fri",
  },
  {
    id: "M-05",
    name: "Egg Bhurji Wrap",
    category: "Breakfast",
    cuisine: "Indian",
    diet: "Egg",
    kcal: 430,
    proteinG: 27,
    carbsG: 40,
    fatG: 16,
    dataSource: "Not recorded",
    ingredients: ["Eggs", "Whole wheat roti", "Onion", "Tomato"],
    allergens: ["Egg", "Gluten"],
    dietaryTag: "Eggetarian",
    goalMapping: "Balanced Wellness",
    priority: "2 of 6",
    compatibleAlternative: "Masala Omelette",
    prepLeadTime: "2 hours",
    dailyLimit: 65,
    outlets: "HSR Layout, Koramangala",
    status: "Published",
    available: "Mon–Wed, Fri",
  },
  {
    id: "M-06",
    name: "Masala Omelette",
    category: "Breakfast",
    cuisine: "Indian",
    diet: "Egg",
    kcal: 310,
    proteinG: 22,
    carbsG: 12,
    fatG: 18,
    dataSource: "Lab tested",
    ingredients: ["Eggs", "Onion", "Coriander", "Multigrain toast"],
    allergens: ["Egg"],
    dietaryTag: "Eggetarian",
    goalMapping: "Weight Loss",
    priority: "1 of 6",
    compatibleAlternative: "Egg Bhurji Wrap",
    prepLeadTime: "2 hours",
    dailyLimit: 70,
    outlets: "All outlets",
    status: "Published",
    available: "Tue, Thu",
  },
  {
    id: "M-07",
    name: "Moong Dal Chilla",
    category: "Breakfast",
    cuisine: "Indian",
    diet: "Veg",
    kcal: 300,
    proteinG: 18,
    carbsG: 38,
    fatG: 8,
    dataSource: "Not recorded",
    ingredients: ["Moong dal", "Ginger", "Spinach", "Mint chutney"],
    allergens: ["None"],
    dietaryTag: "Vegetarian",
    goalMapping: "Balanced Wellness",
    priority: "4 of 6",
    compatibleAlternative: "Chickpea Bowl",
    prepLeadTime: "Not set",
    dailyLimit: 45,
    outlets: "HSR Layout",
    status: "Draft",
    available: "Not scheduled",
  },
  {
    id: "M-08",
    name: "Chickpea Bowl",
    category: "Dinner",
    cuisine: "Mediterranean",
    diet: "Vegan",
    kcal: 410,
    proteinG: 19,
    carbsG: 52,
    fatG: 12,
    dataSource: "Not recorded",
    ingredients: ["Chickpeas", "Quinoa", "Tahini", "Roasted veggies"],
    allergens: ["Sesame"],
    dietaryTag: "Vegan",
    goalMapping: "Balanced Wellness",
    priority: "5 of 6",
    compatibleAlternative: "Moong Dal Chilla",
    prepLeadTime: "Not set",
    dailyLimit: 40,
    outlets: "HSR Layout",
    status: "Archived",
    available: "Not offered",
  },
];

function mealStatusClass(status: MealStatus): string {
  switch (status) {
    case "Published":
      return "bg-[#dcfce7] text-[#15803d]";
    case "Draft":
      return "bg-[#fef3c7] text-[#b45309]";
    case "Archived":
      return "bg-[#f1ede3] text-[#7b7b7b]";
  }
}

export function MealsView() {
  const router = useRouter();
  const [meals, setMeals] = useState<MealItem[]>(INITIAL_MEALS);
  const [search, setSearch] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [dietFilter, setDietFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [selectedId, setSelectedId] = useState<string>(INITIAL_MEALS[0]?.id ?? "");

  const [draft, setDraft] = useState<MealItem>(INITIAL_MEALS[0]!);
  const [toast, setToast] = useState<string | null>(null);
  const [modalKind, setModalKind] = useState<"categories" | "rules" | null>(null);
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState<boolean>(false);
  const [confirmPublishOpen, setConfirmPublishOpen] = useState<boolean>(false);

  const filteredMeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return meals.filter((m) => {
      if (q && !m.name.toLowerCase().includes(q)) return false;
      if (categoryFilter !== "All" && m.category !== categoryFilter) return false;
      if (dietFilter !== "All" && m.diet !== dietFilter) return false;
      if (statusFilter !== "All" && m.status !== statusFilter) return false;
      return true;
    });
  }, [meals, search, categoryFilter, dietFilter, statusFilter]);

  const handleSelectMeal = (meal: MealItem) => {
    setSelectedId(meal.id);
    setDraft({ ...meal });
    setToast(null);
  };

  const applyDraftStatus = (nextStatus: MealStatus, message: string) => {
    const updated: MealItem = {
      ...draft,
      status: nextStatus,
      available:
        nextStatus === "Published" && draft.available === "Not scheduled"
          ? "Mon–Fri"
          : nextStatus === "Archived"
            ? "Not offered"
            : draft.available,
    };
    setDraft(updated);
    setMeals((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    if (nextStatus === "Archived") {
      showAdminToast("Meal archived", "It is no longer offered for new selections.");
    } else if (nextStatus === "Published") {
      showAdminToast("Changes published", "Past orders are unchanged.");
    }
    setToast(message);
  };

  if (meals.length === 0) {
    return (
      <AdminEmptyState
        title="No meals yet"
        description="Add your first meal to start the menu."
        actionLabel="+ Add meal"
        onAction={() => router.push("/meals/new")}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 lg:min-h-[calc(100vh-84px)] lg:flex-row lg:items-stretch">
      {/* Left Column: Filter Bar + Meals Table */}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {/* Filter & Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              aria-label="Search meals"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search meals"
              className="w-full rounded-xl border border-[#e2ddd0] bg-white px-3 py-1.5 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none sm:w-[190px]"
            />

            {/* Category Dropdown */}
            <div className="relative">
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white py-1.5 pr-7 pl-3 text-[11.5px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              >
                <option value="All">Category</option>
                <option value="Breakfast">Breakfast</option>
                <option value="Lunch">Lunch</option>
                <option value="Dinner">Dinner</option>
              </select>
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[9px] text-[#5a6554]">
                ▾
              </span>
            </div>

            {/* Diet Dropdown */}
            <div className="relative">
              <select
                aria-label="Filter by diet"
                value={dietFilter}
                onChange={(e) => setDietFilter(e.target.value)}
                className="cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white py-1.5 pr-7 pl-3 text-[11.5px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              >
                <option value="All">Diet</option>
                <option value="Veg">Veg</option>
                <option value="Egg">Egg</option>
                <option value="Vegan">Vegan</option>
              </select>
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[9px] text-[#5a6554]">
                ▾
              </span>
            </div>

            {/* Status Dropdown */}
            <div className="relative">
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white py-1.5 pr-7 pl-3 text-[11.5px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              >
                <option value="All">Status</option>
                <option value="Published">Published</option>
                <option value="Draft">Draft</option>
                <option value="Archived">Archived</option>
              </select>
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[9px] text-[#5a6554]">
                ▾
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/meals/categories"
              className="rounded-full border border-[#414c3c]/60 bg-white px-3.5 py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
            >
              Categories
            </Link>
            <Link
              href="/meals/new"
              className="rounded-full bg-[#414c3c] px-4 py-1.5 text-[11.5px] font-medium text-white transition hover:bg-[#343d30]"
            >
              + Add meal
            </Link>
          </div>
        </div>

        {toast ? (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-xl border border-[#c7d3bf] bg-[#f1f5ef] px-4 py-1.5 text-[12px] text-[#414c3c]"
          >
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-[11px] font-medium underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Meals Table Card */}
        <section
          aria-label="Meals catalogue"
          className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3.5"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                  <th className="w-11 pb-2" aria-label="Thumbnail" />
                  <th className="pb-2 font-medium">Meal</th>
                  <th className="pb-2 font-medium">Diet</th>
                  <th className="pb-2 font-medium">Calories · protein</th>
                  <th className="pb-2 font-medium">Allergens</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Available</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {filteredMeals.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[13px] text-[#7b7b7b]">
                      No meals match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredMeals.map((meal) => {
                    const isSelected = selectedId === meal.id;
                    return (
                      <tr
                        key={meal.id}
                        onClick={() => handleSelectMeal(meal)}
                        className={`cursor-pointer transition ${
                          isSelected ? "bg-[#f4f6f0]" : "hover:bg-[#fcfaf6]"
                        }`}
                      >
                        <td className="py-2.5 pl-2">
                          <div className="h-8 w-8 rounded-lg bg-[#e9dfca]" />
                        </td>
                        <td className="py-2.5 font-medium text-[#1a1818]">{meal.name}</td>
                        <td className="py-2.5 text-[#5a6554]">{meal.diet}</td>
                        <td className="py-2.5 text-[#1a1818] tabular-nums">
                          {meal.kcal} kcal · {meal.proteinG} g
                        </td>
                        <td className="py-2.5 text-[#5a6554]">{meal.allergens.join(", ")}</td>
                        <td className="py-2.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${mealStatusClass(
                              meal.status,
                            )}`}
                          >
                            {meal.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-[#7b7b7b]">{meal.available}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="mt-3 flex items-center justify-between border-t border-[#ebe0c9]/70 pt-2.5">
            <p className="text-[11px] text-[#7b7b7b]">
              Showing {filteredMeals.length} of {meals.length === 8 ? 24 : meals.length} meals
            </p>
            <Link
              href="/meals/rules"
              className="rounded-full border border-[#414c3c]/60 bg-white px-4 py-1 text-[11px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
            >
              Recommendation rules
            </Link>
          </div>
        </section>
      </div>

      {/* Right Column: Edit Meal Drawer */}
      <aside
        aria-label="Edit meal"
        className="flex w-full shrink-0 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3 lg:w-[320px] xl:w-[340px]"
      >
        <div className="space-y-2">
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#1a1818]">Edit meal</h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${mealStatusClass(
                draft.status,
              )}`}
            >
              {draft.status}
            </span>
          </div>

          {/* Image Row */}
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 shrink-0 rounded-xl bg-[#e9dfca]" />
            <button
              type="button"
              onClick={() => setToast(`Image upload picker opened for "${draft.name}".`)}
              className="rounded-full border border-[#414c3c]/50 bg-white px-3.5 py-1 text-[11px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
            >
              Replace image
            </button>
          </div>

          {/* Name */}
          <div>
            <label htmlFor="meal-name" className="block text-[10.5px] text-[#7b7b7b]">
              Name
            </label>
            <input
              id="meal-name"
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            />
          </div>

          {/* Category + Cuisine */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="meal-cat" className="block text-[10.5px] text-[#7b7b7b]">
                Category
              </label>
              <input
                id="meal-cat"
                type="text"
                value={draft.category}
                onChange={(e) =>
                  setDraft({ ...draft, category: e.target.value as CategoryType })
                }
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="meal-cuisine" className="block text-[10.5px] text-[#7b7b7b]">
                Cuisine
              </label>
              <input
                id="meal-cuisine"
                type="text"
                value={draft.cuisine}
                onChange={(e) => setDraft({ ...draft, cuisine: e.target.value })}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />
            </div>
          </div>

          {/* Nutrition per serving */}
          <div>
            <p className="text-[10.5px] text-[#7b7b7b]">Nutrition per serving</p>
            <div className="mt-0.5 grid grid-cols-4 gap-1.5">
              {(
                [
                  { label: "kcal", key: "kcal" },
                  { label: "Protein g", key: "proteinG" },
                  { label: "Carbs g", key: "carbsG" },
                  { label: "Fat g", key: "fatG" },
                ] as const
              ).map((n) => (
                <div key={n.key}>
                  <span className="block text-[9.5px] text-[#8d887e]">{n.label}</span>
                  <input
                    type="number"
                    aria-label={n.label}
                    value={draft[n.key]}
                    onChange={(e) =>
                      setDraft({ ...draft, [n.key]: Number(e.target.value) || 0 })
                    }
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2 py-1 text-[11.5px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Data source */}
          <div>
            <label htmlFor="meal-source" className="block text-[10.5px] text-[#7b7b7b]">
              Data source
            </label>
            <input
              id="meal-source"
              type="text"
              value={draft.dataSource}
              onChange={(e) => setDraft({ ...draft, dataSource: e.target.value })}
              className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>

          {/* Ingredients */}
          <div>
            <p className="text-[10.5px] text-[#7b7b7b]">Ingredients</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {draft.ingredients.map((ing) => (
                <span
                  key={ing}
                  className="rounded-full bg-[#f4f1ea] px-2.5 py-0.5 text-[10.5px] text-[#414c3c]"
                >
                  {ing}
                </span>
              ))}
            </div>
          </div>

          {/* Allergens + Dietary tag */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <p className="text-[10.5px] text-[#7b7b7b]">Allergens</p>
              <div className="mt-0.5 flex flex-wrap gap-1">
                {draft.allergens.map((alg) => (
                  <span
                    key={alg}
                    className="rounded-full bg-[#f4f1ea] px-2.5 py-0.5 text-[10.5px] text-[#414c3c]"
                  >
                    {alg}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[10.5px] text-[#7b7b7b]">Dietary tag</p>
              <div className="mt-0.5">
                <span className="inline-flex rounded-full bg-[#f4f1ea] px-2.5 py-0.5 text-[10.5px] text-[#414c3c]">
                  {draft.dietaryTag}
                </span>
              </div>
            </div>
          </div>

          {/* Goal mapping + Priority */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="meal-goal" className="block text-[10.5px] text-[#7b7b7b]">
                Goal mapping
              </label>
              <input
                id="meal-goal"
                type="text"
                value={draft.goalMapping}
                onChange={(e) => setDraft({ ...draft, goalMapping: e.target.value })}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="meal-prio" className="block text-[10.5px] text-[#7b7b7b]">
                Priority
              </label>
              <input
                id="meal-prio"
                type="text"
                value={draft.priority}
                onChange={(e) => setDraft({ ...draft, priority: e.target.value })}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />
            </div>
          </div>

          {/* Compatible alternative */}
          <div>
            <label htmlFor="meal-alt" className="block text-[10.5px] text-[#7b7b7b]">
              Compatible alternative
            </label>
            <input
              id="meal-alt"
              type="text"
              value={draft.compatibleAlternative}
              onChange={(e) => setDraft({ ...draft, compatibleAlternative: e.target.value })}
              className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            />
          </div>

          {/* Prep lead time + Daily limit */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="meal-lead" className="block text-[10.5px] text-[#7b7b7b]">
                Prep lead time
              </label>
              <input
                id="meal-lead"
                type="text"
                value={draft.prepLeadTime}
                onChange={(e) => setDraft({ ...draft, prepLeadTime: e.target.value })}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="meal-limit" className="block text-[10.5px] text-[#7b7b7b]">
                Daily limit
              </label>
              <input
                id="meal-limit"
                type="number"
                value={draft.dailyLimit}
                onChange={(e) =>
                  setDraft({ ...draft, dailyLimit: Number(e.target.value) || 0 })
                }
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
              />
            </div>
          </div>

          {/* Outlets */}
          <div>
            <label htmlFor="meal-outlets" className="block text-[10.5px] text-[#7b7b7b]">
              Outlets
            </label>
            <input
              id="meal-outlets"
              type="text"
              value={draft.outlets}
              onChange={(e) => setDraft({ ...draft, outlets: e.target.value })}
              className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-2.5 space-y-2">
          <p className="text-[10px] text-[#8d887e]">Edits do not change past orders.</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => applyDraftStatus("Draft", `Saved "${draft.name}" as draft.`)}
              className="rounded-full border border-[#414c3c]/60 bg-white py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
            >
              Save draft
            </button>
            <button
              type="button"
              onClick={() => setConfirmPublishOpen(true)}
              className="rounded-full bg-[#414c3c] py-1.5 text-[11.5px] font-medium text-white transition hover:bg-[#343d30]"
            >
              Publish changes
            </button>
          </div>
          <button
            type="button"
            onClick={() => setConfirmArchiveOpen(true)}
            className="w-full rounded-full border border-[#dc2626] bg-white py-1.5 text-[11.5px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2]"
          >
            Archive meal
          </button>
        </div>
      </aside>

      {/* Lightweight Modal for Categories / Recommendation Rules */}
      {modalKind ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
        >
          <div className="w-full max-w-md rounded-[18px] border border-[#ebe0c9] bg-white p-5 shadow-lg">
            <h3 className="text-[16px] font-semibold text-[#1a1818]">
              {modalKind === "categories" ? "Meal Categories" : "Recommendation Rules"}
            </h3>
            <p className="mt-2 text-[12.5px] text-[#5a6554]">
              {modalKind === "categories"
                ? "Active meal slots: Breakfast (6:30–9:30 AM), Lunch (12:00–2:30 PM), Dinner (7:00–9:30 PM)."
                : "Allergens and hard dietary restrictions are filtered first before goal mapping or priority ranking."}
            </p>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setModalKind(null)}
                className="rounded-full bg-[#414c3c] px-4 py-1.5 text-[12px] font-medium text-white hover:bg-[#343d30]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {/* Popup - Publish meal changes */}
      <ConfirmModal
        open={confirmPublishOpen}
        title={`Publish changes to ${draft.name}?`}
        description="Customers see the new details straight away. Past orders are not changed."
        cancelLabel="Cancel"
        confirmLabel="Publish changes"
        variant="primary"
        onCancel={() => setConfirmPublishOpen(false)}
        onConfirm={() => {
          applyDraftStatus("Published", `Published changes for "${draft.name}".`);
          setConfirmPublishOpen(false);
        }}
      />

      {/* Popup - Archive meal */}
      <ConfirmModal
        open={confirmArchiveOpen}
        title={`Archive ${draft.name}?`}
        description="It will no longer be offered for new selections or recommendations. Past orders keep their details."
        cancelLabel="Cancel"
        confirmLabel="Archive meal"
        variant="danger"
        onCancel={() => setConfirmArchiveOpen(false)}
        onConfirm={() => {
          applyDraftStatus("Archived", `Archived "${draft.name}".`);
          setConfirmArchiveOpen(false);
        }}
      />
    </div>
  );
}
