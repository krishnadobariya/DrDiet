"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import type { DashboardBundle } from "@/models/subscription.model";
import type { MealSummary } from "@/models/meal.model";
import { EmptyState, ErrorState } from "@/components/StateBlocks";
import { SuccessToast } from "@/components/SuccessToast";

interface DashboardViewProps {
  initialData: DashboardBundle;
  compatibleMeals: MealSummary[];
  initialSetupDismissed?: boolean;
}

function formatDayBadge(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  const day = parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const weekday = parsed.toLocaleDateString("en-US", { weekday: "long" });
  return `${day}, ${weekday}`;
}

function slotLabel(slot: string): { title: string; window: string } {
  switch (slot) {
    case "breakfast":
      return { title: "Breakfast", window: "6 AM - 9 AM" };
    case "snack":
      return { title: "Evening Snacks", window: "4 PM - 6 PM" };
    case "dinner":
      return { title: "Dinner", window: "7:30 PM - 9:30 PM" };
    default:
      return { title: "Lunch", window: "12 PM - 2 PM" };
  }
}

const TIME_WINDOWS = [
  "6:00 AM – 9:00 AM",
  "12:00 PM – 2:00 PM",
  "4:00 PM – 6:00 PM",
  "7:30 PM – 9:30 PM",
];

function subscribeStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("drdiet-setup-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("drdiet-setup-change", callback);
  };
}

function getDismissedSnapshot(): boolean {
  try {
    return window.localStorage.getItem("drdiet_setup_dismissed") === "1";
  } catch {
    return false;
  }
}

function getSetupTasksSnapshot(): string {
  try {
    return window.localStorage.getItem("drdiet_setup_tasks") ?? '["plan"]';
  } catch {
    return '["plan"]';
  }
}

