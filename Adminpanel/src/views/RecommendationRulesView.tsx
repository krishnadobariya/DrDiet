"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";

type GoalTab = "Weight Loss" | "Weight Gain" | "Muscle Gain" | "Maintenance";

interface GoalMealRow {
  priority: string;
  meal: string;
  kcal: number;
  proteinG: number;
  diet: "Veg" | "Egg";
  allergen: string;
  swapOffered: string;
  target: "Within" | "Outside";
}

const INITIAL_MEAL_ROWS: GoalMealRow[] = [
  {
    priority: "1",
    meal: "Paneer Tikka Salad",
    kcal: 340,
    proteinG: 25,
    diet: "Veg",
    allergen: "Dairy",
    swapOffered: "Paneer Biryani",
    target: "Within",
  },
  {
    priority: "2",
    meal: "Paneer Biryani",
    kcal: 520,
    proteinG: 28,
    diet: "Veg",
    allergen: "Dairy",
    swapOffered: "Paneer Tikka Salad",
    target: "Within",
  },
  {
    priority: "3",
    meal: "Egg Burrito Bowl",
    kcal: 460,
    proteinG: 30,
    diet: "Egg",
    allergen: "Egg",
    swapOffered: "Egg Bhurji Wrap",
    target: "Within",
  },
  {
    priority: "4",
    meal: "Egg Bhurji Wrap",
    kcal: 430,
    proteinG: 27,
    diet: "Egg",
    allergen: "Egg",
    swapOffered: "Masala Omelette",
    target: "Within",
  },
  {
    priority: "5",
    meal: "Masala Omelette",
    kcal: 310,
    proteinG: 22,
    diet: "Egg",
    allergen: "Egg",
    swapOffered: "Egg Burrito Bowl",
    target: "Within",
  },
  {
    priority: "-",
    meal: "Stuffed Paneer Capsicum",
    kcal: 290,
    proteinG: 26,
    diet: "Veg",
    allergen: "Dairy",
    swapOffered: "Not set",
    target: "Outside",
  },
];

const GOAL_TARGETS: Record<
  GoalTab,
  { calMin: string; calMax: string; protMin: string; carbsMax: string; fatMax: string }
> = {
  "Weight Loss": { calMin: "300", calMax: "550", protMin: "20", carbsMax: "60", fatMax: "20" },
  "Weight Gain": { calMin: "450", calMax: "750", protMin: "25", carbsMax: "90", fatMax: "30" },
  "Muscle Gain": { calMin: "300", calMax: "700", protMin: "25", carbsMax: "80", fatMax: "25" },
  Maintenance: { calMin: "300", calMax: "600", protMin: "20", carbsMax: "70", fatMax: "25" },
};

const INITIAL_RANKING = [
  "Match with the goal",
  "Nutrition targets",
  "Diet preference",
  "Cuisine and ingredients liked",
  "Dislikes (ranked lower)",
];

