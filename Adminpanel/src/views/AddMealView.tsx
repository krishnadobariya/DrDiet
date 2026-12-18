"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { showAdminToast } from "@/components/AdminToast";

const ALLERGEN_OPTIONS = [
  "Dairy",
  "Peanuts",
  "Tree nuts",
  "Gluten",
  "Soy",
  "Egg",
  "Sesame",
  "None of these",
] as const;

const RESTRICTION_OPTIONS = ["Jain friendly", "Vegan", "No onion or garlic"] as const;
const GOAL_OPTIONS = ["Weight Loss", "Weight Gain", "Muscle Gain", "Maintenance"] as const;
const DAY_OPTIONS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const EXISTING_MEAL_NAMES = new Set([
  "paneer tikka salad",
  "paneer biryani",
  "egg burrito bowl",
  "egg bhurji wrap",
  "masala omelette",
  "stuffed paneer capsicum",
  "paneer besan chilla",
]);

export function AddMealView() {
  // Identity
  const [mealName, setMealName] = useState("Paneer Besan Chilla");
  const [description, setDescription] = useState("Gram flour pancakes with mint chutney");
  const [uploadState, setUploadState] = useState<"idle" | "uploading" | "uploaded">("uploading");
  const [uploadProgress, setUploadProgress] = useState(60);
  const [category, setCategory] = useState("Breakfast");
  const [cuisine, setCuisine] = useState("North Indian");
  const [tags, setTags] = useState<string[]>(["High protein", "Paneer"]);
  const [newTagInput, setNewTagInput] = useState("");
  const [showTagInput, setShowTagInput] = useState(false);

  // Composition
  const [ingredients, setIngredients] = useState<string[]>([
    "Besan",
    "Onion",
    "Paneer",
    "Mint",
    "Curd",
  ]);
  const [newIngInput, setNewIngInput] = useState("");
  const [showIngInput, setShowIngInput] = useState(false);
  const [portion, setPortion] = useState("3 chillas, 320 g");
  const [leadTime, setLeadTime] = useState("45 minutes");
  const [prepNotes, setPrepNotes] = useState("Rest batter for 20 minutes");

  // Nutrition
  const [calories, setCalories] = useState("380");
  const [protein, setProtein] = useState("22");
  const [carbs, setCarbs] = useState("42");
  const [fat, setFat] = useState("12");
  const [nutritionSource, setNutritionSource] = useState("");

  // Dietary & allergens
  const [dietClass, setDietClass] = useState<"Veg" | "Egg" | "Non-veg">("Veg");
  const [allergens, setAllergens] = useState<string[]>(["Dairy"]);
  const [restrictions, setRestrictions] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>(["Weight Loss", "Muscle Gain", "Maintenance"]);

  // Availability
  const [mealTime, setMealTime] = useState<"Breakfast" | "Lunch">("Breakfast");
  const [daysOffered, setDaysOffered] = useState<string[]>(["Mon", "Wed", "Fri"]);
  const [outlet, setOutlet] = useState("HSR Layout");
  const [deliveryAreas, setDeliveryAreas] = useState("All 4 areas");
  const [dailyLimit, setDailyLimit] = useState("40");
  const [unavailableDate, setUnavailableDate] = useState("");

  const [toast, setToast] = useState<string | null>(null);

  const isDuplicateName = EXISTING_MEAL_NAMES.has(mealName.trim().toLowerCase());
  const nameError = !mealName.trim()
    ? "Meal name is required"
    : isDuplicateName
      ? "This name is already used"
      : null;
  const hasImage = uploadState === "uploaded";
  const nutritionSourceError = !nutritionSource.trim()
    ? "Choose where these values came from."
    : null;

  const toggleItem = (list: string[], setter: (v: string[]) => void, item: string) => {
    if (list.includes(item)) {
      setter(list.filter((x) => x !== item));
    } else {
      setter([...list, item]);
    }
  };

  const checklist = useMemo(() => {
    return [
      {
        label: "Name, description, category and cuisine",
        ok: Boolean(!nameError && mealName.trim() && description.trim() && category && cuisine),
      },
      { label: "At least one image", ok: hasImage },
      { label: "Ingredients and portion", ok: ingredients.length > 0 && Boolean(portion.trim()) },
      {
        label: "Calories and macros",
        ok: Boolean(calories.trim() && protein.trim() && carbs.trim() && fat.trim()),
      },
      { label: "Nutrition source", ok: Boolean(nutritionSource.trim()) },
      { label: "Dietary type and allergens", ok: Boolean(dietClass) && allergens.length > 0 },
      { label: "Meal time, days and outlet", ok: daysOffered.length > 0 && Boolean(outlet) },
    ];
  }, [
    nameError,
    mealName,
    description,
    category,
    cuisine,
    hasImage,
    ingredients.length,
    portion,
    calories,
    protein,
    carbs,
    fat,
    nutritionSource,
    dietClass,
    allergens.length,
    daysOffered.length,
    outlet,
  ]);

  const remainingCount = checklist.filter((c) => !c.ok).length;
  const canPublish = remainingCount === 0;

  const topIssues = useMemo(() => {
    const issues: string[] = [];
    if (nameError) issues.push("name");
    if (uploadState === "uploading") issues.push("photo upload");
    else if (!hasImage) issues.push("photo");
    if (nutritionSourceError) issues.push("nutrition source");
    return issues;
  }, [nameError, uploadState, hasImage, nutritionSourceError]);

  const issueBannerText = useMemo(() => {
    if (topIssues.length === 0) return null;
    if (topIssues.length === 1) {
      return `1 thing to fix before publishing: ${topIssues[0]}.`;
    }
    const head = topIssues.slice(0, -1).join(", ");
    const tail = topIssues[topIssues.length - 1];
    return `${topIssues.length} things to fix before publishing: ${head} and ${tail}.`;
  }, [topIssues]);

  return (
    <div className="flex flex-col gap-3 lg:min-h-[calc(100vh-84px)]">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Link
          href="/meals"
          className="rounded-full border border-[#414c3c]/60 bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
        >
          Back to catalogue
        </Link>

        {issueBannerText ? (
          <div
            role="alert"
            className="flex-1 rounded-full bg-[#fef2f2] px-4 py-1.5 text-center text-[11.5px] font-medium text-[#dc2626]"
          >
            {issueBannerText}
          </div>
        ) : null}

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              showAdminToast("Draft saved", "Customers can't see it yet.");
              setToast(`Saved "${mealName || "Untitled meal"}" as draft.`);
            }}
            className="rounded-full border border-[#414c3c]/60 bg-white px-4.5 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            Save draft
          </button>
          <button
            type="button"
            disabled={!canPublish}
            onClick={() => {
              showAdminToast("Changes published", "Past orders are unchanged.");
              setToast(`Published "${mealName}" to the active catalogue.`);
            }}
            className={`rounded-full px-5 py-1.5 text-[12px] font-medium transition ${
              canPublish
                ? "bg-[#414c3c] text-white hover:bg-[#343d30]"
                : "cursor-not-allowed bg-[#f3efe6] text-[#a5a095]"
            }`}
          >
            Publish
          </button>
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

      {/* 3-Column Form Grid */}
      <div className="grid flex-1 grid-cols-1 gap-3.5 lg:grid-cols-3">
        {/* Column 1: Identity + Composition */}
        <div className="flex flex-col gap-3">
          {/* Identity Card */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3">
            <h2 className="text-[14px] font-semibold text-[#1a1818]">Identity</h2>

            <div className="mt-2 space-y-2">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="am-name" className="block text-[10px] text-[#7b7b7b]">
                    Meal name *
                  </label>
                  {nameError ? (
                    <span className="text-[10px] font-medium text-[#dc2626]">{nameError}</span>
                  ) : null}
                </div>
                <input
                  id="am-name"
                  type="text"
                  value={mealName}
                  onChange={(e) => setMealName(e.target.value)}
                  aria-invalid={Boolean(nameError)}
                  className={`mt-0.5 w-full rounded-lg border px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:outline-none ${
                    nameError
                      ? "border-[#dc2626] focus:border-[#dc2626]"
                      : "border-[#d6cfc0] focus:border-[#414c3c]"
                  }`}
                />
              </div>

              <div>
                <label htmlFor="am-desc" className="block text-[10px] text-[#7b7b7b]">
                  Description *
                </label>
                <input
                  id="am-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-[10px] text-[#7b7b7b]">Images *</span>
                {uploadState === "uploading" ? (
                  <div className="mt-0.5 flex h-[86px] w-full flex-col items-center justify-center rounded-xl border border-[#d6cfc0] bg-[#f4f1ea] px-4 text-center">
                    <span className="text-[11.5px] font-medium text-[#1a1818]">
                      Uploading photo... {uploadProgress}%
                    </span>
                    <div className="mt-2 h-1.5 w-full max-w-[200px] overflow-hidden rounded-full bg-[#e3dccb]">
                      <div
                        className="h-full rounded-full bg-[#414c3c] transition-all"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUploadState("idle");
                        setUploadProgress(0);
                      }}
                      className="mt-2 text-[10.5px] font-medium text-[#1a1818] hover:underline"
                    >
                      Cancel upload
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (uploadState === "uploaded") {
                        setUploadState("idle");
                        setUploadProgress(0);
                      } else {
                        setUploadState("uploaded");
                        setUploadProgress(100);
                      }
                    }}
                    className={`mt-0.5 flex h-[86px] w-full flex-col items-center justify-center rounded-xl border border-dashed px-3 text-center transition ${
                      hasImage
                        ? "border-[#414c3c] bg-[#f1f5ef]"
                        : "border-[#d6cfc0] bg-[#f8f6f0] hover:border-[#414c3c]/60"
                    }`}
                  >
                    <span className="text-[11.5px] font-medium text-[#1a1818]">
                      {hasImage
                        ? "Sample meal photo attached (click to remove)"
                        : "Drop a photo here or choose a file"}
                    </span>
                    <span className="mt-0.5 text-[10px] text-[#8d887e]">
                      JPG or PNG. Add alt text after upload.
                    </span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="am-cat" className="block text-[10px] text-[#7b7b7b]">
                    Category *
                  </label>
                  <select
                    id="am-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                  >
                    <option value="Breakfast">Breakfast</option>
                    <option value="Lunch">Lunch</option>
                    <option value="Dinner">Dinner</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="am-cuisine" className="block text-[10px] text-[#7b7b7b]">
                    Cuisine *
                  </label>
                  <select
                    id="am-cuisine"
                    value={cuisine}
                    onChange={(e) => setCuisine(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                  >
                    <option value="North Indian">North Indian</option>
                    <option value="South Indian">South Indian</option>
                    <option value="Mediterranean">Mediterranean</option>
                    <option value="Mexican">Mexican</option>
                  </select>
                </div>
              </div>

              <div>
                <p className="text-[10px] text-[#7b7b7b]">Cuisine and ingredient tags</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {tags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTags(tags.filter((x) => x !== t))}
                      className="rounded-full bg-[#414c3c] px-2.5 py-0.5 text-[10.5px] font-medium text-white"
                    >
                      {t}
                    </button>
                  ))}
                  {showTagInput ? (
                    <input
                      type="text"
                      autoFocus
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newTagInput.trim()) {
                          setTags([...tags, newTagInput.trim()]);
                          setNewTagInput("");
                          setShowTagInput(false);
                        }
                      }}
                      placeholder="Tag..."
                      className="w-20 rounded-full border border-[#414c3c] px-2 py-0.5 text-[10.5px] focus:outline-none"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowTagInput(true)}
                      className="rounded-full border border-[#d6cfc0] bg-white px-2.5 py-0.5 text-[10.5px] font-medium text-[#1a1818]"
                    >
                      + Add tag
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Composition Card */}
          <section className="flex-1 rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3">
            <h2 className="text-[14px] font-semibold text-[#1a1818]">Composition</h2>

            <div className="mt-2 space-y-2">
              <div>
                <p className="text-[10px] text-[#7b7b7b]">Ingredients *</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {ingredients.map((ing) => (
                    <button
                      key={ing}
                      type="button"
                      onClick={() => setIngredients(ingredients.filter((x) => x !== ing))}
                      className="rounded-full bg-[#414c3c] px-2.5 py-0.5 text-[10.5px] font-medium text-white"
                    >
                      {ing}
                    </button>
                  ))}
                  {showIngInput ? (
                    <input
                      type="text"
                      autoFocus
                      value={newIngInput}
                      onChange={(e) => setNewIngInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newIngInput.trim()) {
                          setIngredients([...ingredients, newIngInput.trim()]);
                          setNewIngInput("");
                          setShowIngInput(false);
                        }
                      }}
                      placeholder="Ingredient..."
                      className="w-24 rounded-full border border-[#414c3c] px-2 py-0.5 text-[10.5px] focus:outline-none"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowIngInput(true)}
                      className="rounded-full border border-[#d6cfc0] bg-white px-2.5 py-0.5 text-[10.5px] font-medium text-[#1a1818]"
                    >
                      + Add
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="am-portion" className="block text-[10px] text-[#7b7b7b]">
                    Portion *
                  </label>
                  <input
                    id="am-portion"
                    type="text"
                    value={portion}
                    onChange={(e) => setPortion(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="am-lead" className="block text-[10px] text-[#7b7b7b]">
                    Lead time
                  </label>
                  <input
                    id="am-lead"
                    type="text"
                    value={leadTime}
                    onChange={(e) => setLeadTime(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="am-prep" className="block text-[10px] text-[#7b7b7b]">
                  Preparation notes
                </label>
                <input
                  id="am-prep"
                  type="text"
                  value={prepNotes}
                  onChange={(e) => setPrepNotes(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Column 2: Nutrition per serving + Dietary and allergens */}
        <div className="flex flex-col gap-3">
          {/* Nutrition Card */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3">
            <h2 className="text-[14px] font-semibold text-[#1a1818]">Nutrition per serving</h2>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="am-cal" className="block text-[10px] text-[#7b7b7b]">
                  Calories (kcal) *
                </label>
                <input
                  id="am-cal"
                  type="text"
                  inputMode="numeric"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="am-prot" className="block text-[10px] text-[#7b7b7b]">
                  Protein (g) *
                </label>
                <input
                  id="am-prot"
                  type="text"
                  inputMode="numeric"
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="am-carb" className="block text-[10px] text-[#7b7b7b]">
                  Carbohydrates (g) *
                </label>
                <input
                  id="am-carb"
                  type="text"
                  inputMode="numeric"
                  value={carbs}
                  onChange={(e) => setCarbs(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="am-fat" className="block text-[10px] text-[#7b7b7b]">
                  Fat (g) *
                </label>
                <input
                  id="am-fat"
                  type="text"
                  inputMode="numeric"
                  value={fat}
                  onChange={(e) => setFat(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-2">
              <label htmlFor="am-src" className="block text-[10px] text-[#7b7b7b]">
                Source of these values *
              </label>
              <select
                id="am-src"
                value={nutritionSource}
                onChange={(e) => setNutritionSource(e.target.value)}
                aria-invalid={Boolean(nutritionSourceError)}
                className={`mt-0.5 w-full rounded-lg border bg-white px-2.5 py-1 text-[11.5px] text-[#5a6554] focus:outline-none ${
                  nutritionSourceError
                    ? "border-[#dc2626] focus:border-[#dc2626]"
                    : "border-[#d6cfc0] focus:border-[#414c3c]"
                }`}
              >
                <option value="">Choose: lab, supplier, calculated</option>
                <option value="Lab tested">Lab tested</option>
                <option value="Supplier verified">Supplier verified</option>
                <option value="Calculated from ingredients">Calculated from ingredients</option>
              </select>
              {nutritionSourceError ? (
                <p className="mt-1 text-[10px] font-medium text-[#dc2626]">
                  {nutritionSourceError}
                </p>
              ) : null}
            </div>
          </section>

          {/* Dietary & Allergens Card */}
          <section className="flex-1 rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3">
            <h2 className="text-[14px] font-semibold text-[#1a1818]">Dietary and allergens</h2>

            <div className="mt-2 space-y-2.5">
              <div>
                <p className="text-[10px] text-[#7b7b7b]">Dietary classification *</p>
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  {(["Veg", "Egg", "Non-veg"] as const).map((cls) => {
                    const active = dietClass === cls;
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => setDietClass(cls)}
                        className={`rounded-full py-1 text-[11px] font-medium transition ${
                          active
                            ? "bg-[#414c3c] text-white"
                            : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                        }`}
                      >
                        {cls}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[10px] text-[#7b7b7b]">
                  Allergens * (hard exclusion for customers)
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {ALLERGEN_OPTIONS.map((alg) => {
                    const active = allergens.includes(alg);
                    return (
                      <button
                        key={alg}
                        type="button"
                        onClick={() => toggleItem(allergens, setAllergens, alg)}
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium transition ${
                          active
                            ? "bg-[#414c3c] text-white"
                            : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                        }`}
                      >
                        {alg}
                      </button>
                    );
                  })}
                </div>
              </div>

              {allergens.includes("Dairy") ? (
                <div className="rounded-xl bg-[#fdf5df] px-3 py-2 text-[10.5px] leading-[14px] text-[#b45309]">
                  Paneer and curd are dairy. Customers who declare a dairy allergy will not be
                  offered this.
                </div>
              ) : null}

              <div>
                <p className="text-[10px] text-[#7b7b7b]">Hard restriction tags</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {RESTRICTION_OPTIONS.map((tag) => {
                    const active = restrictions.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleItem(restrictions, setRestrictions, tag)}
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium transition ${
                          active
                            ? "bg-[#414c3c] text-white"
                            : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[10px] text-[#7b7b7b]">Recommend for goals</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {GOAL_OPTIONS.map((g) => {
                    const active = goals.includes(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => toggleItem(goals, setGoals, g)}
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium transition ${
                          active
                            ? "bg-[#414c3c] text-white"
                            : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                        }`}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="text-[10px] text-[#8d887e]">
                Goal mapping and priority can be changed later.
              </p>
            </div>
          </section>
        </div>

        {/* Column 3: Availability + Before you publish */}
        <div className="flex flex-col gap-3">
          {/* Availability Card */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3">
            <h2 className="text-[14px] font-semibold text-[#1a1818]">Availability</h2>

            <div className="mt-2 space-y-2">
              <div>
                <p className="text-[10px] text-[#7b7b7b]">Meal time *</p>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {(["Breakfast", "Lunch"] as const).map((slot) => {
                    const active = mealTime === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setMealTime(slot)}
                        className={`rounded-full py-1 text-[11px] font-medium transition ${
                          active
                            ? "bg-[#414c3c] text-white"
                            : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[10px] text-[#7b7b7b]">Days offered *</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {DAY_OPTIONS.map((d) => {
                    const active = daysOffered.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => toggleItem(daysOffered, setDaysOffered, d)}
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium transition ${
                          active
                            ? "bg-[#414c3c] text-white"
                            : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="am-outlet" className="block text-[10px] text-[#7b7b7b]">
                  Outlet *
                </label>
                <select
                  id="am-outlet"
                  value={outlet}
                  onChange={(e) => setOutlet(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                >
                  <option value="HSR Layout">HSR Layout</option>
                  <option value="Indiranagar">Indiranagar</option>
                  <option value="Koramangala">Koramangala</option>
                </select>
              </div>

              <div>
                <label htmlFor="am-areas" className="block text-[10px] text-[#7b7b7b]">
                  Delivery areas
                </label>
                <select
                  id="am-areas"
                  value={deliveryAreas}
                  onChange={(e) => setDeliveryAreas(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                >
                  <option value="All 4 areas">All 4 areas</option>
                  <option value="HSR Layout only">HSR Layout only</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="am-limit" className="block text-[10px] text-[#7b7b7b]">
                    Daily limit
                  </label>
                  <input
                    id="am-limit"
                    type="text"
                    inputMode="numeric"
                    value={dailyLimit}
                    onChange={(e) => setDailyLimit(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="am-unavail" className="block text-[10px] text-[#7b7b7b]">
                    Unavailable dates
                  </label>
                  <input
                    id="am-unavail"
                    type="text"
                    value={unavailableDate}
                    onChange={(e) => setUnavailableDate(e.target.value)}
                    placeholder="+ Add date"
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-0.5 text-[10px] leading-[14px] text-[#7b7b7b]">
                <p>
                  No separate price: meals are billed at the subscription meal rate. No premium
                  surcharge.
                </p>
                <p>Days offered here must match the weekly menu.</p>
              </div>
            </div>
          </section>

          {/* Before You Publish Card */}
          <section className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3">
            <div>
              <h2 className="text-[14px] font-semibold text-[#1a1818]">Before you publish</h2>

              <ul className="mt-2 space-y-1.5 text-[11.5px]">
                {checklist.map((item) => (
                  <li key={item.label} className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9.5px] font-bold ${
                        item.ok
                          ? "bg-[#dcfce7] text-[#15803d]"
                          : "bg-[#fef3c7] text-[#b45309]"
                      }`}
                    >
                      {item.ok ? "✓" : "!"}
                    </span>
                    <span className="text-[#1a1818]">{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-2.5 border-t border-[#ebe0c9]/70 pt-2">
              <p
                className={`text-[10.5px] font-medium ${
                  canPublish ? "text-[#15803d]" : "text-[#b45309]"
                }`}
              >
                {canPublish
                  ? "All checks passed. Ready to publish!"
                  : `${remainingCount} item${remainingCount === 1 ? "" : "s"} left. Publish turns on when all are done.`}
              </p>
              <p className="mt-0.5 text-[10px] text-[#8d887e]">Edits never change past orders.</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
