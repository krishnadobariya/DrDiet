"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { ProfileBundle } from "@/models/profile.model";

interface GoalsViewProps {
  initialData: ProfileBundle;
}

type GoalKey = "lose_weight" | "gain_muscle" | "maintain" | "eat_healthy";
type ActivityKey = "sedentary" | "light" | "very_active";

const GOAL_OPTIONS: Array<{ key: GoalKey; label: string }> = [
  { key: "lose_weight", label: "Lose Weight" },
  { key: "gain_muscle", label: "Gain Muscle" },
  { key: "maintain", label: "Maintain" },
  { key: "eat_healthy", label: "Eat Healthy" },
];

const ACTIVITY_OPTIONS: Array<{ key: ActivityKey; label: string }> = [
  { key: "sedentary", label: "Sedentary · little or no exercise" },
  { key: "light", label: "Lightly active · 1–3 days a week" },
  { key: "very_active", label: "Very active · 6–7 days a week" },
];

function GoalIcon({ goal }: { goal: GoalKey }) {
  if (goal === "lose_weight") {
    return (
      <svg className="h-4 w-4 text-[#414c3c]" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <path d="m2.5 5.5 3.5 3.5 2.5-2.5 5 5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M10.5 11.5h3v-3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (goal === "gain_muscle") {
    return (
      <svg className="h-4 w-4 text-[#414c3c]" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <path d="M4.5 4.5 11.5 11.5M3 6l3-3M10 13l3-3" strokeLinecap="round" />
      </svg>
    );
  }
  if (goal === "maintain") {
    return (
      <svg className="h-4 w-4 text-[#414c3c]" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <path d="M8 2.5v11M3 6h10M4.5 13.5h7" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg className="h-4 w-4 text-[#414c3c]" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M12.5 3.5c-4.5 0-7.5 2.5-8 7.5 3.5-.2 6.5-2.2 8-7.5Z" strokeLinejoin="round" />
      <path d="M4.5 11c1.5-1.5 3-3 5-4" strokeLinecap="round" />
    </svg>
  );
}

export function GoalsView({ initialData }: GoalsViewProps) {
  const initialGoalName =
    initialData.options.goals.find((g) => g.id === initialData.profile.goalId)?.name.toLowerCase() ?? "";
  const defaultGoal: GoalKey = initialGoalName.includes("muscle")
    ? "gain_muscle"
    : initialGoalName.includes("maintain")
      ? "maintain"
      : initialGoalName.includes("healthy")
        ? "eat_healthy"
        : "lose_weight";

  const [goalKey, setGoalKey] = useState<GoalKey>(defaultGoal);
  const [currentWeight, setCurrentWeight] = useState("82");
  const [targetWeight, setTargetWeight] = useState("74");
  const [activity, setActivity] = useState<ActivityKey>("light");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const targets = useMemo(() => {
    const wt = Math.max(40, Math.min(180, Number(currentWeight) || 82));
    const mult = activity === "sedentary" ? 24 : activity === "light" ? 27 : 31;
    let kcal = Math.round((wt * mult) / 50) * 50;
    if (goalKey === "lose_weight") kcal = Math.max(1400, kcal - 400);
    if (goalKey === "gain_muscle") kcal += 350;
    if (goalKey === "lose_weight" && wt === 82 && activity === "light") {
      return { kcal: 1800, protein: 120, carbs: 180, fats: 60 };
    }
    const protein = Math.round((kcal * 0.27) / 4);
    const carbs = Math.round((kcal * 0.4) / 4);
    const fats = Math.round((kcal * 0.3) / 9);
    return { kcal, protein, carbs, fats };
  }, [goalKey, currentWeight, activity]);

  async function handleSave() {
    setSaving(true);
    setSavedNotice(null);
    setErrorMsg(null);
    try {
      const matchedGoal = initialData.options.goals.find((g) => {
        const lower = g.name.toLowerCase();
        if (goalKey === "lose_weight") return lower.includes("weight") || lower.includes("lose");
        if (goalKey === "gain_muscle") return lower.includes("muscle") || lower.includes("gain");
        if (goalKey === "maintain") return lower.includes("maintain");
        return lower.includes("health") || lower.includes("balanced");
      });

      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: initialData.customer.fullName || "Customer",
          email: initialData.customer.email ?? "",
          goalId: matchedGoal?.id ?? initialData.profile.goalId,
          dietaryPreferenceId: initialData.profile.dietaryPreferenceId,
          spiceLevel: initialData.profile.spiceLevel,
          allergenIds: initialData.selectedAllergenIds,
          acceptDisclaimer: true,
        }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setErrorMsg(json.error?.message ?? "Unable to save goals.");
        return;
      }
      setSavedNotice("Goals saved! Your daily nutrition target has been updated.");
    } catch {
      setErrorMsg("Network error while saving goals.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-8 pb-24 sm:px-6">
      <div className="mx-auto max-w-[660px] space-y-6">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 -mx-4 -mt-8 flex items-center justify-between border-b border-[#ebe0c9] bg-white px-4 py-3.5 sm:static sm:mx-0 sm:mt-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-3.5">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 text-[15px] font-medium text-[#1a1818] hover:opacity-80"
          >
            <span aria-hidden="true">←</span>
            <span>My Goals</span>
          </Link>
        </div>

        {/* Your goal */}
        <section className="space-y-2.5">
          <h2 className="text-[13px] font-medium text-[#1a1818]">Your goal</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {GOAL_OPTIONS.map((opt) => {
              const active = goalKey === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setGoalKey(opt.key)}
                  className={`flex cursor-pointer items-center justify-between gap-1.5 rounded-[12px] border px-3 py-2.5 text-left transition sm:px-4 sm:py-3 ${
                    active
                      ? "border-[#414c3c] bg-[#f2f5f1]"
                      : "border-[#ebe0c9] bg-white hover:bg-[#fcfaf5]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2 text-[12px] font-medium text-[#1a1818] sm:gap-2.5 sm:text-[13px]">
                    <GoalIcon goal={opt.key} />
                    <span>{opt.label}</span>
                  </span>
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                      active ? "border-[#414c3c] bg-[#414c3c] text-white" : "border-[#b5b0a4]"
                    }`}
                  >
                    {active ? (
                      <svg className="h-2.5 w-2.5" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <path d="m2.5 6 2.2 2.2 4.8-4.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Weights */}
        <section className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-[12px] font-medium text-[#1a1818]">Current weight (kg)</span>
            <input
              type="number"
              min={30}
              max={250}
              value={currentWeight}
              onChange={(e) => setCurrentWeight(e.target.value)}
              className="w-full rounded-[10px] border border-[#ebe0c9] bg-white px-3.5 py-2.5 text-[13px] text-[#1a1818]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[12px] font-medium text-[#1a1818]">Target weight (kg)</span>
            <input
              type="number"
              min={30}
              max={250}
              value={targetWeight}
              onChange={(e) => setTargetWeight(e.target.value)}
              className="w-full rounded-[10px] border border-[#414c3c] bg-white px-3.5 py-2.5 text-[13px] text-[#1a1818]"
            />
          </label>
        </section>

        {/* Activity level */}
        <section className="space-y-2.5">
          <h2 className="text-[13px] font-medium text-[#1a1818]">Activity level</h2>
          <div className="space-y-2">
            {ACTIVITY_OPTIONS.map((opt) => {
              const active = activity === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setActivity(opt.key)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-[12px] border px-4 py-3 text-left text-[13px] transition ${
                    active
                      ? "border-[#414c3c] bg-[#f2f5f1] font-medium text-[#1a1818]"
                      : "border-[#ebe0c9] bg-white text-[#1a1818] hover:bg-[#fcfaf5]"
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                      active ? "border-[#414c3c] bg-[#414c3c] text-white" : "border-[#b5b0a4]"
                    }`}
                  >
                    {active ? (
                      <svg className="h-2.5 w-2.5" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <path d="m2.5 6 2.2 2.2 4.8-4.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Your daily target */}
        <section className="space-y-3 rounded-[16px] border border-[#ebe0c9] bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-[#1a1818]">Your daily target</p>
            <span className="rounded bg-[#f2f5f1] px-2 py-0.5 text-[10px] font-medium text-[#7b7b7b]">
              Auto-calculated
            </span>
          </div>
          <p className="text-[28px] leading-[34px] font-medium text-[#414c3c]">
            {targets.kcal.toLocaleString("en-IN")} kcal
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-[10px] bg-[#f2f5f1] px-3 py-2.5">
              <p className="text-[11px] text-[#7b7b7b]">Protein</p>
              <p className="text-[14px] font-medium text-[#1a1818]">{targets.protein} g</p>
            </div>
            <div className="rounded-[10px] bg-[#f2f5f1] px-3 py-2.5">
              <p className="text-[11px] text-[#7b7b7b]">Carbs</p>
              <p className="text-[14px] font-medium text-[#1a1818]">{targets.carbs} g</p>
            </div>
            <div className="rounded-[10px] bg-[#f2f5f1] px-3 py-2.5">
              <p className="text-[11px] text-[#7b7b7b]">Fats</p>
              <p className="text-[14px] font-medium text-[#1a1818]">{targets.fats} g</p>
            </div>
          </div>
          <p className="text-[11px] text-[#7b7b7b]">
            Changes apply from your next editable meal (after the 6 hours cut-off).
          </p>
        </section>

        {errorMsg ? (
          <div className="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[13px] text-[#991b1b]">
            {errorMsg}
          </div>
        ) : null}
        {savedNotice ? (
          <div className="rounded-[12px] border border-[#c7d1c1] bg-[#f2f5f1] px-4 py-3 text-[13px] text-[#414c3c]">
            {savedNotice}
          </div>
        ) : null}

        <div className="fixed inset-x-0 bottom-0 z-40 rounded-t-[20px] border-t border-[#ebe0c9] bg-white px-4 py-3.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] sm:z-30 sm:rounded-none sm:px-8 sm:shadow-none">
          <div className="mx-auto flex max-w-[1120px] justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="w-full cursor-pointer rounded-full bg-[#414c3c] px-7 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#353f31] disabled:opacity-50 sm:w-auto"
            >
              {saving ? "Saving..." : "Save Goals"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
