"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { DashboardBundle } from "@/models/subscription.model";
import type { MealSummary } from "@/models/meal.model";
import { EmptyState, ErrorState } from "@/components/StateBlocks";
import { SuccessToast } from "@/components/SuccessToast";

interface MyMealsViewProps {
  initialData: DashboardBundle;
  compatibleMeals: MealSummary[];
}

const TIME_WINDOWS = [
  "6:00 AM – 9:00 AM",
  "12:00 PM – 2:00 PM",
  "4:00 PM – 6:00 PM",
  "7:30 PM – 9:30 PM",
];

function formatDayBadge(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  const day = parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const weekday = parsed.toLocaleDateString("en-US", { weekday: "long" });
  return `${day}, ${weekday}`;
}

function formatDateChip(isoDate: string): { dow: string; day: string; month: string } {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return { dow: "", day: isoDate, month: "" };
  return {
    dow: parsed.toLocaleDateString("en-US", { weekday: "short" }),
    day: parsed.toLocaleDateString("en-GB", { day: "numeric" }),
    month: parsed.toLocaleDateString("en-GB", { month: "short" }),
  };
}

function slotWindow(slot: string): string {
  switch (slot) {
    case "breakfast":
      return "6:00 AM – 9:00 AM";
    case "snack":
      return "4:00 PM – 6:00 PM";
    case "dinner":
      return "7:30 PM – 9:30 PM";
    default:
      return "12:00 PM – 2:00 PM";
  }
}

