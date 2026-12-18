"use client";

import React, { useMemo, useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";

interface IngredientItem {
  id: string;
  name: string;
  sub?: string;
  allergens: string[];
  usedInCount: number;
  usedInMeals: string[];
  tag: string;
  active: boolean;
}

const ALLERGEN_CHIPS = [
  "Dairy",
  "Egg",
  "Gluten",
  "Peanuts",
  "Tree nuts",
  "Soy",
  "Sesame",
  "None",
] as const;

const INITIAL_INGREDIENTS: IngredientItem[] = [
  { id: "i1", name: "Basmati rice", allergens: [], usedInCount: 4, usedInMeals: ["Paneer Biryani"], tag: "Rice", active: true },
  { id: "i2", name: "Besan", allergens: [], usedInCount: 0, usedInMeals: [], tag: "High protein", active: true },
  { id: "i3", name: "Chickpeas", allergens: [], usedInCount: 2, usedInMeals: ["Chickpea Bowl"], tag: "High protein", active: true },
  { id: "i4", name: "Curd", sub: "Similar to Yoghurt", allergens: ["Dairy"], usedInCount: 0, usedInMeals: [], tag: "Paneer", active: true },
  { id: "i5", name: "Egg", allergens: ["Egg"], usedInCount: 5, usedInMeals: ["Egg Burrito Bowl", "Egg Bhurji Wrap", "Masala Omelette"], tag: "High protein", active: true },
  { id: "i6", name: "Mint", allergens: [], usedInCount: 3, usedInMeals: ["Moong Dal Chilla"], tag: "High protein", active: true },
  { id: "i7", name: "Moong dal", allergens: [], usedInCount: 1, usedInMeals: ["Moong Dal Chilla"], tag: "Lentil", active: true },
  { id: "i8", name: "Onion", allergens: [], usedInCount: 14, usedInMeals: ["Egg Bhurji Wrap", "Masala Omelette"], tag: "High protein", active: true },
  {
    id: "i9",
    name: "Paneer",
    allergens: ["Dairy"],
    usedInCount: 6,
    usedInMeals: ["Paneer Biryani", "Stuffed Paneer Capsicum", "Paneer Tikka Salad"],
    tag: "Paneer",
    active: true,
  },
  { id: "i10", name: "Sesame seeds", allergens: ["Sesame"], usedInCount: 1, usedInMeals: ["Chickpea Bowl"], tag: "Millet", active: true },
  { id: "i11", name: "Spices", allergens: [], usedInCount: 16, usedInMeals: ["Paneer Biryani"], tag: "High protein", active: true },
  { id: "i12", name: "Wheat wrap", allergens: ["Gluten"], usedInCount: 2, usedInMeals: ["Egg Bhurji Wrap"], tag: "High protein", active: true },
  { id: "i13", name: "Yoghurt", allergens: ["Dairy"], usedInCount: 4, usedInMeals: ["Paneer Biryani", "Paneer Tikka Salad"], tag: "High protein", active: true },
];

const CATEGORIES = [
  { name: "Breakfast", count: "10 meals" },
  { name: "Lunch", count: "14 meals" },
];

const CUISINES = [
  { name: "Indian", count: "9 meals" },
  { name: "North Indian", count: "8 meals" },
  { name: "South Indian", count: "5 meals" },
  { name: "Continental", count: "2 meals" },
];

const RESTRICTION_TAGS = [
  { name: "Vegetarian", count: "16 meals" },
  { name: "Vegan", count: "3 meals" },
  { name: "Jain friendly", count: "2 meals" },
  { name: "No onion or garlic", count: "0 meals" },
  { name: "Contains egg", count: "8 meals" },
];

const INGREDIENT_TAGS = ["High protein", "Paneer", "Lentil", "Rice", "Sprouts", "Millet"];

export function CategoriesView() {
  const [ingredients, setIngredients] = useState<IngredientItem[]>(INITIAL_INGREDIENTS);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("i9"); // Paneer selected by default
  const [draft, setDraft] = useState<IngredientItem>(INITIAL_INGREDIENTS[8]!);
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ingredients;
    return ingredients.filter((i) => i.name.toLowerCase().includes(q));
  }, [ingredients, search]);

  const handleSelect = (item: IngredientItem) => {
    setSelectedId(item.id);
    setDraft({ ...item });
    setReason("");
    setErrorMsg(null);
  };

  const handleToggleAllergen = (alg: string) => {
    if (alg === "None") {
      setDraft({ ...draft, allergens: [] });
      return;
    }
    const exists = draft.allergens.includes(alg);
    setDraft({
      ...draft,
      allergens: exists ? draft.allergens.filter((a) => a !== alg) : [...draft.allergens, alg],
    });
  };

  const handleSaveChanges = () => {
    setErrorMsg(null);
    setModalError(null);
    setShowSaveModal(true);
  };

  const executeSaveIngredient = () => {
    const original = ingredients.find((i) => i.id === draft.id);
    const allergensChanged =
      JSON.stringify(original?.allergens ?? []) !== JSON.stringify(draft.allergens);
    if (allergensChanged && !reason.trim()) {
      setModalError("A reason is required when changing allergens.");
      return;
    }
    setIngredients((prev) => prev.map((i) => (i.id === draft.id ? draft : i)));
    setShowSaveModal(false);
    setModalError(null);
    setReason("");
    setErrorMsg(null);
    setToast(`Saved changes to ${draft.name}.`);
  };

  const handleAddIngredient = () => {
    const newId = `i-${ingredients.length + 1}`;
    const created: IngredientItem = {
      id: newId,
      name: "New ingredient",
      allergens: [],
      usedInCount: 0,
      usedInMeals: [],
      tag: "High protein",
      active: true,
    };
    setIngredients((prev) => [created, ...prev]);
    setSelectedId(created.id);
    setDraft(created);
    setToast("Created new ingredient draft.");
  };

  const canArchive = draft.usedInCount === 0;

  return (
    <div className="flex flex-col gap-3 lg:min-h-[calc(100vh-84px)]">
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

      <div className="grid flex-1 grid-cols-1 gap-3.5 lg:grid-cols-[1fr_320px_350px] xl:grid-cols-[1fr_350px_390px]">
        {/* Column 1: Ingredients Card */}
        <section
          aria-label="Ingredients list"
          className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-semibold text-[#1a1818]">Ingredients</h2>
              <button
                type="button"
                onClick={handleAddIngredient}
                className="rounded-full bg-[#414c3c] px-3.5 py-1 text-[11px] font-medium text-white transition hover:bg-[#343d30]"
              >
                + Add ingredient
              </button>
            </div>

            <input
              type="search"
              aria-label="Search ingredients"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ingredients"
              className="mt-2 w-full rounded-xl border border-[#e2ddd0] bg-white px-3 py-1.5 text-[11.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />

            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#ebe0c9] text-[11px] font-medium text-[#8d887e]">
                    <th className="pb-2 pl-2 font-medium">Ingredient</th>
                    <th className="pb-2 font-medium">Allergen</th>
                    <th className="pb-2 font-medium">Used in</th>
                    <th className="pb-2 pr-2 text-right font-medium" aria-label="Edit" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebe0c9]/70">
                  {filtered.map((item) => {
                    const isSelected = selectedId === item.id;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => handleSelect(item)}
                        className={`cursor-pointer transition ${
                          isSelected ? "bg-[#f4f6f0]" : "hover:bg-[#fcfaf6]"
                        }`}
                      >
                        <td className="py-2 pl-2">
                          <p className="font-medium text-[#1a1818]">{item.name}</p>
                          {item.sub ? (
                            <p className="text-[10.5px] text-[#b45309]">{item.sub}</p>
                          ) : null}
                        </td>
                        <td className="py-2">
                          {item.allergens.length > 0 ? (
                            <span className="inline-flex rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[10.5px] font-medium text-[#b45309]">
                              {item.allergens.join(", ")}
                            </span>
                          ) : (
                            <span className="text-[#8d887e]">None</span>
                          )}
                        </td>
                        <td className="py-2 text-[#1a1818] tabular-nums">
                          {item.usedInCount} {item.usedInCount === 1 ? "meal" : "meals"}
                        </td>
                        <td className="py-2 pr-2 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelect(item);
                            }}
                            className="text-[12px] font-medium text-[#1a1818] hover:underline"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <p className="mt-2 border-t border-[#ebe0c9]/70 pt-2 text-[10.5px] text-[#7b7b7b]">
            {filtered.length} ingredients shown
          </p>
        </section>

        {/* Column 2: Categories, Cuisines, Restriction tags, Ingredient tags */}
        <div className="flex flex-col justify-between gap-2.5">
          {/* Categories */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[13.5px] font-semibold text-[#1a1818]">Categories</h2>
              <button
                type="button"
                onClick={() => setToast("Category creation opens in Catalogue settings.")}
                className="text-[11px] font-medium text-[#1a1818] hover:underline"
              >
                + Add
              </button>
            </div>
            <div className="mt-1.5 divide-y divide-[#ebe0c9]/70 text-[12.5px]">
              {CATEGORIES.map((c) => (
                <div key={c.name} className="flex items-center justify-between py-2">
                  <span className="font-medium text-[#1a1818]">{c.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-[#8d887e]">{c.count}</span>
                    <button type="button" className="font-medium text-[#1a1818] hover:underline">
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Cuisines */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-[#1a1818]">Cuisines</h2>
              <button
                type="button"
                onClick={() => setToast("Add cuisine option.")}
                className="text-[11.5px] font-medium text-[#1a1818] hover:underline"
              >
                + Add
              </button>
            </div>
            <div className="mt-1.5 divide-y divide-[#ebe0c9]/70 text-[12.5px]">
              {CUISINES.map((c) => (
                <div key={c.name} className="flex items-center justify-between py-2">
                  <span className="font-medium text-[#1a1818]">{c.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-[#8d887e]">{c.count}</span>
                    <button type="button" className="font-medium text-[#1a1818] hover:underline">
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Restriction tags */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-[#1a1818]">Restriction tags</h2>
              <button
                type="button"
                onClick={() => setToast("Add restriction tag.")}
                className="text-[11.5px] font-medium text-[#1a1818] hover:underline"
              >
                + Add
              </button>
            </div>
            <div className="mt-1.5 divide-y divide-[#ebe0c9]/70 text-[12.5px]">
              {RESTRICTION_TAGS.map((r) => (
                <div key={r.name} className="flex items-center justify-between py-2">
                  <span className="font-medium text-[#1a1818]">{r.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-[#8d887e]">{r.count}</span>
                    <button type="button" className="font-medium text-[#1a1818] hover:underline">
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Ingredient tags */}
          <section className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-2.5">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-[#1a1818]">Ingredient tags</h2>
                <button
                  type="button"
                  onClick={() => setToast("Add ingredient tag.")}
                  className="text-[11.5px] font-medium text-[#1a1818] hover:underline"
                >
                  + Add
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {INGREDIENT_TAGS.map((t) => (
                  <span
                    key={t}
                    className="rounded-full border border-[#d6cfc0] bg-white px-3 py-1 text-[11.5px] text-[#1a1818]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
            <p className="mt-2 text-[10px] text-[#8d887e]">
              Used for search and recommendations.
            </p>
          </section>
        </div>

        {/* Column 3: Edit ingredient Drawer */}
        <aside
          aria-label="Edit ingredient"
          className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-[#1a1818]">Edit ingredient</h2>
              <span className="rounded-full bg-[#dcfce7] px-2.5 py-0.5 text-[11px] font-medium text-[#15803d]">
                {draft.active ? "Active" : "Archived"}
              </span>
            </div>

            <div>
              <label htmlFor="ing-name" className="block text-[11px] text-[#7b7b7b]">
                Name *
              </label>
              <input
                id="ing-name"
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            <div>
              <p className="text-[11px] text-[#7b7b7b]">Allergens * (choose all that apply)</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {ALLERGEN_CHIPS.map((alg) => {
                  const active =
                    alg === "None"
                      ? draft.allergens.length === 0
                      : draft.allergens.includes(alg);
                  return (
                    <button
                      key={alg}
                      type="button"
                      onClick={() => handleToggleAllergen(alg)}
                      className={`rounded-full px-3 py-1 text-[11.5px] font-medium transition ${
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

            <div>
              <label htmlFor="ing-tag" className="block text-[10.5px] text-[#7b7b7b]">
                Ingredient tag
              </label>
              <select
                id="ing-tag"
                value={draft.tag}
                onChange={(e) => setDraft({ ...draft, tag: e.target.value })}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              >
                {INGREDIENT_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="text-[11.5px] font-semibold text-[#1a1818]">
                Used in {draft.usedInCount} {draft.usedInCount === 1 ? "meal" : "meals"}
              </p>
              {draft.usedInMeals.length > 0 ? (
                <ul className="mt-1 space-y-0.5 text-[11px] text-[#5a6554]">
                  {draft.usedInMeals.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                  {draft.usedInCount > draft.usedInMeals.length ? (
                    <li className="font-medium text-[#1a1818]">
                      + {draft.usedInCount - draft.usedInMeals.length} more
                    </li>
                  ) : null}
                </ul>
              ) : (
                <p className="mt-0.5 text-[11px] text-[#8d887e]">Not used in any active meal.</p>
              )}
            </div>

            <div className="rounded-xl bg-[#fdf5df] px-3 py-2 text-[10.5px] leading-[14px] text-[#b45309]">
              Changing allergens updates all {draft.usedInCount} meals and who can be offered them.
              Past orders stay as they were.
            </div>

            <div>
              <label htmlFor="ing-reason" className="block text-[10.5px] text-[#7b7b7b]">
                Reason for change *
              </label>
              <input
                id="ing-reason"
                type="text"
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Required if allergens change"
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
              />
              {errorMsg ? (
                <p role="alert" className="mt-1 text-[10.5px] font-medium text-[#dc2626]">
                  {errorMsg}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            <button
              type="button"
              onClick={handleSaveChanges}
              className="w-full rounded-full bg-[#414c3c] py-2 text-[11.5px] font-medium text-white transition hover:bg-[#343d30]"
            >
              Save changes
            </button>
            <button
              type="button"
              disabled={!canArchive}
              onClick={() => {
                setIngredients((prev) =>
                  prev.map((i) => (i.id === draft.id ? { ...i, active: false } : i)),
                );
                setDraft({ ...draft, active: false });
                setToast(`Archived ${draft.name}.`);
              }}
              className={`w-full rounded-full py-2 text-[11.5px] font-medium transition ${
                canArchive
                  ? "border border-[#dc2626] bg-white text-[#dc2626] hover:bg-[#fef2f2]"
                  : "cursor-not-allowed bg-[#f3efe6] text-[#a5a095]"
              }`}
            >
              Archive ingredient
            </button>
            <p className="text-[10px] text-[#8d887e]">Remove it from all meals before archiving.</p>
          </div>
        </aside>
      </div>

      {/* Popup - Save ingredient */}
      <ConfirmModal
        open={showSaveModal}
        title={`Save changes to ${draft.name}?`}
        description={`${draft.usedInCount} ${
          draft.usedInCount === 1 ? "meal uses" : "meals use"
        } this ingredient. A change to its allergens changes who can be offered them.`}
        requireReason
        reasonLabel="Reason (required)"
        reasonPlaceholder="Required if allergens change"
        reasonValue={reason}
        onReasonChange={(val) => {
          setReason(val);
          if (modalError) setModalError(null);
        }}
        errorMessage={modalError}
        cancelLabel="Cancel"
        confirmLabel="Save changes"
        variant="primary"
        onCancel={() => {
          setShowSaveModal(false);
          setModalError(null);
        }}
        onConfirm={executeSaveIngredient}
      />
    </div>
  );
}
