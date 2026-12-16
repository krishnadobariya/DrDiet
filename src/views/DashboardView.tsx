"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { DashboardBundle } from "@/models/subscription.model";
import type { MealSummary } from "@/models/meal.model";
import { formatPaiseInr } from "@/lib/money";
import { EmptyState, ErrorState } from "@/components/StateBlocks";

interface DashboardViewProps {
  initialData: DashboardBundle;
  compatibleMeals: MealSummary[];
}

export function DashboardView({ initialData, compatibleMeals }: DashboardViewProps) {
  const [data, setData] = useState<DashboardBundle>(initialData);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [autoRenewConsent, setAutoRenewConsent] = useState(
    Boolean(initialData.subscription?.autoRenew)
  );
  const [swapSelection, setSwapSelection] = useState<Record<string, string>>({});

  const sub = data.subscription;

  async function refresh() {
    const res = await fetch("/api/dashboard").then((r) => r.json());
    if (res.ok) setData(res.data);
  }

  async function handleLifecycle(
    action: "pause" | "resume" | "skip" | "upgrade_request" | "downgrade_request",
    orderId?: string
  ) {
    if (!sub) return;
    setError(null);
    setNotice(null);

    const res = await fetch(`/api/subscriptions/${sub.id}/lifecycle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, orderId }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message ?? "Could not update subscription.");
      return;
    }

    setNotice(
      action === "upgrade_request" || action === "downgrade_request"
        ? "Your plan change request was saved for review."
        : `Updated: ${action}`
    );
    await refresh();
  }

  async function handleAutoRenewToggle(enable: boolean) {
    if (!sub) return;
    setError(null);
    setNotice(null);

    const res = await fetch(`/api/subscriptions/${sub.id}/auto-renew`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ autoRenew: enable, explicitConsent: autoRenewConsent || !enable }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message ?? "Could not update renewal setting.");
      return;
    }
    setNotice(enable ? "Auto-renewal turned on with your consent." : "Auto-renewal turned off (manual renewal).");
    await refresh();
  }

  async function handleSwapMeal(orderId: string, version: number) {
    const newMealId = swapSelection[orderId];
    if (!newMealId) return;
    setError(null);
    setNotice(null);

    const res = await fetch(`/api/orders/${orderId}/swap`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newMealId, expectedVersion: version }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message ?? "Could not swap meal.");
      return;
    }
    setNotice(`Meal updated to ${json.data.mealName}.`);
    await refresh();
  }

  if (!sub) {
    return (
      <EmptyState
        title="No active meal plan yet"
        description="Build your custom meal subscription to see your weekly planner and deliveries here."
        action={
          <Link
            href="/plans"
            className="inline-block rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white"
          >
            Build a Meal Plan →
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">My Subscription &amp; Planner</h1>
        <div className="flex gap-2">
          <Link href="/wallet" className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-sm">
            Wallet &amp; Cancel
          </Link>
          <Link href="/profile" className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-sm">
            Profile &amp; Allergies
          </Link>
          <Link href="/meals" className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-sm">
            Menu
          </Link>
        </div>
      </div>

      {error ? <ErrorState message={error} /> : null}
      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          {notice}
        </div>
      ) : null}

      <section className="grid gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:grid-cols-4">
        <div>
          <p className="text-xs text-[var(--text-secondary)]">Plan Status</p>
          <p className="mt-1 text-base font-bold capitalize">{sub.status}</p>
          <p className="text-xs text-[var(--text-secondary)]">{sub.bandName ?? "Active Plan"}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-secondary)]">Meals Remaining</p>
          <p className="mt-1 text-base font-bold">
            {sub.mealsRemaining} / {sub.mealsPurchased}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-secondary)]">Schedule Window</p>
          <p className="mt-1 text-sm font-semibold">
            {sub.startDate} → {sub.endDate}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-secondary)]">Paid Amount</p>
          <p className="mt-1 text-base font-bold">
            {sub.finalPaidPaise !== null ? formatPaiseInr(sub.finalPaidPaise) : "—"}
          </p>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Plan Controls (DEMO Limits)</h2>
          <div className="flex flex-wrap gap-2">
            {sub.status === "active" ? (
              <button
                type="button"
                onClick={() => handleLifecycle("pause")}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold"
              >
                Pause Plan
              </button>
            ) : null}
            {sub.status === "paused" ? (
              <button
                type="button"
                onClick={() => handleLifecycle("resume")}
                className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Resume Plan
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => handleLifecycle("upgrade_request")}
              className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold"
            >
              Request Upgrade
            </button>
            <button
              type="button"
              onClick={() => handleLifecycle("downgrade_request")}
              className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold"
            >
              Request Downgrade
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-[var(--bg-muted)] p-4 text-sm">
          <p className="font-semibold">
            Renewal Mode: {sub.autoRenew ? "Automatic (Consented)" : "Manual Renewal (Default)"}
          </p>
          <label className="mt-2 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={autoRenewConsent}
              onChange={(e) => setAutoRenewConsent(e.target.checked)}
            />
            I agree to automatic renewal at my plan rate when my meals end.
          </label>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => handleAutoRenewToggle(!sub.autoRenew)}
              className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-1 text-xs font-semibold"
            >
              {sub.autoRenew ? "Switch to Manual Renewal" : "Turn On Auto-Renewal"}
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="text-lg font-semibold">Weekly Meal Planner</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          You can swap or skip meals up to 6 hours before dispatch time.
        </p>

        {data.orders.length === 0 ? (
          <EmptyState
            title="No daily meal orders generated yet"
            description="Your scheduled meals will appear here once daily orders are generated for your delivery dates."
          />
        ) : (
          <div className="space-y-3">
            {data.orders.map((order) => (
              <div
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-sm"
              >
                <div>
                  <p className="font-semibold">
                    {order.serviceDate} · <span className="capitalize">{order.mealSlot}</span>
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {order.meal?.name ?? "Default meal"} · Status:{" "}
                    <strong className="capitalize">{order.status}</strong>
                  </p>
                </div>

                {["scheduled", "confirmed"].includes(order.status) ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={swapSelection[order.id] ?? ""}
                      onChange={(e) =>
                        setSwapSelection((prev) => ({ ...prev, [order.id]: e.target.value }))
                      }
                      className="rounded-lg border border-[var(--border-subtle)] bg-white px-2 py-1 text-xs"
                    >
                      <option value="">Swap meal...</option>
                      {compatibleMeals.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleSwapMeal(order.id, order.version)}
                      className="rounded-lg bg-[var(--accent-primary)] px-3 py-1 text-xs font-semibold text-white"
                    >
                      Save Swap
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLifecycle("skip", order.id)}
                      className="rounded-lg border border-[var(--border-subtle)] px-3 py-1 text-xs"
                    >
                      Skip
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