export function RecommendationRulesView() {
  const [activeGoal, setActiveGoal] = useState<GoalTab>("Weight Loss");
  const [calMin, setCalMin] = useState("300");
  const [calMax, setCalMax] = useState("550");
  const [protMin, setProtMin] = useState("20");
  const [carbsMax, setCarbsMax] = useState("60");
  const [fatMax, setFatMax] = useState("20");

  const [ranking, setRanking] = useState<string[]>(INITIAL_RANKING);
  const [mealRows, setMealRows] = useState<GoalMealRow[]>(INITIAL_MEAL_ROWS);

  // Sample customer check
  const [sampleDiet, setSampleDiet] = useState<"Vegetarian" | "Eggetarian">("Vegetarian");
  const [sampleGoal, setSampleGoal] = useState<GoalTab>("Weight Loss");
  const [sampleAllergy, setSampleAllergy] = useState<string>("Dairy");
  const [toast, setToast] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState<boolean>(false);

  const moveRankUp = (idx: number) => {
    if (idx === 0) return;
    const next = [...ranking];
    const tmp = next[idx - 1]!;
    next[idx - 1] = next[idx]!;
    next[idx] = tmp;
    setRanking(next);
  };

  const handleSwapChange = (idx: number, val: string) => {
    setMealRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, swapOffered: val } : r)),
    );
  };

  const handleSelectGoal = (goal: GoalTab) => {
    setActiveGoal(goal);
    setSampleGoal(goal);
    const t = GOAL_TARGETS[goal];
    setCalMin(t.calMin);
    setCalMax(t.calMax);
    setProtMin(t.protMin);
    setCarbsMax(t.carbsMax);
    setFatMax(t.fatMax);
  };

  const minKcalNum = Number.parseInt(calMin, 10) || 0;
  const maxKcalNum = Number.parseInt(calMax, 10) || 9999;
  const minProtNum = Number.parseInt(protMin, 10) || 0;

  const isWithinTarget = (row: GoalMealRow) =>
    row.kcal >= minKcalNum && row.kcal <= maxKcalNum && row.proteinG >= minProtNum;

  // Allergen & diet hard-exclusion check
  const sampleMatches = useMemo(() => {
    return mealRows.filter((m) => {
      if (sampleDiet === "Vegetarian" && m.diet !== "Veg") return false;
      if (sampleAllergy !== "None" && m.allergen === sampleAllergy) return false;
      return m.kcal >= minKcalNum && m.kcal <= maxKcalNum && m.proteinG >= minProtNum;
    });
  }, [mealRows, sampleDiet, sampleAllergy, minKcalNum, maxKcalNum, minProtNum]);

  return (
    <div className="flex flex-col gap-3 lg:min-h-[calc(100vh-84px)]">
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {(["Weight Loss", "Weight Gain", "Muscle Gain", "Maintenance"] as const).map(
            (goal) => {
              const active = activeGoal === goal;
              return (
                <button
                  key={goal}
                  type="button"
                  onClick={() => handleSelectGoal(goal)}
                  className={`rounded-full px-4 py-1.5 text-[12px] font-medium transition ${
                    active
                      ? "bg-[#414c3c] text-white"
                      : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                  }`}
                >
                  {goal}
                </button>
              );
            },
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/meals"
            className="rounded-full border border-[#414c3c]/60 bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            Back to catalogue
          </Link>
          <button
            type="button"
            onClick={() => setShowSaveModal(true)}
            className="rounded-full bg-[#414c3c] px-5 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
          >
            Save rules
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

      {/* Main 2-Column Layout */}
      <div className="flex flex-1 flex-col gap-3.5 lg:flex-row lg:items-stretch">
        {/* Left Column */}
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
          {/* Top 2-Card Row: Nutrition targets + Ranking order */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {/* Nutrition Targets Card */}
            <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
              <h2 className="text-[14.5px] font-semibold text-[#1a1818]">
                Nutrition targets per meal
              </h2>
              <span className="mt-1.5 inline-flex rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[10.5px] font-medium text-[#b45309]">
                Not approved by a nutritionist
              </span>

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="nt-cmin" className="block text-[10.5px] text-[#7b7b7b]">
                    Calories, minimum
                  </label>
                  <input
                    id="nt-cmin"
                    type="text"
                    inputMode="numeric"
                    value={calMin}
                    onChange={(e) => setCalMin(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="nt-cmax" className="block text-[10.5px] text-[#7b7b7b]">
                    Calories, maximum
                  </label>
                  <input
                    id="nt-cmax"
                    type="text"
                    inputMode="numeric"
                    value={calMax}
                    onChange={(e) => setCalMax(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="nt-pmin" className="block text-[10.5px] text-[#7b7b7b]">
                    Protein, minimum (g)
                  </label>
                  <input
                    id="nt-pmin"
                    type="text"
                    inputMode="numeric"
                    value={protMin}
                    onChange={(e) => setProtMin(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="nt-cbmax" className="block text-[10.5px] text-[#7b7b7b]">
                    Carbs, maximum (g)
                  </label>
                  <input
                    id="nt-cbmax"
                    type="text"
                    inputMode="numeric"
                    value={carbsMax}
                    onChange={(e) => setCarbsMax(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="nt-fmax" className="block text-[10.5px] text-[#7b7b7b]">
                    Fat, maximum (g)
                  </label>
                  <input
                    id="nt-fmax"
                    type="text"
                    inputMode="numeric"
                    value={fatMax}
                    onChange={(e) => setFatMax(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <span className="text-[11px] font-medium text-[#b45309]">Sample values</span>
                </div>
              </div>
            </section>

            {/* Ranking Order Card */}
            <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
              <h2 className="text-[15px] font-semibold text-[#1a1818]">Ranking order</h2>
              <div className="mt-2.5 space-y-2">
                {ranking.map((item, idx) => (
                  <div
                    key={item}
                    className="flex items-center justify-between rounded-xl bg-[#f4f6f0] px-3.5 py-2 text-[13px]"
                  >
                    <span className="font-medium text-[#1a1818]">
                      {idx + 1}. {item}
                    </span>
                    <button
                      type="button"
                      aria-label={`Move ${item} up`}
                      onClick={() => moveRankUp(idx)}
                      className="text-[11px] text-[#5a6554] hover:text-[#1a1818]"
                    >
                      ↑
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Meals for Goal Table Card */}
          <section className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#1a1818]">
                Meals for {activeGoal}
              </h2>

              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[#ebe0c9] text-[11.5px] font-medium text-[#8d887e]">
                      <th className="pb-2 font-medium">Priority</th>
                      <th className="pb-2 font-medium">Meal</th>
                      <th className="pb-2 font-medium">Kcal · protein</th>
                      <th className="pb-2 font-medium">Swap offered</th>
                      <th className="pb-2 text-right font-medium">Target</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebe0c9]/70">
                    {mealRows.map((row, idx) => (
                      <tr key={row.meal}>
                        <td className="py-2.5 font-semibold text-[#1a1818] tabular-nums">
                          {row.priority}
                        </td>
                        <td className="py-2.5 font-medium text-[#1a1818]">{row.meal}</td>
                        <td className="py-2.5 text-[#5a6554] tabular-nums">
                          {row.kcal} · {row.proteinG} g
                        </td>
                        <td className="py-2.5">
                          <input
                            type="text"
                            aria-label={`Swap offered for ${row.meal}`}
                            value={row.swapOffered}
                            onChange={(e) => handleSwapChange(idx, e.target.value)}
                            className="w-[170px] rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                          />
                        </td>
                        <td className="py-2.5 text-right">
                          {(() => {
                            const within = isWithinTarget(row);
                            return (
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                                  within
                                    ? "bg-[#dcfce7] text-[#15803d]"
                                    : "bg-[#fef3c7] text-[#b45309]"
                                }`}
                              >
                                {within ? "Within" : "Outside"}
                              </span>
                            );
                          })()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <p className="mt-2 text-[10.5px] text-[#8d887e]">
              A swap is offered only if it also passes the hard exclusions.
            </p>
          </section>
        </div>

        {/* Right Column */}
        <aside className="flex w-full shrink-0 flex-col justify-between gap-3 lg:w-[400px] xl:w-[440px]">
          {/* Always Excluded */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
            <h2 className="text-[15px] font-semibold text-[#1a1818]">Always excluded</h2>
            <ul className="mt-2.5 space-y-2.5 text-[13px]">
              {[
                "Meals with a declared allergen",
                "Meals that break a dietary restriction",
                "Unavailable or archived meals",
              ].map((rule) => (
                <li key={rule} className="flex items-center gap-2">
                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#fee2e2] text-[9.5px] font-bold text-[#dc2626]">
                    ✕
                  </span>
                  <span className="text-[#1a1818]">{rule}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2.5 text-[10.5px] leading-[14px] text-[#8d887e]">
              These rules cannot be turned off.
              <br />
              Ranking never overrides them.
            </p>
          </section>

          {/* Check a Sample Customer */}
          <section className="flex-1 rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
            <h2 className="text-[14.5px] font-semibold text-[#1a1818]">
              Check a sample customer
            </h2>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="sc-diet" className="block text-[10.5px] text-[#7b7b7b]">
                  Diet
                </label>
                <select
                  id="sc-diet"
                  value={sampleDiet}
                  onChange={(e) => setSampleDiet(e.target.value as "Vegetarian" | "Eggetarian")}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                >
                  <option value="Vegetarian">Vegetarian</option>
                  <option value="Eggetarian">Eggetarian</option>
                </select>
              </div>
              <div>
                <label htmlFor="sc-goal" className="block text-[10.5px] text-[#7b7b7b]">
                  Goal
                </label>
                <select
                  id="sc-goal"
                  value={sampleGoal}
                  onChange={(e) => setSampleGoal(e.target.value as GoalTab)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                >
                  <option value="Weight Loss">Weight Loss</option>
                  <option value="Weight Gain">Weight Gain</option>
                  <option value="Muscle Gain">Muscle Gain</option>
                  <option value="Maintenance">Maintenance</option>
                </select>
              </div>
            </div>

            <div className="mt-2">
              <label htmlFor="sc-alg" className="block text-[10.5px] text-[#7b7b7b]">
                Declared allergies
              </label>
              <select
                id="sc-alg"
                value={sampleAllergy}
                onChange={(e) => setSampleAllergy(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              >
                <option value="Dairy">Dairy</option>
                <option value="Egg">Egg</option>
                <option value="None">None</option>
              </select>
            </div>

            <div
              className={`mt-2.5 rounded-xl px-3.5 py-2.5 ${
                sampleMatches.length === 0 ? "bg-[#fef2f2]" : "bg-[#f1f5ef]"
              }`}
            >
              <p
                className={`text-[12px] font-semibold ${
                  sampleMatches.length === 0 ? "text-[#dc2626]" : "text-[#15803d]"
                }`}
              >
                {sampleMatches.length} {sampleMatches.length === 1 ? "meal" : "meals"} can be
                recommended
              </p>
              <p className="mt-0.5 text-[11px] leading-[15px] text-[#dc2626]">
                {sampleMatches.length === 0
                  ? "All vegetarian meals in this list contain dairy. Add a dairy-free vegetarian meal."
                  : ""}
              </p>
              {sampleMatches.length > 0 ? (
                <p className="mt-0.5 text-[11px] text-[#5a6554]">
                  Top match: {sampleMatches[0]?.meal}
                </p>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() =>
                setToast(
                  `Checked ${sampleDiet} · ${sampleGoal} (${sampleAllergy}): ${sampleMatches.length} eligible meals.`,
                )
              }
              className="mt-2.5 w-full rounded-full border border-[#414c3c]/60 bg-white py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
            >
              Check again
            </button>
            <p className="mt-1.5 text-[10px] text-[#8d887e]">
              This check does not change anything.
            </p>
          </section>

          {/* When Rules Change */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
            <h2 className="text-[15px] font-semibold text-[#1a1818]">When rules change</h2>
            <ul className="mt-2 space-y-1.5 text-[12.5px] leading-[18px] text-[#5a6554]">
              <li>New suggestions use the saved rules.</li>
              <li>Meals a customer already chose stay.</li>
              <li>The change is recorded in the audit log.</li>
            </ul>
          </section>
        </aside>
      </div>

      {/* Popup - Save recommendation rules */}
      <ConfirmModal
        open={showSaveModal}
        title="Save these recommendation rules?"
        description="New suggestions will use them. Meals customers have already chosen do not change."
        cancelLabel="Cancel"
        confirmLabel="Save rules"
        variant="primary"
        onCancel={() => setShowSaveModal(false)}
        onConfirm={() => {
          setShowSaveModal(false);
          showAdminToast("Business rules saved", "They apply to changes made from now on.");
          setToast(`Saved recommendation rules for ${activeGoal} (recorded in audit log).`);
        }}
      />
    </div>
  );
}
