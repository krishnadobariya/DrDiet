"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";
import { FormModal } from "@/components/FormModal";
import { showAdminToast } from "@/components/AdminToast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { CategoriesPageDataDto, IngredientItemDto } from "@/services/categories.service";

interface CategoriesViewProps {
  initialData: CategoriesPageDataDto;
}

export function CategoriesView({ initialData }: CategoriesViewProps) {
  const [data, setData] = useState<CategoriesPageDataDto>(initialData);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialData.ingredients[0]?.id ?? null,
  );
  const [draft, setDraft] = useState<IngredientItemDto | null>(
    () => initialData.ingredients[0] ?? null,
  );
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [showSaveModal, setShowSaveModal] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [showAddIngredientModal, setShowAddIngredientModal] = useState(false);
  const [newIngName, setNewIngName] = useState("");
  const [newIngAllergenId, setNewIngAllergenId] = useState<string>("");

  const [showAddTaxModal, setShowAddTaxModal] = useState<
    "category" | "cuisine" | "diet" | "tag" | null
  >(null);
  const [newTaxName, setNewTaxName] = useState("");

  const refreshData = useCallback(async () => {
    const res = await fetch("/api/meals/categories", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as CategoriesPageDataDto;
    setData(json);
    setDraft((prev) => {
      if (!prev) return json.ingredients[0] ?? null;
      return json.ingredients.find((i) => i.id === prev.id) ?? json.ingredients[0] ?? null;
    });
  }, []);

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null =
      null;
    try {
      const supabase = createSupabaseBrowserClient();
      const handleRealtime = () => {
        void refreshData();
      };
      channel = supabase
        .channel("admin-categories-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "ingredients" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "meal_categories" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "cuisines" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "dietary_preferences" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "meal_tags" }, handleRealtime)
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
  }, [refreshData]);

  const filteredIngredients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.ingredients;
    return data.ingredients.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.allergenName.toLowerCase().includes(q),
    );
  }, [data.ingredients, search]);

  const handleSelect = (item: IngredientItemDto) => {
    setSelectedId(item.id);
    setDraft(item);
    setReason("");
    setErrorMsg(null);
  };

  const handleSaveIngredient = async () => {
    if (!draft || saving) return;
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setModalError("A reason is required for the audit log.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/meals/categories", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: draft.id,
          name: draft.name.trim(),
          allergenId: draft.allergenId,
          reason: trimmedReason,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to update ingredient");

      setShowSaveModal(false);
      setModalError(null);
      setReason("");
      showAdminToast("Ingredient updated", `Saved "${draft.name}" to database.`);
      await refreshData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update ingredient";
      setModalError(msg);
      showAdminToast(msg, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateIngredient = async () => {
    const name = newIngName.trim();
    if (!name || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/meals/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "ingredient",
          name,
          allergenId: newIngAllergenId || null,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to create ingredient");

      setShowAddIngredientModal(false);
      setNewIngName("");
      setNewIngAllergenId("");
      showAdminToast("Ingredient added", `"${name}" is now available for meals.`);
      await refreshData();
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Failed to add ingredient", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateTaxonomy = async () => {
    if (!showAddTaxModal || !newTaxName.trim() || saving) return;
    const name = newTaxName.trim();
    setSaving(true);
    try {
      const res = await fetch("/api/meals/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: showAddTaxModal, name }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to create item");

      setShowAddTaxModal(null);
      setNewTaxName("");
      showAdminToast("Added", `"${name}" saved to database.`);
      await refreshData();
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Failed to add item", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-3.5">
      <div className="flex items-center justify-between">
        <p className="text-[12px] text-[#7b7b7b]">
          Live ingredients, allergens, categories, cuisines, dietary tags and meal tags
        </p>
        <Link
          href="/meals"
          className="rounded-full border border-[#d6cfc0] bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
        >
          Back to catalogue
        </Link>
      </div>

      {/* Top Row: Ingredients Table + Edit Ingredient Drawer */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[1fr_320px]">
        {/* Left: Ingredients Table */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <h2 className="text-[15px] font-semibold text-[#1a1818]">Ingredients</h2>
              <p className="text-[11.5px] text-[#7b7b7b]">
                {data.ingredients.length} ingredients · linked to meal allergens
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="search"
                aria-label="Search ingredients"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ingredients"
                className="h-8 w-[180px] rounded-xl border border-[#e2ddd0] bg-[#fcfaf6] px-3 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowAddIngredientModal(true)}
                className="cursor-pointer rounded-full bg-[#414c3c] px-3.5 py-1.5 text-[11.5px] font-medium text-white transition hover:bg-[#343d30]"
              >
                + Add ingredient
              </button>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[440px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                  <th className="pb-2 font-medium">Ingredient</th>
                  <th className="pb-2 font-medium">Allergen</th>
                  <th className="pb-2 font-medium">Used in</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {filteredIngredients.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-[12px] text-[#7b7b7b]">
                      No ingredients match your search.
                    </td>
                  </tr>
                ) : (
                  filteredIngredients.map((item) => {
                    const isSelected = (draft?.id ?? selectedId) === item.id;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => handleSelect(item)}
                        className={`cursor-pointer transition ${
                          isSelected ? "bg-[#f8f4ec]" : "hover:bg-[#fcfaf6]"
                        }`}
                      >
                        <td className="py-2 font-medium text-[#1a1818]">{item.name}</td>
                        <td className="py-2">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${
                              item.allergenId
                                ? "bg-[#fef2f2] text-[#dc2626]"
                                : "bg-[#f4f1ea] text-[#5a6554]"
                            }`}
                          >
                            {item.allergenName}
                          </span>
                        </td>
                        <td className="py-2 text-[#7b7b7b]">
                          {item.usedInCount} meal{item.usedInCount === 1 ? "" : "s"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right: Edit Ingredient */}
        <aside className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-4">
          {!draft ? (
            <p className="py-10 text-center text-[12.5px] text-[#7b7b7b]">
              Select an ingredient to inspect or update its allergen link.
            </p>
          ) : (
            <div className="space-y-3">
              <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Edit ingredient</h2>

              <div>
                <label htmlFor="ing-name" className="block text-[10.5px] text-[#7b7b7b]">
                  Name
                </label>
                <input
                  id="ing-name"
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                />
              </div>

              <div>
                <p className="block text-[10.5px] text-[#7b7b7b]">Linked allergen</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, allergenId: null, allergenName: "None" })
                    }
                    className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                      !draft.allergenId
                        ? "bg-[#414c3c] text-white"
                        : "bg-[#f4f1ea] text-[#5a6554] hover:bg-[#ebe5d6]"
                    }`}
                  >
                    None
                  </button>
                  {data.allergens.map((a) => {
                    const active = draft.allergenId === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            allergenId: a.id,
                            allergenName: a.name,
                          })
                        }
                        className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                          active
                            ? "bg-[#dc2626] text-white"
                            : "bg-[#f4f1ea] text-[#5a6554] hover:bg-[#ebe5d6]"
                        }`}
                      >
                        {a.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[10.5px] text-[#7b7b7b]">Used in meals</p>
                <p className="mt-0.5 text-[11.5px] text-[#1a1818]">
                  {draft.usedInMeals.length > 0 ? draft.usedInMeals.join(", ") : "Not used yet"}
                </p>
              </div>

              <div>
                <label htmlFor="ing-reason" className="block text-[10.5px] text-[#7b7b7b]">
                  Reason for change (required)
                </label>
                <input
                  id="ing-reason"
                  type="text"
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Audit note"
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                />
                {errorMsg ? (
                  <p className="mt-1 text-[11px] font-medium text-[#dc2626]">{errorMsg}</p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!reason.trim()) {
                    setErrorMsg("Please enter a reason for the audit log.");
                    return;
                  }
                  setShowSaveModal(true);
                }}
                className="w-full cursor-pointer rounded-full bg-[#414c3c] py-2 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
              >
                Save ingredient
              </button>
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Row: Categories, Cuisines, Dietary Preferences, Meal Tags */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
        {/* Categories */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-[#1a1818]">Categories</h3>
            <button
              type="button"
              onClick={() => setShowAddTaxModal("category")}
              className="cursor-pointer rounded-full border border-[#d6cfc0] px-2.5 py-0.5 text-[11px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
            >
              + Add
            </button>
          </div>
          <ul className="mt-3 divide-y divide-[#ebe0c9]/60 text-[12px]">
            {data.categories.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2">
                <span className="font-medium text-[#1a1818]">{c.name}</span>
                <span className="text-[11px] text-[#7b7b7b]">{c.count}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Cuisines */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-[#1a1818]">Cuisines</h3>
            <button
              type="button"
              onClick={() => setShowAddTaxModal("cuisine")}
              className="cursor-pointer rounded-full border border-[#d6cfc0] px-2.5 py-0.5 text-[11px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
            >
              + Add
            </button>
          </div>
          <ul className="mt-3 divide-y divide-[#ebe0c9]/60 text-[12px]">
            {data.cuisines.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2">
                <span className="font-medium text-[#1a1818]">{c.name}</span>
                <span className="text-[11px] text-[#7b7b7b]">{c.count}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Dietary preferences */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-[#1a1818]">Dietary preferences</h3>
            <button
              type="button"
              onClick={() => setShowAddTaxModal("diet")}
              className="cursor-pointer rounded-full border border-[#d6cfc0] px-2.5 py-0.5 text-[11px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
            >
              + Add
            </button>
          </div>
          <ul className="mt-3 divide-y divide-[#ebe0c9]/60 text-[12px]">
            {data.diets.map((d) => (
              <li key={d.id} className="flex items-center justify-between py-2">
                <span className="font-medium text-[#1a1818]">{d.name}</span>
                <span className="text-[11px] text-[#7b7b7b]">{d.count}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Meal tags */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-[#1a1818]">Meal tags</h3>
            <button
              type="button"
              onClick={() => setShowAddTaxModal("tag")}
              className="cursor-pointer rounded-full border border-[#d6cfc0] px-2.5 py-0.5 text-[11px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
            >
              + Add
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {data.tags.length === 0 ? (
              <span className="text-[11.5px] text-[#7b7b7b]">No tags yet</span>
            ) : (
              data.tags.map((t) => (
                <span
                  key={t.id}
                  className="rounded-full bg-[#f4f1ea] px-3 py-1 text-[11.5px] text-[#414c3c]"
                >
                  {t.name}
                </span>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Confirm Save Ingredient */}
      <ConfirmModal
        open={showSaveModal && Boolean(draft)}
        title={`Save changes to ${draft?.name ?? "ingredient"}?`}
        description="Updates the ingredient and its allergen mapping in the catalogue."
        errorMessage={modalError}
        cancelLabel="Cancel"
        confirmLabel={saving ? "Saving..." : "Save changes"}
        variant="primary"
        onCancel={() => {
          if (!saving) {
            setShowSaveModal(false);
            setModalError(null);
          }
        }}
        onConfirm={() => void handleSaveIngredient()}
      />

      {/* Add Ingredient Modal */}
      <FormModal
        open={showAddIngredientModal}
        title="Add ingredient"
        submitLabel={saving ? "Adding..." : "Add ingredient"}
        onCancel={() => setShowAddIngredientModal(false)}
        onSubmit={(e) => {
          e.preventDefault();
          void handleCreateIngredient();
        }}
      >
        <div className="space-y-3">
          <div>
            <label htmlFor="new-ing-name" className="block text-[11.5px] font-medium text-[#1a1818]">
              Ingredient name
            </label>
            <input
              id="new-ing-name"
              type="text"
              required
              value={newIngName}
              onChange={(e) => setNewIngName(e.target.value)}
              placeholder="e.g. Quinoa"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="new-ing-allergen"
              className="block text-[11.5px] font-medium text-[#1a1818]"
            >
              Linked allergen (optional)
            </label>
            <LuxurySelect
              id="new-ing-allergen"
              value={newIngAllergenId}
              onChange={(e) => setNewIngAllergenId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px] text-[#1a1818]"
            >
              <option value="">None</option>
              {data.allergens.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </LuxurySelect>
          </div>
        </div>
      </FormModal>

      {/* Add Category / Cuisine / Diet / Tag Modal */}
      <FormModal
        open={Boolean(showAddTaxModal)}
        title={
          showAddTaxModal === "category"
            ? "Add category"
            : showAddTaxModal === "cuisine"
              ? "Add cuisine"
              : showAddTaxModal === "diet"
                ? "Add dietary preference"
                : "Add meal tag"
        }
        submitLabel={saving ? "Adding..." : "Save"}
        onCancel={() => {
          setShowAddTaxModal(null);
          setNewTaxName("");
        }}
        onSubmit={(e) => {
          e.preventDefault();
          void handleCreateTaxonomy();
        }}
      >
        <div>
          <label htmlFor="new-tax-name" className="block text-[11.5px] font-medium text-[#1a1818]">
            Name
          </label>
          <input
            id="new-tax-name"
            type="text"
            required
            value={newTaxName}
            onChange={(e) => setNewTaxName(e.target.value)}
            placeholder="Enter name"
            className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
          />
        </div>
      </FormModal>
    </div>
  );
}
