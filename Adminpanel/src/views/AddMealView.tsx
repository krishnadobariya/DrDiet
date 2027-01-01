"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { showAdminToast } from "@/components/AdminToast";
import type { LookupOption } from "@/models/meals.model";

export interface AddMealLookupsDto {
  categories: LookupOption[];
  cuisines: LookupOption[];
  dietaryPreferences: LookupOption[];
  goals: LookupOption[];
  allergens: LookupOption[];
  tags: LookupOption[];
  outlets: LookupOption[];
  existingNames: string[];
}

interface AddMealViewProps {
  lookups: AddMealLookupsDto;
}

export function AddMealView({ lookups }: AddMealViewProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [mealName, setMealName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [categoryId, setCategoryId] = useState(lookups.categories[0]?.id ?? "");
  const [cuisineId, setCuisineId] = useState(lookups.cuisines[0]?.id ?? "");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);

  const [ingredients, setIngredients] = useState<string[]>([]);
  const [newIngInput, setNewIngInput] = useState("");
  const [portion, setPortion] = useState("");
  const [leadMinutes, setLeadMinutes] = useState("120");
  const [prepNotes, setPrepNotes] = useState("");

  const [calories, setCalories] = useState("380");
  const [protein, setProtein] = useState("22");
  const [carbs, setCarbs] = useState("42");
  const [fat, setFat] = useState("12");
  const [nutritionSource, setNutritionSource] = useState("Kitchen recipe macro calculation");

  const [dietaryPreferenceId, setDietaryPreferenceId] = useState(
    lookups.dietaryPreferences[0]?.id ?? "",
  );
  const [selectedAllergenIds, setSelectedAllergenIds] = useState<string[]>([]);
  const [selectedGoalIds, setSelectedGoalIds] = useState<string[]>(() =>
    lookups.goals[0] ? [lookups.goals[0].id] : [],
  );
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>(() =>
    lookups.outlets.map((o) => o.id),
  );
  const [dailyLimit, setDailyLimit] = useState("60");
  const [submitting, setSubmitting] = useState(false);

  const existingSet = useMemo(
    () => new Set(lookups.existingNames.map((n) => n.toLowerCase())),
    [lookups.existingNames],
  );

  const isDuplicateName = mealName.trim().length > 0 && existingSet.has(mealName.trim().toLowerCase());
  const nameError = !mealName.trim()
    ? "Meal name is required"
    : isDuplicateName
      ? "This name is already used"
      : null;

  const toggleId = (list: string[], id: string, setter: (next: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleAddIngredient = () => {
    const clean = newIngInput.trim();
    if (!clean) return;
    if (!ingredients.some((i) => i.toLowerCase() === clean.toLowerCase())) {
      setIngredients([...ingredients, clean]);
    }
    setNewIngInput("");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const submitMeal = async (status: "draft" | "active") => {
    if (nameError || submitting) {
      if (nameError) showAdminToast(nameError, "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: mealName.trim(),
          description: description.trim() || mealName.trim(),
          categoryId,
          cuisineId,
          dietaryPreferenceId,
          portionInfo: portion.trim() || null,
          prepNotes: prepNotes.trim() || null,
          prepLeadMinutes: Math.max(0, Number(leadMinutes) || 0),
          kcal: Math.max(0, Math.round(Number(calories) || 0)),
          proteinG: Math.max(0, Number(protein) || 0),
          carbsG: Math.max(0, Number(carbs) || 0),
          fatG: Math.max(0, Number(fat) || 0),
          provenanceNote: nutritionSource.trim() || null,
          ingredientNames: ingredients,
          allergenIds: selectedAllergenIds,
          tagIds: selectedTagIds,
          goalIds: selectedGoalIds,
          outletIds: selectedOutletIds,
          dailyLimit: dailyLimit.trim() ? Math.max(0, Number(dailyLimit) || 0) : null,
          status,
        }),
      });
      const json = (await res.json()) as { meal?: { id: string }; error?: string };
      if (!res.ok || !json.meal?.id) {
        throw new Error(json.error ?? "Failed to create meal");
      }

      if (selectedFile) {
        const formData = new FormData();
        formData.append("file", selectedFile);
        await fetch(`/api/meals/${json.meal.id}/image`, {
          method: "POST",
          body: formData,
        });
      }

      showAdminToast(
        status === "active" ? "Meal published" : "Draft saved",
        `"${mealName.trim()}" has been saved to the catalogue.`,
      );
      router.push("/meals");
      router.refresh();
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Failed to save meal", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <p className="text-[12px] text-[#7b7b7b]">
          Add a new meal to the live Supabase catalogue
        </p>
        <div className="flex items-center gap-2">
          <Link
            href="/meals"
            className="rounded-full border border-[#d6cfc0] bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            Cancel
          </Link>
          <button
            type="button"
            disabled={submitting || Boolean(nameError)}
            onClick={() => void submitMeal("draft")}
            className="cursor-pointer rounded-full border border-[#414c3c]/60 bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:opacity-50"
          >
            {submitting ? "Saving..." : "Save draft"}
          </button>
          <button
            type="button"
            disabled={submitting || Boolean(nameError)}
            onClick={() => void submitMeal("active")}
            className="cursor-pointer rounded-full bg-[#414c3c] px-5 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#343d30] disabled:opacity-50"
          >
            {submitting ? "Publishing..." : "Publish meal"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Identity */}
        <section className="space-y-3 rounded-[18px] border border-[#ebe0c9] bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[#1a1818]">Identity</h2>

          <div>
            <label htmlFor="new-meal-name" className="block text-[11.5px] font-medium text-[#1a1818]">
              Meal name *
            </label>
            <input
              id="new-meal-name"
              type="text"
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
              placeholder="e.g. Paneer Besan Chilla"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            />
            {isDuplicateName ? (
              <p className="mt-1 text-[11px] font-medium text-[#dc2626]">
                A meal with this name already exists.
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="new-meal-desc" className="block text-[11.5px] font-medium text-[#1a1818]">
              Description
            </label>
            <textarea
              id="new-meal-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description shown to customers"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-meal-cat" className="block text-[11.5px] font-medium text-[#1a1818]">
                Category
              </label>
              <LuxurySelect
                id="new-meal-cat"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px] text-[#1a1818]"
              >
                {lookups.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </LuxurySelect>
            </div>
            <div>
              <label htmlFor="new-meal-cuisine" className="block text-[11.5px] font-medium text-[#1a1818]">
                Cuisine
              </label>
              <LuxurySelect
                id="new-meal-cuisine"
                value={cuisineId}
                onChange={(e) => setCuisineId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px] text-[#1a1818]"
              >
                {lookups.cuisines.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </LuxurySelect>
            </div>
          </div>

          <div>
            <p className="text-[11.5px] font-medium text-[#1a1818]">Meal image</p>
            <div className="mt-1.5 flex items-center gap-3">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="h-14 w-14 rounded-xl object-cover"
                />
              ) : (
                <span className="h-14 w-14 rounded-xl bg-[#e9e3d5]" />
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
              >
                {selectedFile ? "Change image" : "Upload image"}
              </button>
            </div>
          </div>

          {lookups.tags.length > 0 ? (
            <div>
              <p className="text-[11.5px] font-medium text-[#1a1818]">Tags</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {lookups.tags.map((tag) => {
                  const active = selectedTagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleId(selectedTagIds, tag.id, setSelectedTagIds)}
                      className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] transition ${
                        active
                          ? "bg-[#414c3c] text-white"
                          : "bg-[#f4f1ea] text-[#414c3c] hover:bg-[#ebe5d6]"
                      }`}
                    >
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </section>

        {/* Nutrition & Composition */}
        <section className="space-y-3 rounded-[18px] border border-[#ebe0c9] bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[#1a1818]">Nutrition & composition</h2>

          <div className="grid grid-cols-4 gap-2">
            <div>
              <label htmlFor="nm-kcal" className="block text-[10.5px] text-[#7b7b7b]">
                kcal
              </label>
              <input
                id="nm-kcal"
                type="number"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="nm-prot" className="block text-[10.5px] text-[#7b7b7b]">
                Protein g
              </label>
              <input
                id="nm-prot"
                type="number"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="nm-carbs" className="block text-[10.5px] text-[#7b7b7b]">
                Carbs g
              </label>
              <input
                id="nm-carbs"
                type="number"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="nm-fat" className="block text-[10.5px] text-[#7b7b7b]">
                Fat g
              </label>
              <input
                id="nm-fat"
                type="number"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="nm-source" className="block text-[11.5px] font-medium text-[#1a1818]">
              Nutrition data source
            </label>
            <input
              id="nm-source"
              type="text"
              value={nutritionSource}
              onChange={(e) => setNutritionSource(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12px] text-[#1a1818]"
            />
          </div>

          <div>
            <p className="text-[11.5px] font-medium text-[#1a1818]">Ingredients</p>
            <div className="mt-1.5 flex gap-2">
              <input
                type="text"
                value={newIngInput}
                onChange={(e) => setNewIngInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddIngredient();
                  }
                }}
                placeholder="Add ingredient name"
                className="flex-1 rounded-lg border border-[#d6cfc0] px-3 py-1 text-[12px]"
              />
              <button
                type="button"
                onClick={handleAddIngredient}
                className="cursor-pointer rounded-full border border-[#d6cfc0] px-3 py-1 text-[11.5px] font-medium hover:bg-[#f8f4ec]"
              >
                Add
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ingredients.map((ing) => (
                <button
                  key={ing}
                  type="button"
                  onClick={() => setIngredients(ingredients.filter((x) => x !== ing))}
                  className="cursor-pointer rounded-full bg-[#f4f1ea] px-2.5 py-0.5 text-[11px] text-[#414c3c]"
                >
                  {ing} ✕
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="nm-portion" className="block text-[11px] text-[#7b7b7b]">
                Portion info
              </label>
              <input
                id="nm-portion"
                type="text"
                value={portion}
                onChange={(e) => setPortion(e.target.value)}
                placeholder="e.g. 320 g"
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
              />
            </div>
            <div>
              <label htmlFor="nm-lead" className="block text-[11px] text-[#7b7b7b]">
                Prep lead (minutes)
              </label>
              <input
                id="nm-lead"
                type="number"
                value={leadMinutes}
                onChange={(e) => setLeadMinutes(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="nm-notes" className="block text-[11px] text-[#7b7b7b]">
              Prep notes
            </label>
            <input
              id="nm-notes"
              type="text"
              value={prepNotes}
              onChange={(e) => setPrepNotes(e.target.value)}
              placeholder="Kitchen preparation notes"
              className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
            />
          </div>
        </section>

        {/* Dietary & Goals */}
        <section className="space-y-3 rounded-[18px] border border-[#ebe0c9] bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[#1a1818]">Dietary, allergens & goals</h2>

          <div>
            <label htmlFor="nm-diet" className="block text-[11.5px] font-medium text-[#1a1818]">
              Dietary preference
            </label>
            <LuxurySelect
              id="nm-diet"
              value={dietaryPreferenceId}
              onChange={(e) => setDietaryPreferenceId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
            >
              {lookups.dietaryPreferences.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </LuxurySelect>
          </div>

          <div>
            <p className="text-[11.5px] font-medium text-[#1a1818]">Allergens</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {lookups.allergens.map((alg) => {
                const active = selectedAllergenIds.includes(alg.id);
                return (
                  <button
                    key={alg.id}
                    type="button"
                    onClick={() =>
                      toggleId(selectedAllergenIds, alg.id, setSelectedAllergenIds)
                    }
                    className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] transition ${
                      active
                        ? "bg-[#dc2626] text-white"
                        : "bg-[#f4f1ea] text-[#414c3c] hover:bg-[#ebe5d6]"
                    }`}
                  >
                    {alg.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-[11.5px] font-medium text-[#1a1818]">Goal mappings</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {lookups.goals.map((g) => {
                const active = selectedGoalIds.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleId(selectedGoalIds, g.id, setSelectedGoalIds)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] transition ${
                      active
                        ? "bg-[#414c3c] text-white"
                        : "bg-[#f4f1ea] text-[#414c3c] hover:bg-[#ebe5d6]"
                    }`}
                  >
                    {g.name}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Availability */}
        <section className="space-y-3 rounded-[18px] border border-[#ebe0c9] bg-white p-5">
          <h2 className="text-[15px] font-semibold text-[#1a1818]">Outlet availability</h2>

          <div>
            <p className="text-[11.5px] font-medium text-[#1a1818]">Outlets offering this meal</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {lookups.outlets.map((o) => {
                const active = selectedOutletIds.includes(o.id);
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => toggleId(selectedOutletIds, o.id, setSelectedOutletIds)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] transition ${
                      active
                        ? "bg-[#414c3c] text-white"
                        : "bg-[#f4f1ea] text-[#414c3c] hover:bg-[#ebe5d6]"
                    }`}
                  >
                    {o.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="nm-limit" className="block text-[11.5px] font-medium text-[#1a1818]">
              Daily stock limit per outlet
            </label>
            <input
              id="nm-limit"
              type="number"
              min={0}
              value={dailyLimit}
              onChange={(e) => setDailyLimit(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px] tabular-nums"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