export function DashboardView({
  initialData,
  compatibleMeals,
  initialSetupDismissed = false,
}: DashboardViewProps) {
  const [data, setData] = useState<DashboardBundle>(initialData);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    message: string;
    actionLabel?: "Undo" | "View";
    actionHref?: string;
  } | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const setupDismissedFromStore = useSyncExternalStore(
    subscribeStorage,
    getDismissedSnapshot,
    () => initialSetupDismissed
  );
  const setupDismissed = initialSetupDismissed || setupDismissedFromStore;

  useEffect(() => {
    if (setupDismissed && !initialSetupDismissed) {
      document.cookie = "drdiet_setup_dismissed=1; path=/; max-age=31536000; SameSite=Lax";
    }
  }, [setupDismissed, initialSetupDismissed]);
  const setupTasksRaw = useSyncExternalStore(
    subscribeStorage,
    getSetupTasksSnapshot,
    () => '["plan"]'
  );
  const completedSetupIds: string[] = (() => {
    try {
      const parsed = JSON.parse(setupTasksRaw) as unknown;
      return Array.isArray(parsed) ? (parsed as string[]) : ["plan"];
    } catch {
      return ["plan"];
    }
  })();

  function markSetupTask(id: string, toggle = false) {
    const exists = completedSetupIds.includes(id);
    const next = toggle
      ? exists
        ? completedSetupIds.filter((item) => item !== id)
        : [...completedSetupIds, id]
      : exists
        ? completedSetupIds
        : [...completedSetupIds, id];
    try {
      window.localStorage.setItem("drdiet_setup_tasks", JSON.stringify(next));
      window.dispatchEvent(new Event("drdiet-setup-change"));
    } catch {
      // ignore storage errors
    }
  }

  function dismissSetup() {
    try {
      document.cookie = "drdiet_setup_dismissed=1; path=/; max-age=31536000; SameSite=Lax";
      window.localStorage.setItem("drdiet_setup_dismissed", "1");
      window.dispatchEvent(new Event("drdiet-setup-change"));
    } catch {
      // ignore storage errors
    }
  }
  const [modalState, setModalState] = useState<{
    type: "edit" | "swap" | "reschedule" | "skip_confirm";
    orderId: string;
  } | null>(null);
  const [rescheduleWindow, setRescheduleWindow] = useState("12:00 PM – 2:00 PM");
  const [busyAction, setBusyAction] = useState(false);
  const [autoRenewConsent, setAutoRenewConsent] = useState(
    Boolean(initialData.subscription?.autoRenew)
  );

  const sub = data.subscription;
  const heroOrder = data.orders[0] ?? null;
  const heroSlot = slotLabel(heroOrder?.mealSlot ?? "lunch");
  const mealLookup = new Map(compatibleMeals.map((m) => [m.id, m]));
  const modalOrder = modalState
    ? data.orders.find((o) => o.id === modalState.orderId) ?? null
    : null;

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

    setNotice({
      message:
        action === "skip"
          ? "Meal skipped · plan extended"
          : action === "upgrade_request" || action === "downgrade_request"
            ? "Your plan change request was saved for review."
            : `Updated: ${action}`,
      actionLabel: action === "skip" ? "Undo" : undefined,
    });
    setModalState(null);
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
    setNotice({
      message: enable ? "Auto-renewal turned on with your consent." : "Auto-renewal turned off (manual renewal).",
    });
    await refresh();
  }

  async function handleSwapMeal(orderId: string, version: number, newMealId: string) {
    if (!newMealId) return;
    setBusyAction(true);
    setError(null);
    setNotice(null);

    try {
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
      setNotice({
        message: `Meal swapped to ${json.data.mealName}`,
        actionLabel: "Undo",
      });
      setModalState(null);
      await refresh();
    } finally {
      setBusyAction(false);
    }
  }

  if (!sub) {
    return (
      <main className="min-h-[calc(100vh-108px)] bg-[#f8f4ec] px-4 py-12">
        <div className="mx-auto max-w-[660px]">
          <EmptyState
            icon="meals"
            title="No meals scheduled"
            description="You have no meals planned for this week. Pick meals from the menu to get your deliveries started."
            action={
              <Link
                href="/plans"
                className="inline-block rounded-full bg-[#414c3c] px-6 py-2.5 text-[13px] font-medium text-white hover:bg-[#353f31]"
              >
                Plan My Meals →
              </Link>
            }
          />
        </div>
      </main>
    );
  }

  if (["expired", "completed", "cancelled"].includes(sub.status)) {
    const endFormatted = new Date(`${sub.endDate}T00:00:00`).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const daysCount = Math.max(
      1,
      Math.round(
        (new Date(`${sub.endDate}T00:00:00`).getTime() -
          new Date(`${sub.startDate}T00:00:00`).getTime()) /
          (1000 * 60 * 60 * 24)
      )
    );

    return (
      <main className="min-h-[calc(100vh-108px)] bg-[#f8f4ec] px-4 py-8 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-[660px] space-y-5">
          <h1 className="text-[26px] leading-[34px] font-medium text-[#1a1818] sm:text-[28px]">
            Hello!
          </h1>

          {/* Plan Ended Card */}
          <section className="space-y-3.5 rounded-[16px] bg-[#414c3c] p-5 text-white">
            <span className="inline-block rounded-full bg-[#e2e573] px-2.5 py-0.5 text-[11px] font-medium text-[#1a1818]">
              Plan ended
            </span>
            <div className="space-y-1">
              <h2 className="text-[20px] font-medium">
                Your {sub.bandName ?? "Weight Loss"} plan ended
              </h2>
              <p className="text-[12px] leading-[18px] text-[#f8f4ec]/90">
                Last delivery was on {endFormatted}. Renew now to keep your streak — your goals and preferences are saved.
              </p>
            </div>
            <Link
              href="/plans"
              className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#e2e573] py-2.5 text-[13px] font-medium text-[#1a1818] hover:opacity-90"
            >
              <span>Renew Plan</span>
              <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M3.5 7a4.5 4.5 0 0 1 7.7-3.1L12.5 5M12.5 2.5V5H10" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M12.5 9a4.5 4.5 0 0 1-7.7 3.1L3.5 11M3.5 13.5V11H6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          </section>

          {/* Your Last Plan Stats */}
          <section className="space-y-3 rounded-[16px] border border-[#ebe0c9] bg-white p-4">
            <h3 className="text-[13px] font-medium text-[#1a1818]">Your last plan</h3>
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-[10px] bg-[#f2f5f1] py-3">
                <p className="text-[16px] font-medium text-[#1a1818]">{daysCount}</p>
                <p className="text-[11px] text-[#7b7b7b]">Days</p>
              </div>
              <div className="rounded-[10px] bg-[#f2f5f1] py-3">
                <p className="text-[16px] font-medium text-[#1a1818]">{sub.mealsPurchased}</p>
                <p className="text-[11px] text-[#7b7b7b]">Meals</p>
              </div>
              <div className="rounded-[10px] bg-[#f2f5f1] py-3">
                <p className="text-[16px] font-medium text-[#1a1818]">-3.2 kg</p>
                <p className="text-[11px] text-[#7b7b7b]">Progress</p>
              </div>
            </div>
          </section>

          <Link
            href="/plans"
            className="inline-block text-[13px] font-medium text-[#414c3c] underline hover:opacity-80"
          >
            Choose a different plan
          </Link>
        </div>
      </main>
    );
  }

  if (sub.status === "paused") {
    const endFormatted = new Date(`${sub.endDate}T00:00:00`).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const nextOrder = data.orders[0];
    const nextOrderLabel = nextOrder
      ? new Date(`${nextOrder.serviceDate}T00:00:00`).toLocaleDateString("en-GB", {
          weekday: "short",
          day: "numeric",
          month: "short",
        })
      : null;

    return (
      <main className="min-h-[calc(100vh-108px)] bg-[#f8f4ec] px-4 py-8 sm:px-6 sm:py-10">
        <div className="mx-auto max-w-[660px] space-y-5">
          <h1 className="text-[26px] leading-[34px] font-medium text-[#1a1818] sm:text-[28px]">
            Hello!
          </h1>

          {error ? <ErrorState message={error} /> : null}
          {notice ? (
            <SuccessToast
              message={notice.message}
              actionLabel={notice.actionLabel}
              actionHref={notice.actionHref}
              onDismiss={() => setNotice(null)}
            />
          ) : null}

          {/* Plan Paused Card */}
          <section className="space-y-3.5 rounded-[16px] bg-[#fef3db] p-5">
            <div className="flex items-center gap-2 text-[14px] font-medium text-[#b45309]">
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <circle cx="8" cy="8" r="6" />
                <path d="M6.5 5.8v4.4M9.5 5.8v4.4" strokeLinecap="round" />
              </svg>
              <span>Plan paused</span>
            </div>
            <p className="text-[12px] leading-[18px] text-[#1a1818]">
              Deliveries are on hold. Your plan resumes on your next scheduled delivery and the end date moves to {endFormatted}.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleLifecycle("resume")}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#414c3c] py-2.5 text-[13px] font-medium text-white hover:bg-[#353f31] disabled:opacity-50"
              >
                <span>{busyAction ? "Resuming..." : "Resume Now"}</span>
                <span aria-hidden="true">▷</span>
              </button>
              <Link
                href="/profile/pause"
                className="flex items-center justify-center rounded-full border border-[#414c3c]/60 bg-white py-2.5 text-[13px] font-medium text-[#1a1818] hover:bg-[#fcfaf5]"
              >
                Edit Dates
              </Link>
            </div>
          </section>

          {/* First meal after pause */}
          <section className="space-y-1 rounded-[14px] border border-[#ebe0c9] bg-white p-4">
            <p className="text-[11px] text-[#7b7b7b]">First meal after pause</p>
            <p className="text-[14px] font-medium text-[#1a1818]">
              {nextOrder && nextOrderLabel
                ? `${nextOrderLabel} · Lunch · ${nextOrder.meal?.name ?? "Paneer Biryani"}`
                : "Resumes on your next scheduled delivery day"}
            </p>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-108px)] bg-[#f8f4ec] px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-[1056px] space-y-6">
        <h1 className="text-[26px] leading-[34px] font-medium text-[#414c3c] sm:text-[28px] sm:leading-[36px]">
          Hello!
        </h1>

        {error ? <ErrorState message={error} /> : null}
        {notice ? (
          <SuccessToast
            message={notice.message}
            actionLabel={notice.actionLabel}
            actionHref={notice.actionHref}
            onDismiss={() => setNotice(null)}
          />
        ) : null}

        {/* Today's Meal Hero Banner + Lime Status Strip (Figma 1696:157648) */}
        <section className="flex flex-col">
          <div
            style={{
              backgroundImage:
                "radial-gradient(ellipse at 103% 150%, #a6be9c 0%, #8da184 25%, #74856c 50%, #5a6854 75%, #414c3c 100%)",
            }}
            className="relative z-10 flex flex-col justify-between gap-4 overflow-hidden rounded-[18px] px-5 py-5 text-white sm:min-h-[144px] sm:flex-row sm:items-center sm:px-6"
          >
            <div className="z-10 space-y-3">
              <div className="space-y-1">
                <p className="text-[14px] font-normal text-[#e2e573]">
                  Today&apos;s {heroSlot.title} | {heroSlot.window}
                </p>
                <h2 className="text-[24px] leading-[32px] font-medium text-white sm:text-[28px] sm:leading-[36px]">
                  {heroOrder?.meal?.name ?? "Stuffed Paneer Capsicum"}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setManageOpen((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-[14px] font-medium text-[#414c3c] transition hover:bg-[#f8f4ec]"
              >
                <span>Manage Order</span>
                <span aria-hidden="true">›</span>
              </button>
            </div>

            {/* Mobile bag + bowl */}
            <div className="pointer-events-none relative h-[110px] w-full sm:hidden">
              <Image
                src="/images/dashboard-bag.png"
                alt="Dr Diet delivery bag"
                width={140}
                height={150}
                unoptimized
                className="absolute right-0 -bottom-6 h-[135px] w-[126px] object-contain"
              />
              <Image
                src="/images/dashboard-today-bowl.png"
                alt="Today's meal bowl"
                width={100}
                height={100}
                unoptimized
                className="absolute right-[72px] -bottom-6 h-[92px] w-[92px] object-contain"
              />
            </div>

            {/* Desktop bag + bowl matching Figma 1696:157673 & 1696:157683 */}
            <div className="pointer-events-none hidden sm:block">
              <Image
                src="/images/dashboard-bag.png"
                alt="Dr Diet delivery bag"
                width={309}
                height={332}
                unoptimized
                className="absolute top-[-16px] right-[12px] h-[220px] w-[205px] object-contain"
              />
              <Image
                src="/images/dashboard-today-bowl.png"
                alt="Today's meal bowl"
                width={148}
                height={148}
                unoptimized
                className="absolute right-[104px] bottom-[-34px] h-[136px] w-[136px] object-contain"
              />
            </div>
          </div>

          <div className="-mt-4 rounded-b-[20px] bg-[#e2e573] px-4 pt-6 pb-2.5 text-center text-[#414c3c] shadow-sm">
            <p className="text-[15px] font-medium">
              {heroOrder
                ? `Order ${heroOrder.status.replace("_", " ")}`
                : "Order not prepared yet"}
            </p>
            <p className="text-[13px] font-normal">
              {sub.mealsRemaining} meals left ·{" "}
              {sub.finalPaidPaise !== null ? "Paid" : "Pending"} · Renewal{" "}
              {sub.autoRenew ? "on" : "off"} · Separate delivery
            </p>
          </div>
        </section>

        {/* Manage Order Drawer (Pause/Resume, Renewal, Upgrade/Downgrade, Links) */}
        {/* First-Time Onboarding Checklist (Figma Dashboard / First Time) */}
        {sub.mealsPurchased === sub.mealsRemaining && !setupDismissed ? (
          <section className="space-y-3 rounded-[16px] border border-[#ebe0c9] bg-white p-4">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-medium text-[#1a1818]">
                Get set up · {completedSetupIds.length} of 4 done
              </p>
              <button
                type="button"
                onClick={dismissSetup}
                className="cursor-pointer text-[11px] text-[#7b7b7b] hover:text-[#1a1818]"
              >
                Dismiss
              </button>
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-[#ebe0c9]">
              <div
                className="h-full rounded-full bg-[#414c3c] transition-all"
                style={{ width: `${Math.round((completedSetupIds.length / 4) * 100)}%` }}
              />
            </div>
            <div className="divide-y divide-[#ebe0c9]">
              {[
                { id: "plan", label: "Choose your plan", href: null },
                { id: "address", label: "Set your delivery address", href: "/profile/addresses" },
                { id: "meals", label: "Review your first week's meals", href: "/my-meals" },
                { id: "weight", label: "Add your current weight", href: "/profile/goals" },
              ].map((task) => {
                const done = completedSetupIds.includes(task.id);
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between py-2.5 text-[13px]"
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        aria-label={`Mark ${task.label} as ${done ? "incomplete" : "complete"}`}
                        onClick={() => markSetupTask(task.id, true)}
                        className={`inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full border transition ${
                          done
                            ? "border-[#414c3c] text-[#414c3c]"
                            : "border-[#b5b0a4] hover:border-[#414c3c]"
                        }`}
                      >
                        {done ? (
                          <svg className="h-2.5 w-2.5" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                            <path d="m2.5 6 2.2 2.2 4.8-4.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        ) : null}
                      </button>
                      {task.href ? (
                        <Link
                          href={task.href}
                          onClick={() => markSetupTask(task.id)}
                          className={
                            done
                              ? "text-[#7b7b7b] line-through"
                              : "font-medium text-[#1a1818] hover:text-[#414c3c]"
                          }
                        >
                          {task.label}
                        </Link>
                      ) : (
                        <span className={done ? "text-[#7b7b7b]" : "font-medium text-[#1a1818]"}>
                          {task.label}
                        </span>
                      )}
                    </div>
                    {task.href ? (
                      <Link
                        href={task.href}
                        onClick={() => markSetupTask(task.id)}
                        className="text-[#7b7b7b] hover:text-[#1a1818]"
                        aria-hidden="true"
                      >
                        ›
                      </Link>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {manageOpen ? (
          <section className="space-y-4 rounded-[16px] border border-[#ebe0c9] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[18px] font-medium text-[#414c3c]">
                  Manage Subscription ({sub.bandName ?? "Active Plan"})
                </h2>
                <p className="text-xs text-[#7b7b7b]">
                  Status: <strong className="capitalize">{sub.status}</strong> · {sub.startDate} →{" "}
                  {sub.endDate}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {sub.status === "active" ? (
                  <button
                    type="button"
                    onClick={() => handleLifecycle("pause")}
                    className="cursor-pointer rounded-full border border-[#ebe0c9] px-3.5 py-1.5 text-xs font-medium text-[#414c3c] hover:bg-[#f8f4ec]"
                  >
                    Pause Plan
                  </button>
                ) : null}
                {sub.status === "paused" ? (
                  <button
                    type="button"
                    onClick={() => handleLifecycle("resume")}
                    className="cursor-pointer rounded-full bg-[#414c3c] px-3.5 py-1.5 text-xs font-medium text-white"
                  >
                    Resume Plan
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => handleLifecycle("upgrade_request")}
                  className="cursor-pointer rounded-full border border-[#ebe0c9] px-3.5 py-1.5 text-xs font-medium text-[#414c3c] hover:bg-[#f8f4ec]"
                >
                  Request Upgrade
                </button>
                <button
                  type="button"
                  onClick={() => handleLifecycle("downgrade_request")}
                  className="cursor-pointer rounded-full border border-[#ebe0c9] px-3.5 py-1.5 text-xs font-medium text-[#414c3c] hover:bg-[#f8f4ec]"
                >
                  Request Downgrade
                </button>
              </div>
            </div>

            <div className="rounded-[12px] bg-[#f8f4ec] p-4 text-sm text-[#414c3c]">
              <p className="font-medium">
                Renewal Mode: {sub.autoRenew ? "Automatic (Consented)" : "Manual Renewal (Default)"}
              </p>
              <label className="mt-2 flex items-center gap-2 text-xs text-[#5a6554]">
                <input
                  type="checkbox"
                  checked={autoRenewConsent}
                  onChange={(e) => setAutoRenewConsent(e.target.checked)}
                />
                I agree to automatic renewal at my plan rate when my meals end.
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleAutoRenewToggle(!sub.autoRenew)}
                  className="cursor-pointer rounded-full border border-[#414c3c] bg-white px-4 py-1.5 text-xs font-medium text-[#414c3c]"
                >
                  {sub.autoRenew ? "Switch to Manual Renewal" : "Turn On Auto-Renewal"}
                </button>
                <Link
                  href="/wallet"
                  className="rounded-full border border-[#ebe0c9] bg-white px-4 py-1.5 text-xs font-medium text-[#414c3c]"
                >
                  Wallet &amp; Cancel
                </Link>
                <Link
                  href="/profile"
                  className="rounded-full border border-[#ebe0c9] bg-white px-4 py-1.5 text-xs font-medium text-[#414c3c]"
                >
                  Profile &amp; Allergies
                </Link>
              </div>
            </div>
          </section>
        ) : null}

        {/* Upcoming Meals Grid (Figma 1696:157690) */}
        <section id="upcoming-meals" className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[24px] leading-[32px] font-medium text-[#414c3c] sm:text-[28px] sm:leading-[36px]">
              Upcoming Meals
            </h2>
            <Link
              href="/my-meals"
              className="inline-flex items-center gap-1.5 text-[15px] font-medium text-[#414c3c] transition hover:underline"
            >
              <span>View More</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>

          {data.orders.length === 0 ? (
            <EmptyState
              icon="meals"
              title="No meals scheduled"
              description="You have no meals planned for this week. Pick meals from the menu to get your deliveries started."
              action={
                <Link
                  href="/meals"
                  className="inline-block rounded-full bg-[#414c3c] px-6 py-2.5 text-[13px] font-medium text-white hover:bg-[#353f31]"
                >
                  Plan My Meals →
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2 lg:grid-cols-3">
              {data.orders.slice(0, 3).map((order) => {
                const mealInfo = order.meal ? mealLookup.get(order.meal.id) : undefined;
                const canModify = ["scheduled", "confirmed"].includes(order.status);
                const mealDetailHref = `/meals/${order.meal?.id ?? Array.from(mealLookup.keys())[0] ?? "22222222-2222-2222-2222-222222222201"}`;

                return (
                  <article
                    key={order.id}
                    className="flex flex-col gap-[12px] rounded-[12px] border border-[#ebe0c9] bg-white p-[12px]"
                  >
                    <Link
                      href={mealDetailHref}
                      className="relative block h-[153px] w-full overflow-hidden rounded-[8px] bg-[#f8f4ec]"
                    >
                      <Image
                        src="/images/dashboard-upcoming-meal.png"
                        alt={order.meal?.name ?? "Upcoming meal"}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                      <span className="absolute top-0 left-0 rounded-tl-[8px] rounded-br-[10px] bg-white px-[10px] py-[5px] text-[13px] leading-[18px] font-medium text-[#414c3c]">
                        {formatDayBadge(order.serviceDate)}
                      </span>
                    </Link>

                    <div className="space-y-[6px]">
                      <Link
                        href={mealDetailHref}
                        className="block hover:underline"
                      >
                        <h3 className="text-[22px] leading-[28px] font-medium text-[#1a1818]">
                          {order.meal?.name ?? "Egg Burrito Bowl"}
                        </h3>
                      </Link>
                      <div className="flex flex-wrap gap-[6px]">
                        <span className="rounded-[8px] bg-[#f2f5f1] px-[8px] py-[4px] text-[12px] font-medium text-[#414c3c]">
                          {mealInfo?.nutrition?.caloriesKcal
                            ? `${mealInfo.nutrition.caloriesKcal} kcal`
                            : "300-400 kcal"}
                        </span>
                        <span className="rounded-[8px] bg-[#f2f5f1] px-[8px] py-[4px] text-[12px] font-medium text-[#414c3c]">
                          {mealInfo?.nutrition?.proteinG
                            ? `${mealInfo.nutrition.proteinG} gm Protein`
                            : "42 gm Protein"}
                        </span>
                      </div>
                    </div>

                    <p className="text-[13px] leading-[18px] text-[#7b7b7b]">
                      Edit your meals up to 6 hours before dispatch.
                    </p>

                    {canModify ? (
                      <div className="mt-auto grid grid-cols-2 gap-[8px] pt-1">
                        <button
                          type="button"
                          onClick={() => setModalState({ type: "swap", orderId: order.id })}
                          className="flex cursor-pointer items-center justify-center gap-1 rounded-full bg-[#414c3c] py-2 text-[13px] font-medium text-white hover:bg-[#323b2e]"
                        >
                          <span>Swap Meal</span>
                          <span aria-hidden="true">↻</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setModalState({ type: "edit", orderId: order.id })}
                          className="flex cursor-pointer items-center justify-center gap-1 rounded-full border border-[#414c3c] bg-white py-2 text-[13px] font-medium text-[#414c3c] hover:bg-[#f2f5f1]"
                        >
                          <span>Edit Order</span>
                          <span aria-hidden="true">✎</span>
                        </button>
                      </div>
                    ) : (
                      <p className="mt-auto pt-1 text-xs font-medium capitalize text-[#7b7b7b]">
                        Status: {order.status.replace("_", " ")}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Modal 1: Edit Order (Figma 1696:157755) */}
      {modalState?.type === "edit" && modalOrder ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setModalState(null)}
        >
          <div
            className="relative w-full max-w-[380px] space-y-4 rounded-[20px] bg-white p-6 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close"
              onClick={() => setModalState(null)}
              className="absolute top-4 right-4 cursor-pointer text-sm text-[#7b7b7b] hover:text-[#414c3c]"
            >
              ✕
            </button>
            <div className="space-y-1">
              <h2 className="text-[24px] leading-[32px] font-medium text-[#414c3c]">Edit Order</h2>
              <p className="text-[13px] leading-[18px] text-[#7b7b7b]">
                Your delivery is scheduled to arrive on{" "}
                <strong className="font-medium text-[#414c3c]">
                  {formatDayBadge(modalOrder.serviceDate)}, {slotLabel(modalOrder.mealSlot).window}.
                </strong>
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setModalState({ type: "reschedule", orderId: modalOrder.id })}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#414c3c] py-2.5 text-[14px] font-medium text-[#414c3c] hover:bg-[#f2f5f1]"
              >
                <span>Reschedule</span>
                <span aria-hidden="true">📅</span>
              </button>
              <button
                type="button"
                onClick={() => setModalState({ type: "skip_confirm", orderId: modalOrder.id })}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#414c3c] py-2.5 text-[14px] font-medium text-[#414c3c] hover:bg-[#f2f5f1]"
              >
                <span>Skip This Meal</span>
                <span aria-hidden="true">⏭</span>
              </button>
              <button
                type="button"
                onClick={() => setModalState({ type: "swap", orderId: modalOrder.id })}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#414c3c] py-2.5 text-[14px] font-medium text-[#414c3c] hover:bg-[#f2f5f1]"
              >
                <span>Swap Meal</span>
                <span aria-hidden="true">↻</span>
              </button>
            </div>

            <p className="text-[12px] text-[#7b7b7b]">
              Edit your meals up to 6 hours before dispatch.
            </p>
          </div>
        </div>
      ) : null}

      {/* Skip Meal Confirm Modal (Figma Dashboard / Skip Meal Confirm) */}
      {modalState?.type === "skip_confirm" && modalOrder ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-[380px] space-y-4 rounded-[20px] bg-white p-6 text-center shadow-xl">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#e2e573] text-[#1a1818]">
              <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="14" height="13" rx="2" />
                <path d="M6.5 2.5v3M13.5 2.5v3M3 8h14M8.5 11.5l3 3m0-3-3 3" />
              </svg>
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[20px] font-medium text-[#1a1818]">Skip this meal?</h3>
              <p className="text-[13px] font-medium text-[#1a1818]">
                {modalOrder.meal?.name ?? "Egg Burrito Bowl"} · {formatDayBadge(modalOrder.serviceDate)}
              </p>
              <p className="text-[12px] text-[#7b7b7b]">
                It will be added to the end of your plan.
              </p>
            </div>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleLifecycle("skip", modalOrder.id)}
                className="w-full cursor-pointer rounded-full bg-[#414c3c] py-2.5 text-[14px] font-medium text-white transition hover:bg-[#353f31] disabled:opacity-50"
              >
                {busyAction ? "Skipping..." : "Yes, Skip Meal"}
              </button>
              <button
                type="button"
                onClick={() => setModalState(null)}
                className="w-full cursor-pointer rounded-full border border-[#414c3c]/40 bg-white py-2.5 text-[14px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
              >
                Keep Meal
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal 2: Swap Meal (Figma 1696:157890) */}
      {modalState?.type === "swap" && modalOrder ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setModalState(null)}
        >
          <div
            className="relative max-h-[85vh] w-full max-w-[660px] space-y-4 overflow-y-auto rounded-[20px] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="w-6" />
              <h2 className="text-[24px] leading-[32px] font-medium text-[#414c3c]">Swap Meal</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setModalState(null)}
                className="cursor-pointer text-sm text-[#7b7b7b] hover:text-[#414c3c]"
              >
                ✕
              </button>
            </div>

            {compatibleMeals.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#7b7b7b]">
                No compatible alternative meals available for your dietary profile.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {compatibleMeals.map((meal) => (
                  <div
                    key={meal.id}
                    className="flex flex-col gap-2.5 rounded-[14px] border border-[#ebe0c9] bg-white p-3"
                  >
                    <div className="relative h-[140px] w-full overflow-hidden rounded-[8px] bg-[#f8f4ec]">
                      <Image
                        src="/images/dashboard-upcoming-meal.png"
                        alt={meal.name}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                    <h3 className="text-[18px] leading-[24px] font-medium text-[#1a1818]">
                      {meal.name}
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="rounded-[8px] bg-[#f2f5f1] px-2 py-1 text-[11px] font-medium text-[#414c3c]">
                        {meal.nutrition?.caloriesKcal
                          ? `${meal.nutrition.caloriesKcal} kcal`
                          : "300-400 kcal"}
                      </span>
                      <span className="rounded-[8px] bg-[#f2f5f1] px-2 py-1 text-[11px] font-medium text-[#414c3c]">
                        {meal.nutrition?.proteinG
                          ? `${meal.nutrition.proteinG} gm Protein`
                          : "42 gm Protein"}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#7b7b7b]">
                      Edit your meals up to 6 hours before dispatch.
                    </p>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void handleSwapMeal(modalOrder.id, modalOrder.version, meal.id)}
                      className="mt-auto flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#414c3c] py-2 text-[13px] font-medium text-white hover:bg-[#323b2e] disabled:opacity-60"
                    >
                      <span>{busyAction ? "Swapping..." : "Swap With This Meal"}</span>
                      <span aria-hidden="true">↻</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            <p className="text-center text-[12px] text-[#7b7b7b]">
              Edit your meals up to 6 hours before dispatch.
            </p>
          </div>
        </div>
      ) : null}

      {/* Modal 3: Reschedule / 01 Sheet (Figma 1696:158073) */}
      {modalState?.type === "reschedule" && modalOrder ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setModalState(null)}
        >
          <div
            className="relative w-full max-w-[380px] space-y-4 rounded-[20px] bg-white p-6 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close"
              onClick={() => setModalState(null)}
              className="absolute top-4 right-4 cursor-pointer text-sm text-[#7b7b7b] hover:text-[#414c3c]"
            >
              ✕
            </button>
            <h2 className="text-[24px] leading-[32px] font-medium text-[#414c3c]">Reschedule</h2>

            <select
              value={rescheduleWindow}
              onChange={(e) => setRescheduleWindow(e.target.value)}
              className="w-full rounded-full border border-[#ebe0c9] bg-white px-4 py-2.5 text-[14px] text-[#414c3c] focus:border-[#414c3c] focus:outline-none"
            >
              {TIME_WINDOWS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setNotice({
                  message: `Delivery moved to ${rescheduleWindow}`,
                  actionLabel: "View",
                  actionHref: "/orders",
                });
                setModalState(null);
              }}
              className="w-full cursor-pointer rounded-full bg-[#414c3c] py-2.5 text-[14px] font-medium text-white hover:bg-[#323b2e]"
            >
              Save Time Window
            </button>

            <p className="text-[12px] text-[#7b7b7b]">
              Edit your meals up to 6 hours before dispatch.
            </p>
          </div>
        </div>
      ) : null}
    </main>
  );
}