export function MyMealsView({ initialData, compatibleMeals }: MyMealsViewProps) {
  const [data, setData] = useState<DashboardBundle>(initialData);
  const [selectedDate, setSelectedDate] = useState<string>("ALL");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    message: string;
    actionLabel?: "Undo" | "View";
    actionHref?: string;
  } | null>(null);
  const [modalState, setModalState] = useState<{
    type: "edit" | "swap" | "reschedule" | "skip_confirm";
    orderId: string;
  } | null>(null);
  const [rescheduleWindow, setRescheduleWindow] = useState("12:00 PM – 2:00 PM");
  const [busyAction, setBusyAction] = useState(false);

  const sub = data.subscription;
  const uniqueDates = Array.from(new Set(data.orders.map((o) => o.serviceDate)));
  const visibleOrders =
    selectedDate === "ALL"
      ? data.orders
      : data.orders.filter((o) => o.serviceDate === selectedDate);
  const mealLookup = new Map(compatibleMeals.map((m) => [m.id, m]));
  const modalOrder = modalState
    ? data.orders.find((o) => o.id === modalState.orderId) ?? null
    : null;

  async function refresh() {
    const res = await fetch("/api/dashboard").then((r) => r.json());
    if (res.ok) setData(res.data);
  }

  async function handleSkipOrder(orderId: string) {
    if (!sub) return;
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/subscriptions/${sub.id}/lifecycle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "skip", orderId }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message ?? "Could not skip meal.");
      return;
    }
    const creditedPaise = (json.data?.creditedPaise as number | undefined) ?? 0;
    const creditedRupees = Math.round(creditedPaise / 100);
    setNotice({
      message:
        creditedRupees > 0
          ? `Meal skipped · ₹${creditedRupees} credited to your wallet`
          : "Meal skipped · added to the end of your plan",
      actionLabel: creditedRupees > 0 ? "View" : "Undo",
      actionHref: creditedRupees > 0 ? "/wallet" : undefined,
    });
    setModalState(null);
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

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-1 pb-28 sm:px-6 sm:pt-2 sm:pb-10">
      <div className="mx-auto max-w-[1056px] space-y-5">
        <h1 className="hidden text-[26px] leading-[34px] font-medium text-[#414c3c] sm:block sm:text-[28px] sm:leading-[36px]">
          Upcoming Meals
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

        {/* Date Pill Strip matching Figma My Meals */}
        {uniqueDates.length > 0 ? (
          <div className="border-b border-[#ebe0c9] pb-4">
            <div className="-mx-4 flex flex-nowrap items-center gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:gap-3 sm:overflow-visible sm:px-0 sm:pb-0">
              <button
                type="button"
                onClick={() => setSelectedDate("ALL")}
                className={`flex h-[68px] w-[52px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-full border text-[13px] font-medium transition ${
                  selectedDate === "ALL"
                    ? "border-[#414c3c] bg-[#414c3c] text-white"
                    : "border-[#ebe0c9] bg-white text-[#414c3c] hover:border-[#414c3c]"
                }`}
              >
                <span>All</span>
              </button>
              {uniqueDates.map((d) => {
                const chip = formatDateChip(d);
                const active = selectedDate === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDate(d)}
                    className={`flex h-[68px] w-[52px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-full border leading-tight transition ${
                      active
                        ? "border-[#414c3c] bg-[#414c3c] text-white"
                        : "border-[#ebe0c9] bg-white text-[#414c3c] hover:border-[#414c3c]"
                    }`}
                  >
                    <span className="text-[11px] opacity-85">{chip.dow}</span>
                    <span className="text-[16px] font-semibold">{chip.day}</span>
                    <span className="text-[11px] opacity-85">{chip.month}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <h2 className="text-[22px] leading-[28px] font-medium text-[#414c3c] sm:hidden">
          Upcoming Meals
        </h2>

        {visibleOrders.length === 0 ? (
          <EmptyState
            icon="meals"
            title="No meals scheduled"
            description="You have no meals planned for this week. Pick meals from the menu to get your deliveries started."
            action={
              <Link
                href="/meals"
                className="inline-flex w-full items-center justify-center rounded-full bg-[#414c3c] px-6 py-2.5 text-[13px] font-medium text-white hover:bg-[#353f31] sm:w-auto"
              >
                Plan My Meals →
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2 lg:grid-cols-3">
            {visibleOrders.map((order, orderIndex) => {
              const mealInfo = order.meal ? mealLookup.get(order.meal.id) : undefined;
              const canModify = ["scheduled", "confirmed"].includes(order.status);
              const mealDetailHref = `/meals/${mealInfo?.slug ?? compatibleMeals[0]?.slug ?? "herb-grilled-paneer-quinoa-bowl"}`;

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
                      src={mealInfo?.imageUrls[0] ?? "/images/dashboard-upcoming-meal.png"}
                      alt={order.meal?.name ?? "Upcoming meal"}
                      fill
                      loading={orderIndex < 3 ? "eager" : undefined}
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
                      <h2 className="text-[22px] leading-[28px] font-medium text-[#1a1818]">
                        {order.meal?.name ?? "Scheduled Meal"}
                      </h2>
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
      </div>

      {/* Edit Order Modal */}
      {modalState?.type === "edit" && modalOrder ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={() => setModalState(null)}
        >
          <div
            className="relative w-full max-w-none space-y-4 rounded-t-[24px] rounded-b-none bg-white px-5 pt-3 pb-7 text-center shadow-xl sm:max-w-[380px] sm:rounded-[20px] sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div aria-hidden="true" className="mx-auto mb-1 h-1 w-10 rounded-full bg-[#d6d3cb] sm:hidden" />
            <button
              type="button"
              aria-label="Close"
              onClick={() => setModalState(null)}
              className="absolute top-4 right-4 hidden cursor-pointer text-sm text-[#7b7b7b] hover:text-[#414c3c] sm:block"
            >
              ✕
            </button>
            <div className="space-y-1">
              <h2 className="text-[24px] leading-[32px] font-medium text-[#414c3c]">Edit Order</h2>
              <p className="text-[13px] leading-[18px] text-[#7b7b7b]">
                Your delivery is scheduled to arrive on{" "}
                <strong className="font-medium text-[#414c3c]">
                  {formatDayBadge(modalOrder.serviceDate)}, {slotWindow(modalOrder.mealSlot)}.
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
                {modalOrder.meal?.name ?? "Scheduled Meal"} · {formatDayBadge(modalOrder.serviceDate)}
              </p>
              <p className="text-[12px] text-[#7b7b7b]">
                It will be added to the end of your plan.
              </p>
            </div>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleSkipOrder(modalOrder.id)}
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

      {/* Swap Meal Modal */}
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {compatibleMeals.map((meal) => (
                <div
                  key={meal.id}
                  className="flex flex-col gap-2.5 rounded-[14px] border border-[#ebe0c9] bg-white p-3"
                >
                  <div className="relative h-[140px] w-full overflow-hidden rounded-[8px] bg-[#f8f4ec]">
                    <Image
                      src={meal.imageUrls[0] ?? "/images/dashboard-upcoming-meal.png"}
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
            <p className="text-center text-[12px] text-[#7b7b7b]">
              Edit your meals up to 6 hours before dispatch.
            </p>
          </div>
        </div>
      ) : null}

      {/* Reschedule Modal */}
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
            <LuxurySelect
              value={rescheduleWindow}
              onChange={(e) => setRescheduleWindow(e.target.value)}
              className="w-full rounded-full border border-[#ebe0c9] bg-white px-4 py-2.5 text-[14px] text-[#414c3c] focus:border-[#414c3c] focus:outline-none"
            >
              {TIME_WINDOWS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </LuxurySelect>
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
