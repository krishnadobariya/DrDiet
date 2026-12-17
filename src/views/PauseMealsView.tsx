"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { DashboardBundle } from "@/models/subscription.model";

interface PauseMealsViewProps {
  dashboard: DashboardBundle;
}

interface DayOption {
  iso: string;
  dayShort: string;
  dayNum: string;
  orderId: string | null;
}

export function PauseMealsView({ dashboard }: PauseMealsViewProps) {
  const [mode, setMode] = useState<"skip" | "pause">("skip");
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [untilDate, setUntilDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 10);
    return d.toISOString().slice(0, 10);
  });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const dayOptions: DayOption[] = useMemo(() => {
    const ordersByDate = new Map(
      dashboard.orders
        .filter((o) => !["skipped", "cancelled", "delivered"].includes(o.status))
        .map((o) => [o.serviceDate, o.id])
    );

    const list: DayOption[] = [];
    const base = new Date();
    for (let i = 1; i <= 7; i += 1) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      list.push({
        iso,
        dayShort: d.toLocaleDateString("en-US", { weekday: "short" }),
        dayNum: String(d.getDate()),
        orderId: ordersByDate.get(iso) ?? null,
      });
    }
    return list;
  }, [dashboard.orders]);

  function toggleDate(iso: string) {
    setSelectedDates((prev) =>
      prev.includes(iso) ? prev.filter((d) => d !== iso) : [...prev, iso]
    );
  }

  async function handleSkipMeals() {
    if (selectedDates.length === 0) return;
    setBusy(true);
    setErrorMsg(null);
    setFeedback(null);

    try {
      const subId = dashboard.subscription?.id;
      const orderIdsToSkip = dayOptions
        .filter((d) => selectedDates.includes(d.iso) && d.orderId)
        .map((d) => d.orderId as string);

      if (subId && orderIdsToSkip.length > 0) {
        for (const orderId of orderIdsToSkip) {
          const res = await fetch(`/api/subscriptions/${subId}/lifecycle`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "skip", orderId }),
          });
          const json = (await res.json()) as { error?: { message?: string } | string };
          if (!res.ok) {
            const msg =
              typeof json.error === "string"
                ? json.error
                : json.error?.message ?? "Unable to skip selected meal.";
            throw new Error(msg);
          }
        }
      }

      setFeedback(
        orderIdsToSkip.length > 0
          ? `${orderIdsToSkip.length} meal(s) skipped and added to the end of your plan.`
          : `${selectedDates.length} day(s) marked to skip. Meals are added to the end of your plan.`
      );
      setSelectedDates([]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to skip meals.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePausePlan() {
    if (!dashboard.subscription?.id) {
      setErrorMsg("No active subscription found to pause.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/subscriptions/${dashboard.subscription.id}/lifecycle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pause", startDate: fromDate, endDate: untilDate }),
      });
      const json = (await res.json()) as { error?: { message?: string } | string };
      if (!res.ok) {
        const msg =
          typeof json.error === "string"
            ? json.error
            : json.error?.message ?? "Unable to pause subscription.";
        throw new Error(msg);
      }
      setFeedback(`Plan paused from ${fromDate} until ${untilDate}. Go to Home to view.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to pause plan.");
    } finally {
      setBusy(false);
    }
  }

  const selectedLabels = dayOptions
    .filter((d) => selectedDates.includes(d.iso))
    .map((d) => `${d.dayShort} ${d.dayNum} · Lunch`);

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-8 pb-24 sm:px-6">
      <div className="mx-auto max-w-[660px] space-y-5">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 -mx-4 -mt-8 flex items-center justify-between border-b border-[#ebe0c9] bg-white px-4 py-3.5 shadow-xs sm:static sm:mx-0 sm:mt-0 sm:rounded-[12px] sm:border-0 sm:py-3">
          <Link
            href="/profile"
            className="flex items-center gap-2 text-[15px] font-medium text-[#1a1818] hover:opacity-80"
          >
            <span aria-hidden="true">←</span>
            <span>Pause / Skip Meals</span>
          </Link>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 rounded-full border border-[#ebe0c9] bg-white p-1">
          <button
            type="button"
            onClick={() => setMode("skip")}
            className={`cursor-pointer rounded-full py-2 text-[13px] font-medium transition ${
              mode === "skip" ? "bg-[#414c3c] text-white" : "text-[#7b7b7b]"
            }`}
          >
            Skip days
          </button>
          <button
            type="button"
            onClick={() => setMode("pause")}
            className={`cursor-pointer rounded-full py-2 text-[13px] font-medium transition ${
              mode === "pause" ? "bg-[#414c3c] text-white" : "text-[#7b7b7b]"
            }`}
          >
            Pause plan
          </button>
        </div>

        {mode === "skip" ? (
          <div className="space-y-4">
            <p className="text-[13px] font-medium text-[#1a1818]">Select days to skip</p>
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {dayOptions.map((d) => {
                const selected = selectedDates.includes(d.iso);
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => toggleDate(d.iso)}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-full border py-3 transition ${
                      selected
                        ? "border-[#414c3c] bg-[#414c3c] text-white"
                        : "border-[#ebe0c9] bg-white text-[#1a1818] hover:border-[#414c3c]/50"
                    }`}
                  >
                    <span className={`text-[10px] ${selected ? "text-[#f8f4ec]" : "text-[#7b7b7b]"}`}>
                      {d.dayShort}
                    </span>
                    <span className="mt-0.5 text-[15px] font-medium">{d.dayNum}</span>
                    <span
                      className={`mt-1 h-1.5 w-1.5 rounded-full ${
                        selected ? "bg-[#e2e573]" : "bg-[#d8d3c8]"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="rounded-[12px] border border-[#ebe0c9] bg-white px-4 py-3">
              <p className="text-[13px] font-medium text-[#1a1818]">
                {selectedDates.length} {selectedDates.length === 1 ? "meal" : "meals"} selected
              </p>
              <p className="mt-0.5 text-[12px] text-[#7b7b7b]">
                {selectedLabels.length > 0 ? selectedLabels.join(", ") : "Tap any day above to skip."}
              </p>
            </div>

            <div className="flex items-start gap-2.5 rounded-[12px] bg-[#f2f5f1] px-4 py-3 text-[12px] text-[#414c3c]">
              <svg className="mt-0.5 h-4 w-4 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <circle cx="8" cy="8" r="6" />
                <path d="M8 7v4M8 5h.01" strokeLinecap="round" />
              </svg>
              <span>
                Skipped meals are added to the end of your plan. Skip up to 6 hours before dispatch.
              </span>
            </div>

            <div className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white p-4">
              <p className="text-[13px] font-medium text-[#1a1818]">Or pause your plan</p>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-[11px] text-[#7b7b7b]">
                  <span>From</span>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="w-full rounded-[10px] border border-[#ebe0c9] bg-white px-3 py-2 text-[13px] text-[#1a1818]"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-[#7b7b7b]">
                  <span>Until</span>
                  <input
                    type="date"
                    value={untilDate}
                    onChange={(e) => setUntilDate(e.target.value)}
                    className="w-full rounded-[10px] border border-[#ebe0c9] bg-white px-3 py-2 text-[13px] text-[#1a1818]"
                  />
                </label>
              </div>
              <p className="text-[11px] text-[#7b7b7b]">
                Plan resumes automatically after the selected end date.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4 rounded-[14px] border border-[#ebe0c9] bg-white p-4">
            <p className="text-[14px] font-medium text-[#1a1818]">Pause your subscription</p>
            <div className="grid grid-cols-2 gap-3">
              <label className="min-w-0 space-y-1 text-[11px] text-[#7b7b7b]">
                <span>From</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full min-w-0 rounded-[10px] border border-[#ebe0c9] bg-white px-2.5 py-2 text-[13px] text-[#1a1818] sm:px-3"
                />
              </label>
              <label className="min-w-0 space-y-1 text-[11px] text-[#7b7b7b]">
                <span>Until</span>
                <input
                  type="date"
                  value={untilDate}
                  onChange={(e) => setUntilDate(e.target.value)}
                  className="w-full min-w-0 rounded-[10px] border border-[#ebe0c9] bg-white px-2.5 py-2 text-[13px] text-[#1a1818] sm:px-3"
                />
              </label>
            </div>
          </div>
        )}

        {errorMsg ? (
          <div className="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[13px] text-[#991b1b]">
            {errorMsg}
          </div>
        ) : null}
        {feedback ? (
          <div className="rounded-[12px] border border-[#c7d1c1] bg-[#f2f5f1] px-4 py-3 text-[13px] text-[#414c3c]">
            {feedback}
          </div>
        ) : null}

        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#ebe0c9] bg-white px-4 py-3.5 sm:z-30 sm:px-8">
          <div className="mx-auto flex max-w-[1120px] justify-end">
            {mode === "skip" ? (
              <button
                type="button"
                disabled={busy || selectedDates.length === 0}
                onClick={handleSkipMeals}
                className="w-full cursor-pointer rounded-full bg-[#414c3c] px-7 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#353f31] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {busy ? "Skipping..." : `Skip ${selectedDates.length} ${selectedDates.length === 1 ? "Meal" : "Meals"}`}
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handlePausePlan}
                className="w-full cursor-pointer rounded-full bg-[#414c3c] px-7 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#353f31] disabled:opacity-50 sm:w-auto"
              >
                {busy ? "Pausing..." : "Pause Plan"}
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
