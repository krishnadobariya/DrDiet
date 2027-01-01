"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { GoalTargetConfig } from "@/models/rules.model";
import type { RuleMealRowDto, RulesPageDataDto } from "@/services/rules.service";

interface RecommendationRulesViewProps {
  initialData: RulesPageDataDto;
}

function isDietCompatible(mealDietSlug: string, customerDietSlug: string): boolean {
  const m = mealDietSlug.toLowerCase();
  const c = customerDietSlug.toLowerCase();
  if (c === "vegan") return m === "vegan";
  if (c === "vegetarian" || c === "veg") return m === "vegan" || m === "vegetarian" || m === "veg";
  if (c === "eggetarian" || c === "egg") {
    return m === "vegan" || m === "vegetarian" || m === "veg" || m === "eggetarian" || m === "egg";
  }
  return true;
}

export function RecommendationRulesView({ initialData }: RecommendationRulesViewProps) {
  const [data, setData] = useState<RulesPageDataDto>(initialData);
  const [activeGoalId, setActiveGoalId] = useState<string>(
    () => initialData.goals[0]?.id ?? "",
  );
  const [goalTargets, setGoalTargets] = useState<Record<string, GoalTargetConfig>>(
    () => initialData.goalTargets,
  );
  const [ranking, setRanking] = useState<string[]>(() => initialData.rankingOrder);
  const [swapDrafts, setSwapDrafts] = useState<Record<string, string | null>>({});

  const [sampleDietSlug, setSampleDietSlug] = useState<string>(
    () => initialData.diets[0]?.slug ?? "vegetarian",
  );
  const [sampleGoalId, setSampleGoalId] = useState<string>(
    () => initialData.goals[0]?.id ?? "",
  );
  const [sampleAllergy, setSampleAllergy] = useState<string>(
    () => initialData.allergens[0]?.name ?? "None",
  );

  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const refreshRules = useCallback(async () => {
    try {
      const res = await fetch("/api/meals/rules", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as RulesPageDataDto;
      setData(json);
    } catch {
      // Ignore transient polling errors
    }
  }, []);

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null =
      null;
    try {
      const supabase = createSupabaseBrowserClient();
      channel = supabase
        .channel("admin-rules-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "meals" }, () => {
          void refreshRules();
        })
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "goal_meal_mappings" },
          () => {
            void refreshRules();
          },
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
  }, [refreshRules]);

  const activeGoal = useMemo(
    () => data.goals.find((g) => g.id === activeGoalId) ?? data.goals[0] ?? null,
    [data.goals, activeGoalId],
  );

  const currentTarget: GoalTargetConfig = useMemo(() => {
    if (activeGoal && goalTargets[activeGoal.id]) {
      return goalTargets[activeGoal.id]!;
    }
    return { calMin: 300, calMax: 550, protMin: 20, carbsMax: 60, fatMax: 20 };
  }, [activeGoal, goalTargets]);

  const updateTargetField = (field: keyof GoalTargetConfig, rawValue: string) => {
    if (!activeGoal) return;
    const numeric = Math.max(0, Number(rawValue) || 0);
    setGoalTargets((prev) => ({
      ...prev,
      [activeGoal.id]: {
        ...(prev[activeGoal.id] ?? currentTarget),
        [field]: numeric,
      },
    }));
  };

  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    setRanking((prev) => {
      const next = [...prev];
      const item = next[index];
      const prevItem = next[index - 1];
      if (!item || !prevItem) return prev;
      next[index - 1] = item;
      next[index] = prevItem;
      return next;
    });
  };

  const sortedMealsForGoal = useMemo(() => {
    const gId = activeGoal?.id ?? "";
    const mapped: Array<RuleMealRowDto & { priorityRank: string; withinTarget: boolean }> = [];

    const sorted = [...data.meals].sort((a, b) => {
      const pa = a.goalPriorities[gId] ?? -1;
      const pb = b.goalPriorities[gId] ?? -1;
      if (pa !== pb) return pb - pa;
      return a.name.localeCompare(b.name);
    });

    let rank = 1;
    for (const meal of sorted) {
      const hasScore = typeof meal.goalPriorities[gId] === "number" && meal.goalPriorities[gId]! > 0;
      const withinTarget =
        meal.kcal >= currentTarget.calMin &&
        meal.kcal <= currentTarget.calMax &&
        meal.proteinG >= currentTarget.protMin &&
        meal.carbsG <= currentTarget.carbsMax &&
        meal.fatG <= currentTarget.fatMax;

      mapped.push({
        ...meal,
        priorityRank: hasScore ? String(rank++) : "-",
        withinTarget,
      });
    }
    return mapped;
  }, [data.meals, activeGoal, currentTarget]);

  const sampleResult = useMemo(() => {
    const matching = data.meals.filter((meal) => {
      if (meal.status !== "active") return false;
      if (!isDietCompatible(meal.dietSlug, sampleDietSlug)) return false;
      if (
        sampleAllergy !== "None" &&
        meal.allergens.some((a) => a.toLowerCase() === sampleAllergy.toLowerCase())
      ) {
        return false;
      }
      return true;
    });

    const selectedDietLabel =
      data.diets.find((d) => d.slug === sampleDietSlug)?.name ?? sampleDietSlug;

    if (matching.length === 0) {
      return {
        count: 0,
        message: `No published ${selectedDietLabel.toLowerCase()} meals without ${sampleAllergy.toLowerCase()} are available.`,
      };
    }

    const goalTarget = goalTargets[sampleGoalId] ?? currentTarget;
    const withinCount = matching.filter(
      (m) => m.kcal >= goalTarget.calMin && m.kcal <= goalTarget.calMax,
    ).length;

    return {
      count: matching.length,
      message: `${matching.map((m) => m.name).join(", ")} (${withinCount} within calorie target).`,
    };
  }, [data.meals, data.diets, sampleDietSlug, sampleAllergy, sampleGoalId, goalTargets, currentTarget]);

  const handleSaveRules = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const swapUpdates = Object.entries(swapDrafts).map(([mealId, alternativeMealId]) => ({
        mealId,
        alternativeMealId,
      }));

      const res = await fetch("/api/meals/rules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalTargets,
          rankingOrder: ranking,
          swapUpdates,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error ?? "Failed to save recommendation rules");
      }

      setConfirmSaveOpen(false);
      setSwapDrafts({});
      showAdminToast("Rules saved", "Changes are recorded in the audit log.");
      await refreshRules();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save rules";
      showAdminToast(msg, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-3.5">
      {/* Top Goal Tabs + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {data.goals.map((goal) => {
            const active = activeGoal?.id === goal.id;
            return (
              <button
                key={goal.id}
                type="button"
                onClick={() => setActiveGoalId(goal.id)}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-[12px] font-medium transition ${
                  active
                    ? "bg-[#414c3c] text-white"
                    : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                }`}
              >
                {goal.name}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/meals"
            className="rounded-full border border-[#d6cfc0] bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            Back to catalogue
          </Link>
          <button
            type="button"
            onClick={() => setConfirmSaveOpen(true)}
            className="cursor-pointer rounded-full bg-[#414c3c] px-5 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
          >
            Save rules
          </button>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-[1fr_290px]">
        {/* Left Column */}
        <div className="space-y-3.5">
          {/* Nutrition targets + Ranking order */}
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {/* Nutrition targets per meal */}
            <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
              <h2 className="text-[14px] font-semibold text-[#1a1818]">
                Nutrition targets per meal
              </h2>
              <span className="mt-2 inline-flex rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[10.5px] font-medium text-[#b45309]">
                Live target configuration
              </span>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="cal-min" className="block text-[10.5px] text-[#7b7b7b]">
                    Calories, minimum
                  </label>
                  <input
                    id="cal-min"
                    type="number"
                    value={currentTarget.calMin}
                    onChange={(e) => updateTargetField("calMin", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cal-max" className="block text-[10.5px] text-[#7b7b7b]">
                    Calories, maximum
                  </label>
                  <input
                    id="cal-max"
                    type="number"
                    value={currentTarget.calMax}
                    onChange={(e) => updateTargetField("calMax", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="prot-min" className="block text-[10.5px] text-[#7b7b7b]">
                    Protein, minimum (g)
                  </label>
                  <input
                    id="prot-min"
                    type="number"
                    value={currentTarget.protMin}
                    onChange={(e) => updateTargetField("protMin", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="carbs-max" className="block text-[10.5px] text-[#7b7b7b]">
                    Carbs, maximum (g)
                  </label>
                  <input
                    id="carbs-max"
                    type="number"
                    value={currentTarget.carbsMax}
                    onChange={(e) => updateTargetField("carbsMax", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="fat-max" className="block text-[10.5px] text-[#7b7b7b]">
                    Fat, maximum (g)
                  </label>
                  <input
                    id="fat-max"
                    type="number"
                    value={currentTarget.fatMax}
                    onChange={(e) => updateTargetField("fatMax", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
              </div>
            </section>

            {/* Ranking order */}
            <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
              <h2 className="text-[14px] font-semibold text-[#1a1818]">Ranking order</h2>
              <div className="mt-3 space-y-2">
                {ranking.map((item, idx) => (
                  <div
                    key={item}
                    className="flex items-center justify-between rounded-xl bg-[#f8f4ec] px-3.5 py-2 text-[12px] text-[#1a1818]"
                  >
                    <span>
                      {idx + 1}. {item}
                    </span>
                    <button
                      type="button"
                      aria-label={`Move ${item} up`}
                      onClick={() => handleMoveUp(idx)}
                      disabled={idx === 0}
                      className="cursor-pointer text-[12px] text-[#5a6554] hover:text-[#1a1818] disabled:opacity-35"
                    >
                      ↑
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Meals for Goal Table */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
            <h2 className="text-[14px] font-semibold text-[#1a1818]">
              Meals for {activeGoal?.name ?? "Goal"}
            </h2>
            {sortedMealsForGoal.length === 0 ? (
              <div className="py-6">
                <AdminEmptyState
                  title="No active meals found"
                  description="Add or publish meals in the Catalogue to configure goal mappings."
                />
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                      <th className="pb-2 font-medium">Priority</th>
                      <th className="pb-2 font-medium">Meal</th>
                      <th className="pb-2 font-medium">Kcal · protein</th>
                      <th className="pb-2 font-medium">Swap offered</th>
                      <th className="pb-2 text-right font-medium">Target</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebe0c9]/70">
                    {sortedMealsForGoal.map((row) => {
                      const currentSwapId =
                        row.id in swapDrafts ? swapDrafts[row.id] : row.alternativeMealId;
                      return (
                        <tr key={row.id} className="hover:bg-[#fcfaf6]">
                          <td className="py-2.5 font-semibold text-[#1a1818] tabular-nums">
                            {row.priorityRank}
                          </td>
                          <td className="py-2.5 font-medium text-[#1a1818]">{row.name}</td>
                          <td className="py-2.5 text-[#5a6554] tabular-nums">
                            {row.kcal} · {row.proteinG} g
                          </td>
                          <td className="py-2.5">
                            <LuxurySelect
                              aria-label={`Swap offered for ${row.name}`}
                              value={currentSwapId ?? ""}
                              onChange={(e) =>
                                setSwapDrafts((prev) => ({
                                  ...prev,
                                  [row.id]: e.target.value || null,
                                }))
                              }
                              className="rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                            >
                              <option value="">Not set</option>
                              {data.meals
                                .filter((m) => m.id !== row.id)
                                .map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.name}
                                  </option>
                                ))}
                            </LuxurySelect>
                          </td>
                          <td className="py-2.5 text-right">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${
                                row.withinTarget
                                  ? "bg-[#dcfce7] text-[#15803d]"
                                  : "bg-[#fef3c7] text-[#b45309]"
                              }`}
                            >
                              {row.withinTarget ? "Within" : "Outside"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-[10.5px] text-[#8d887e]">
              A swap is offered only if it also passes the hard exclusions.
            </p>
          </section>
        </div>

        {/* Right Column */}
        <aside className="space-y-3.5">
          {/* Always excluded */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-4">
            <h2 className="text-[14px] font-semibold text-[#1a1818]">Always excluded</h2>
            <ul className="mt-2.5 space-y-2 text-[11.5px] text-[#1a1818]">
              <li className="flex items-center gap-2">
                <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#fee2e2] text-[10px] font-bold text-[#dc2626]">
                  ✕
                </span>
                Meals with a declared allergen
              </li>
              <li className="flex items-center gap-2">
                <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#fee2e2] text-[10px] font-bold text-[#dc2626]">
                  ✕
                </span>
                Meals that break a dietary restriction
              </li>
              <li className="flex items-center gap-2">
                <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#fee2e2] text-[10px] font-bold text-[#dc2626]">
                  ✕
                </span>
                Unavailable or archived meals
              </li>
            </ul>
            <p className="mt-3 text-[10.5px] leading-relaxed text-[#7b7b7b]">
              These rules cannot be turned off. Ranking never overrides them.
            </p>
          </section>

          {/* Check a sample customer */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-4">
            <h2 className="text-[14px] font-semibold text-[#1a1818]">Check a sample customer</h2>
            <div className="mt-3 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="sample-diet" className="block text-[10.5px] text-[#7b7b7b]">
                    Diet
                  </label>
                  <LuxurySelect
                    id="sample-diet"
                    value={sampleDietSlug}
                    onChange={(e) => setSampleDietSlug(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[11.5px] text-[#1a1818]"
                  >
                    {data.diets.map((d) => (
                      <option key={d.id} value={d.slug}>
                        {d.name}
                      </option>
                    ))}
                  </LuxurySelect>
                </div>
                <div>
                  <label htmlFor="sample-goal" className="block text-[10.5px] text-[#7b7b7b]">
                    Goal
                  </label>
                  <LuxurySelect
                    id="sample-goal"
                    value={sampleGoalId}
                    onChange={(e) => setSampleGoalId(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[11.5px] text-[#1a1818]"
                  >
                    {data.goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </LuxurySelect>
                </div>
              </div>

              <div>
                <label htmlFor="sample-allergy" className="block text-[10.5px] text-[#7b7b7b]">
                  Declared allergies
                </label>
                <LuxurySelect
                  id="sample-allergy"
                  value={sampleAllergy}
                  onChange={(e) => setSampleAllergy(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[11.5px] text-[#1a1818]"
                >
                  <option value="None">None</option>
                  {data.allergens.map((a) => (
                    <option key={a.id} value={a.name}>
                      {a.name}
                    </option>
                  ))}
                </LuxurySelect>
              </div>

              <div
                className={`rounded-xl px-3 py-2.5 ${
                  sampleResult.count === 0 ? "bg-[#fef2f2]" : "bg-[#f1f5ef]"
                }`}
              >
                <p
                  className={`text-[11.5px] font-semibold ${
                    sampleResult.count === 0 ? "text-[#dc2626]" : "text-[#15803d]"
                  }`}
                >
                  {sampleResult.count} meal{sampleResult.count === 1 ? "" : "s"} can be recommended
                </p>
                <p
                  className={`mt-0.5 text-[10.5px] ${
                    sampleResult.count === 0 ? "text-[#dc2626]" : "text-[#414c3c]"
                  }`}
                >
                  {sampleResult.message}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void refreshRules()}
                className="w-full cursor-pointer rounded-full border border-[#414c3c] bg-white py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
              >
                Check again
              </button>
              <p className="text-[10px] text-[#8d887e]">This check does not change anything.</p>
            </div>
          </section>

          {/* When rules change */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-4">
            <h2 className="text-[14px] font-semibold text-[#1a1818]">When rules change</h2>
            <ul className="mt-2 space-y-1 text-[11px] text-[#7b7b7b]">
              <li>New suggestions use the saved rules.</li>
              <li>Meals a customer already chose stay.</li>
              <li>The change is recorded in the audit log.</li>
            </ul>
          </section>
        </aside>
      </div>

      {/* Popup - Save recommendation rules */}
      <ConfirmModal
        open={confirmSaveOpen}
        title="Save these recommendation rules?"
        description="New meal suggestions and swaps will use these rules straight away. Meals a customer already chose do not change. Saved to audit log."
        cancelLabel="Cancel"
        confirmLabel={saving ? "Saving..." : "Save rules"}
        variant="primary"
        onCancel={() => {
          if (!saving) setConfirmSaveOpen(false);
        }}
        onConfirm={() => void handleSaveRules()}
      />
    </div>
  );
}
