"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import { AdminErrorState } from "@/components/AdminErrorState";
import { useAdminShell } from "@/components/AdminOutletContext";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { CataloguePageDataDto, MealItemDto, MealStatus } from "@/services/meals.service";

function statusPillClass(status: MealStatus): string {
  switch (status) {
    case "Published":
      return "bg-[#dcfce7] text-[#15803d]";
    case "Draft":
      return "bg-[#fef3c7] text-[#b45309]";
    case "Archived":
      return "bg-[#edeae1] text-[#6d685f]";
  }
}

interface MealsViewProps {
  initialData: CataloguePageDataDto;
}

export function MealsView({ initialData }: MealsViewProps) {
  const router = useRouter();
  const { selectedOutletId } = useAdminShell();
  const [data, setData] = useState<CataloguePageDataDto>(initialData);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialData.meals[0]?.id ?? null,
  );
  const [draft, setDraft] = useState<MealItemDto | null>(() => initialData.meals[0] ?? null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [dietFilter, setDietFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isFirstRender = useRef(true);

  const fetchCatalogue = useCallback(async (outletId: string, showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const query =
        outletId && outletId !== "all" ? `?outletId=${encodeURIComponent(outletId)}` : "";
      const res = await fetch(`/api/meals${query}`, { cache: "no-store" });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error ?? "Failed to load catalogue");
      }
      const json = (await res.json()) as CataloguePageDataDto;
      setData(json);
      setLoadError(null);
      setDraft((prev) => {
        if (!prev) return json.meals[0] ?? null;
        return json.meals.find((m) => m.id === prev.id) ?? json.meals[0] ?? null;
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load catalogue");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      if (selectedOutletId === "all") return;
    }
    void fetchCatalogue(selectedOutletId, true);
  }, [selectedOutletId, fetchCatalogue]);

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null =
      null;
    try {
      const supabase = createSupabaseBrowserClient();
      const handleRealtime = () => {
        void fetchCatalogue(selectedOutletId, false);
      };
      channel = supabase
        .channel("admin-meals-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "meals" }, handleRealtime)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "meal_nutrition" },
          handleRealtime,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "meal_availability" },
          handleRealtime,
        )
        .subscribe();
    } catch {
      // Ignore realtime init errors
    }

    return () => {
      if (channel) {
        try {
          const supabase = createSupabaseBrowserClient();
          void supabase.removeChannel(channel);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [selectedOutletId, fetchCatalogue]);

  const filteredMeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.meals.filter((meal) => {
      if (q && !meal.name.toLowerCase().includes(q) && !meal.code.toLowerCase().includes(q)) {
        return false;
      }
      if (categoryFilter !== "All" && meal.category !== categoryFilter) return false;
      if (dietFilter !== "All" && meal.diet !== dietFilter) return false;
      if (statusFilter !== "All" && meal.status !== statusFilter) return false;
      return true;
    });
  }, [data.meals, search, categoryFilter, dietFilter, statusFilter]);

  const handleSelectMeal = (meal: MealItemDto) => {
    setSelectedId(meal.id);
    setDraft(meal);
  };

  const persistMealStatus = async (
    nextStatus: "draft" | "active" | "archived",
    toastTitle: string,
  ) => {
    if (!draft || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/meals/${draft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: draft.name.trim(),
          categoryId: draft.categoryId,
          cuisineId: draft.cuisineId,
          dietaryPreferenceId: draft.dietaryPreferenceId,
          kcal: Math.max(0, Math.round(draft.kcal)),
          proteinG: Math.max(0, draft.proteinG),
          carbsG: Math.max(0, draft.carbsG),
          fatG: Math.max(0, draft.fatG),
          provenanceNote:
            draft.dataSource.trim() && draft.dataSource !== "Not recorded"
              ? draft.dataSource.trim()
              : null,
          goalId: draft.goalId,
          priorityScore: Math.max(0, Math.round(draft.priorityScore)),
          alternativeMealId: draft.alternativeMealId,
          prepLeadMinutes: Math.max(0, Math.round(draft.prepLeadMinutes)),
          dailyLimit: Math.max(0, Math.round(draft.dailyLimit)),
          outletIds: draft.outletIds,
          status: nextStatus,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error ?? "Failed to save meal changes");
      }
      showAdminToast(toastTitle, "Changes saved to catalogue.");
      await fetchCatalogue(selectedOutletId, false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save meal";
      showAdminToast(msg, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !draft || uploadingImage) return;
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/meals/${draft.id}/image`, {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as { imageUrl?: string; error?: string };
      if (!res.ok || !json.imageUrl) {
        throw new Error(json.error ?? "Failed to upload image");
      }
      setDraft({ ...draft, imageUrl: json.imageUrl });
      showAdminToast("Image updated", `Uploaded new image for "${draft.name}".`);
      await fetchCatalogue(selectedOutletId, false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to upload image";
      showAdminToast(msg, "error");
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const clearFilters = () => {
    setSearch("");
    setCategoryFilter("All");
    setDietFilter("All");
    setStatusFilter("All");
  };

  if (loadError && data.meals.length === 0) {
    return (
      <AdminErrorState
        title="Unable to load meal catalogue"
        description={loadError}
        onRetry={() => void fetchCatalogue(selectedOutletId, true)}
      />
    );
  }

  return (
    <div className="grid w-full grid-cols-1 gap-3.5 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_440px]">
      {/* Left: Filter Bar + Catalogue Table */}
      <section className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
        <div>
          {loadError ? (
            <div className="mb-3 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] text-[#b91c1c]">
              {loadError}
            </div>
          ) : null}

          {/* Top Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                aria-label="Search meals"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search meals"
                className="h-9 min-w-[165px] rounded-xl border border-[#e2ddd0] bg-[#fcfaf6] px-3 text-[12.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:bg-white focus:outline-none sm:w-[195px]"
              />

              <div className="relative">
                <select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-9 cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white pr-7 pl-3.5 text-[12px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                >
                  <option value="All">Category</option>
                  {data.lookups.categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[9px] text-[#5a6554]">
                  ▾
                </span>
              </div>

              <div className="relative">
                <select
                  aria-label="Filter by diet"
                  value={dietFilter}
                  onChange={(e) => setDietFilter(e.target.value)}
                  className="h-9 cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white pr-7 pl-3.5 text-[12px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                >
                  <option value="All">Diet</option>
                  {data.lookups.dietaryPreferences.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[9px] text-[#5a6554]">
                  ▾
                </span>
              </div>

              <div className="relative">
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white pr-7 pl-3.5 text-[12px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                >
                  <option value="All">Status</option>
                  <option value="Published">Published</option>
                  <option value="Draft">Draft</option>
                  <option value="Archived">Archived</option>
                </select>
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[9px] text-[#5a6554]">
                  ▾
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/meals/categories"
                className="rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
              >
                Categories
              </Link>
              <button
                type="button"
                onClick={() => router.push("/meals/new")}
                className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
              >
                + Add meal
              </button>
            </div>
          </div>

          {/* Meals Table */}
          <div
            className={`mt-4 overflow-x-auto transition-opacity ${loading ? "opacity-60" : "opacity-100"}`}
          >
            <table className="w-full min-w-[660px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[11px] font-medium text-[#8d887e]">
                  <th className="pb-2.5 font-medium">Meal</th>
                  <th className="pb-2.5 font-medium">Diet</th>
                  <th className="pb-2.5 font-medium">Calories · protein</th>
                  <th className="pb-2.5 font-medium">Allergens</th>
                  <th className="pb-2.5 font-medium">Status</th>
                  <th className="pb-2.5 font-medium">Available</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {filteredMeals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6">
                      <AdminEmptyState
                        title="No meals found"
                        description="Try clearing a filter or adding a new meal."
                        actionLabel="Clear filters"
                        onAction={clearFilters}
                      />
                    </td>
                  </tr>
                ) : (
                  filteredMeals.map((meal) => {
                    const isSelected = (draft?.id ?? selectedId) === meal.id;
                    return (
                      <tr
                        key={meal.id}
                        onClick={() => handleSelectMeal(meal)}
                        className={`cursor-pointer transition ${
                          isSelected ? "bg-[#f8f4ec]" : "hover:bg-[#fcfaf6]"
                        }`}
                      >
                        <td className="py-2.5 pr-2">
                          <div className="flex items-center gap-3">
                            {meal.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={meal.imageUrl}
                                alt={meal.name}
                                className="h-9 w-9 shrink-0 rounded-lg object-cover"
                              />
                            ) : (
                              <span
                                aria-hidden="true"
                                className="h-9 w-9 shrink-0 rounded-lg bg-[#e9e3d5]"
                              />
                            )}
                            <div>
                              <span className="block font-medium text-[#1a1818]">{meal.name}</span>
                              <span className="block text-[10.5px] text-[#8d887e]">
                                {meal.category} · {meal.cuisine}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 pr-2 text-[#1a1818]">{meal.diet}</td>
                        <td className="py-2.5 pr-2 text-[#1a1818] tabular-nums">
                          {meal.kcal} kcal · {meal.proteinG} g
                        </td>
                        <td className="py-2.5 pr-2 text-[#5a6554]">
                          {meal.allergens.length > 0 ? meal.allergens.join(", ") : "None"}
                        </td>
                        <td className="py-2.5 pr-2">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${statusPillClass(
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
        </div>

        {/* Footer */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#ebe0c9]/70 pt-3">
          <p className="text-[11.5px] text-[#7b7b7b]">
            Showing {filteredMeals.length} of {data.meals.length} meals
          </p>
          <Link
            href="/meals/rules"
            className="rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            Recommendation rules
          </Link>
        </div>
      </section>

      {/* Right: Edit Meal Drawer */}
      <aside
        aria-label="Edit meal"
        className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3.5"
      >
        {!draft ? (
          <p className="py-12 text-center text-[12.5px] text-[#7b7b7b]">
            Select a meal from the catalogue to inspect and edit its details.
          </p>
        ) : (
          <>
            <div className="space-y-2.5">
              {/* Header */}
              <div className="flex items-center justify-between">
                <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Edit meal</h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${statusPillClass(
                    draft.status,
                  )}`}
                >
                  {draft.status}
                </span>
              </div>

              {/* Thumbnail + Replace image */}
              <div className="flex items-center gap-3">
                {draft.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={draft.imageUrl}
                    alt={draft.name}
                    className="h-14 w-14 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="h-14 w-14 shrink-0 rounded-xl bg-[#e9e3d5]"
                  />
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleImageUpload(e)}
                />
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className="cursor-pointer rounded-full border border-[#414c3c]/50 bg-white px-3.5 py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:opacity-50"
                >
                  {uploadingImage ? "Uploading..." : "Replace image"}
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
                  <select
                    id="meal-cat"
                    value={draft.categoryId}
                    onChange={(e) => {
                      const cat = data.lookups.categories.find((c) => c.id === e.target.value);
                      setDraft({
                        ...draft,
                        categoryId: e.target.value,
                        category: cat?.name ?? draft.category,
                      });
                    }}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                  >
                    {data.lookups.categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="meal-cuisine" className="block text-[10.5px] text-[#7b7b7b]">
                    Cuisine
                  </label>
                  <select
                    id="meal-cuisine"
                    value={draft.cuisineId}
                    onChange={(e) => {
                      const cui = data.lookups.cuisines.find((c) => c.id === e.target.value);
                      setDraft({
                        ...draft,
                        cuisineId: e.target.value,
                        cuisine: cui?.name ?? draft.cuisine,
                      });
                    }}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                  >
                    {data.lookups.cuisines.map((cui) => (
                      <option key={cui.id} value={cui.id}>
                        {cui.name}
                      </option>
                    ))}
                  </select>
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
                  {draft.ingredients.length === 0 ? (
                    <span className="text-[10.5px] text-[#8d887e]">No ingredients linked</span>
                  ) : (
                    draft.ingredients.map((ing) => (
                      <span
                        key={ing}
                        className="rounded-full bg-[#f4f1ea] px-2.5 py-0.5 text-[10.5px] text-[#414c3c]"
                      >
                        {ing}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {/* Allergens + Dietary tag */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-[10.5px] text-[#7b7b7b]">Allergens</p>
                  <div className="mt-0.5 flex flex-wrap gap-1">
                    {draft.allergens.length === 0 ? (
                      <span className="rounded-full bg-[#f4f1ea] px-2.5 py-0.5 text-[10.5px] text-[#7b7b7b]">
                        None
                      </span>
                    ) : (
                      draft.allergens.map((alg) => (
                        <span
                          key={alg}
                          className="rounded-full bg-[#f4f1ea] px-2.5 py-0.5 text-[10.5px] text-[#414c3c]"
                        >
                          {alg}
                        </span>
                      ))
                    )}
                  </div>
                </div>
                <div>
                  <label htmlFor="meal-diet" className="block text-[10.5px] text-[#7b7b7b]">
                    Dietary tag
                  </label>
                  <select
                    id="meal-diet"
                    value={draft.dietaryPreferenceId}
                    onChange={(e) => {
                      const d = data.lookups.dietaryPreferences.find(
                        (p) => p.id === e.target.value,
                      );
                      setDraft({
                        ...draft,
                        dietaryPreferenceId: e.target.value,
                        diet: d?.name ?? draft.diet,
                        dietaryTag: d?.name ?? draft.dietaryTag,
                      });
                    }}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[11px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                  >
                    {data.lookups.dietaryPreferences.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Goal mapping + Priority */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="meal-goal" className="block text-[10.5px] text-[#7b7b7b]">
                    Goal mapping
                  </label>
                  <select
                    id="meal-goal"
                    value={draft.goalId ?? ""}
                    onChange={(e) => {
                      const g = data.lookups.goals.find((x) => x.id === e.target.value);
                      setDraft({
                        ...draft,
                        goalId: e.target.value || null,
                        goalMapping: g?.name ?? "Unassigned",
                      });
                    }}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                  >
                    <option value="">Unassigned</option>
                    {data.lookups.goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="meal-prio" className="block text-[10.5px] text-[#7b7b7b]">
                    Priority
                  </label>
                  <input
                    id="meal-prio"
                    type="number"
                    min={0}
                    max={100}
                    value={draft.priorityScore}
                    onChange={(e) =>
                      setDraft({ ...draft, priorityScore: Number(e.target.value) || 0 })
                    }
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
              </div>

              {/* Compatible alternative */}
              <div>
                <label htmlFor="meal-alt" className="block text-[10.5px] text-[#7b7b7b]">
                  Compatible alternative
                </label>
                <select
                  id="meal-alt"
                  value={draft.alternativeMealId ?? ""}
                  onChange={(e) => {
                    const alt = data.meals.find((m) => m.id === e.target.value);
                    setDraft({
                      ...draft,
                      alternativeMealId: e.target.value || null,
                      compatibleAlternative: alt?.name ?? "None",
                    });
                  }}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                >
                  <option value="">None</option>
                  {data.meals
                    .filter((m) => m.id !== draft.id)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                </select>
              </div>

              {/* Prep lead time + Daily limit */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="meal-lead" className="block text-[10.5px] text-[#7b7b7b]">
                    Prep lead time
                  </label>
                  <input
                    id="meal-lead"
                    type="number"
                    min={0}
                    placeholder="Not set"
                    value={draft.prepLeadMinutes || ""}
                    onChange={(e) =>
                      setDraft({ ...draft, prepLeadMinutes: Number(e.target.value) || 0 })
                    }
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] tabular-nums placeholder:text-[#8d887e] focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="meal-limit" className="block text-[10.5px] text-[#7b7b7b]">
                    Daily limit
                  </label>
                  <input
                    id="meal-limit"
                    type="number"
                    min={0}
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
                <select
                  id="meal-outlets"
                  value={draft.outletIds.length === 1 ? draft.outletIds[0] : "all"}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "all") {
                      setDraft({
                        ...draft,
                        outletIds: [],
                        outlets: "All active outlets",
                      });
                    } else {
                      const outlet = data.lookups.outlets.find((o) => o.id === val);
                      setDraft({
                        ...draft,
                        outletIds: [val],
                        outlets: outlet?.name ?? "Selected outlet",
                      });
                    }
                  }}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                >
                  <option value="all">All active outlets</option>
                  {data.lookups.outlets.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="mt-2.5 space-y-2">
              <p className="text-[10px] text-[#8d887e]">Edits do not change past orders.</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void persistMealStatus("draft", `Saved "${draft.name}" as draft.`)
                  }
                  className="cursor-pointer rounded-full border border-[#414c3c]/60 bg-white py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save draft"}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmPublishOpen(true)}
                  className="cursor-pointer rounded-full bg-[#414c3c] py-1.5 text-[11.5px] font-medium text-white transition hover:bg-[#343d30] disabled:opacity-50"
                >
                  Publish changes
                </button>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmArchiveOpen(true)}
                className="w-full cursor-pointer rounded-full border border-[#dc2626] bg-white py-1.5 text-[11.5px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2] disabled:opacity-50"
              >
                Archive meal
              </button>
            </div>
          </>
        )}
      </aside>

      {/* Popup - Publish meal changes */}
      <ConfirmModal
        open={confirmPublishOpen && Boolean(draft)}
        title={draft ? `Publish changes to ${draft.name}?` : "Publish changes?"}
        description="Customers see the new details straight away. Past orders are not changed."
        cancelLabel="Cancel"
        confirmLabel={saving ? "Publishing..." : "Publish changes"}
        variant="primary"
        onCancel={() => {
          if (!saving) setConfirmPublishOpen(false);
        }}
        onConfirm={() => {
          if (!draft) return;
          void persistMealStatus("active", `Published changes for "${draft.name}".`).then(() => {
            setConfirmPublishOpen(false);
          });
        }}
      />

      {/* Popup - Archive meal */}
      <ConfirmModal
        open={confirmArchiveOpen && Boolean(draft)}
        title={draft ? `Archive ${draft.name}?` : "Archive meal?"}
        description="It will no longer be offered for new selections or recommendations. Past orders keep their details."
        cancelLabel="Cancel"
        confirmLabel={saving ? "Archiving..." : "Archive meal"}
        variant="danger"
        onCancel={() => {
          if (!saving) setConfirmArchiveOpen(false);
        }}
        onConfirm={() => {
          if (!draft) return;
          void persistMealStatus("archived", `Archived "${draft.name}".`).then(() => {
            setConfirmArchiveOpen(false);
          });
        }}
      />
    </div>
  );
}
