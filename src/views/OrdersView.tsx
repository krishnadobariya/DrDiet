"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { DashboardBundle } from "@/models/subscription.model";
import { EmptyState } from "@/components/StateBlocks";

interface OrdersViewProps {
  initialData: DashboardBundle;
  initialRatings?: Record<string, number>;
}

function formatShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function getMealImage(name?: string | null): string {
  const lower = (name ?? "").toLowerCase();
  if (lower.includes("burrito") || lower.includes("mexican") || lower.includes("taco")) {
    return "/images/cuisine-mexican.png";
  }
  if (lower.includes("biryani") || lower.includes("tikka") || lower.includes("indian")) {
    return "/images/cuisine-indian.png";
  }
  if (lower.includes("paneer") || lower.includes("salad") || lower.includes("mediterranean")) {
    return "/images/dashboard-today-bowl.png";
  }
  if (lower.includes("thai")) return "/images/cuisine-thai.png";
  if (lower.includes("italian") || lower.includes("pasta")) return "/images/cuisine-italian.png";
  return "/images/dashboard-upcoming-meal.png";
}

function slotWindow(slot: string): string {
  switch (slot) {
    case "breakfast":
      return "6 AM - 9 AM";
    case "snack":
      return "4 PM - 6 PM";
    case "dinner":
      return "7:30 PM - 9:30 PM";
    default:
      return "12 PM - 2 PM";
  }
}

function getOrderProgress(status: string): { step: number; message: string } {
  switch (status) {
    case "delivered":
      return { step: 4, message: "Your meal has been delivered." };
    case "dispatched":
      return { step: 3, message: "Your Food is out for delivery." };
    case "prepared":
      return { step: 2, message: "Your meal is packed and ready for pickup." };
    case "in_preparation":
    case "locked":
      return { step: 1, message: "Your meal is being freshly prepared." };
    case "skipped":
      return { step: 0, message: "This meal was skipped." };
    case "cancelled":
      return { step: 0, message: "This order was cancelled." };
    case "failed_delivery":
      return { step: 3, message: "Delivery attempt failed. Support will assist you." };
    default:
      return { step: 1, message: "Order scheduled · Kitchen will prepare before dispatch." };
  }
}

function StepIcon({ index }: { index: number }) {
  if (index === 0) {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 11h14a2 2 0 0 1 2 2v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-4z" />
        <path d="M17 11h4" />
        <path d="M7 6v2M11 5v3" />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 7h12l1 13H5L6 7z" />
        <path d="M9 7V5a3 3 0 0 1 6 0v2" />
      </svg>
    );
  }
  if (index === 2) {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="5.5" cy="17.5" r="2.5" />
        <circle cx="17.5" cy="17.5" r="2.5" />
        <path d="M15 6h3l2 5h-5V6zM3 15h8l3-5H7" />
      </svg>
    );
  }
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9.5z" />
      <path d="M9 21V13h6v8" />
    </svg>
  );
}

const DEMO_PAST_ORDERS: Array<{
  id: string;
  mealName: string;
  status: "delivered" | "skipped";
  dateText: string;
  orderCode: string;
  weekGroup: "this_week" | "last_week";
  initialRating: number;
  showRateButton?: boolean;
}> = [
  {
    id: "demo-past-1",
    mealName: "Egg Burrito Bowl",
    status: "delivered",
    dateText: "10 Jan, 1:12 PM",
    orderCode: "#DD21441398",
    weekGroup: "this_week",
    initialRating: 0,
    showRateButton: true,
  },
  {
    id: "demo-past-2",
    mealName: "Stuffed Paneer",
    status: "delivered",
    dateText: "9 Jan, 12:48 PM",
    orderCode: "#DD21441377",
    weekGroup: "this_week",
    initialRating: 0,
  },
  {
    id: "demo-past-3",
    mealName: "Paneer Biryani",
    status: "delivered",
    dateText: "3 Jan, 1:05 PM",
    orderCode: "#DD21441302",
    weekGroup: "last_week",
    initialRating: 4,
  },
  {
    id: "demo-past-4",
    mealName: "Egg Burrito Bowl",
    status: "skipped",
    dateText: "2 Jan",
    orderCode: "#DD21441288",
    weekGroup: "last_week",
    initialRating: 0,
  },
];

export function OrdersView({ initialData, initialRatings = {} }: OrdersViewProps) {
  const [activeTab, setActiveTab] = useState<"regular" | "past">("regular");
  const [ratings, setRatings] = useState<Record<string, number>>(initialRatings);
  const [rateModalTarget, setRateModalTarget] = useState<{
    id: string;
    mealName: string;
    dateText: string;
    mealId?: string | null;
  } | null>(null);
  const [draftStars, setDraftStars] = useState(4);
  const [draftTags, setDraftTags] = useState<string[]>(["Good portion"]);
  const [draftComment, setDraftComment] = useState("");
  const [submittingRating, setSubmittingRating] = useState(false);
  const activeOrders = initialData.orders.filter(
    (o) => !["delivered", "skipped", "cancelled"].includes(o.status)
  );
  const pastOrders = initialData.orders.filter((o) =>
    ["delivered", "skipped", "cancelled", "failed_delivery"].includes(o.status)
  );

  const nowMs = new Date().getTime();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const thisWeekOrders = pastOrders.filter((o) => {
    const t = new Date(`${o.serviceDate}T00:00:00`).getTime();
    return Number.isNaN(t) || nowMs - t <= sevenDaysMs;
  });
  const lastWeekOrders = pastOrders.filter((o) => {
    const t = new Date(`${o.serviceDate}T00:00:00`).getTime();
    return !Number.isNaN(t) && nowMs - t > sevenDaysMs;
  });

  const hasRealDelivered = pastOrders.some((o) => o.status === "delivered");
  const fallbackOrderId = initialData.orders[0]?.id ?? "";

  function openRateModal(
    id: string,
    mealName: string,
    dateText: string,
    existingStars = 4,
    mealId?: string | null
  ) {
    setDraftStars(existingStars > 0 ? existingStars : 4);
    setDraftTags(["Good portion"]);
    setDraftComment("");
    setRateModalTarget({ id, mealName, dateText, mealId });
  }

  async function handleSubmitRating() {
    if (!rateModalTarget) return;
    const target = rateModalTarget;
    if (!target.id.startsWith("demo-")) {
      setSubmittingRating(true);
      try {
        await fetch(`/api/orders/${target.id}/rate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            stars: draftStars,
            tags: draftTags,
            comment: draftComment.trim() || undefined,
            mealId: target.mealId ?? null,
          }),
        });
      } finally {
        setSubmittingRating(false);
      }
    }
    setRatings((prev) => ({ ...prev, [target.id]: draftStars }));
    setRateModalTarget(null);
  }

  function renderDemoPastOrderCard(item: (typeof DEMO_PAST_ORDERS)[number]) {
    const currentRating = ratings[item.id] ?? item.initialRating;
    const isRatingOpen = !item.showRateButton || currentRating > 0;
    const isSkipped = item.status === "skipped";

    return (
      <article
        key={item.id}
        className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white px-4 py-3.5"
      >
        <div className="flex items-start gap-3">
          <div className="relative h-[52px] w-[52px] shrink-0 overflow-hidden rounded-[10px] bg-[#f8f4ec]">
            <Image
              src={getMealImage(item.mealName)}
              alt={item.mealName}
              fill
              unoptimized
              className="object-cover"
            />
          </div>
          <div className="flex-1 space-y-0.5">
            <p className="text-[15px] leading-[20px] font-medium text-[#1a1818]">
              {item.mealName}
            </p>
            <p className="flex items-center gap-1.5 text-[12px] leading-[16px] text-[#7b7b7b]">
              {isSkipped ? (
                <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                  <rect x="2.5" y="3" width="11" height="10.5" rx="1.5" />
                  <path d="M5.5 1.8v2.4M10.5 1.8v2.4M2.5 6h11" strokeLinecap="round" />
                </svg>
              ) : (
                <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                  <circle cx="8" cy="8" r="6" />
                  <path d="m5.5 8.2 1.7 1.7 3.3-3.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              <span>
                {isSkipped ? "Skipped" : "Delivered"} · {item.dateText}
              </span>
            </p>
            <span className="mt-0.5 inline-block rounded-[4px] bg-[#f2f5f1] px-2 py-0.5 text-[10px] font-medium text-[#414c3c]">
              Order {item.orderCode}
            </span>
          </div>
        </div>

        {!isSkipped ? (
          <div className="flex items-center justify-between border-t border-[#ebe0c9] pt-3">
            {!isRatingOpen ? (
              <button
                type="button"
                onClick={() => openRateModal(item.id, item.mealName, item.dateText, currentRating)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#414c3c] px-4 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#353f31]"
              >
                <span>Rate Meal</span>
                <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                  <path d="m8 2.2 1.7 3.5 3.8.5-2.8 2.7.7 3.8L8 10.9l-3.4 1.8.7-3.8-2.8-2.7 3.8-.5L8 2.2Z" strokeLinejoin="round" />
                </svg>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="text-[12px] text-[#7b7b7b]">You rated</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`Rate ${star} stars`}
                    onClick={() =>
                      setRatings((prev) => ({ ...prev, [item.id]: star }))
                    }
                    className={`cursor-pointer text-[14px] transition ${
                      star <= currentRating ? "text-[#414c3c]" : "text-[#7b7b7b]/50"
                    }`}
                  >
                    {star <= currentRating ? "★" : "☆"}
                  </button>
                ))}
              </div>
            )}
            <Link
              href={fallbackOrderId ? `/orders/${fallbackOrderId}` : "/dashboard"}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#1a1818]/30 px-3.5 py-1.5 text-[12px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
            >
              <span>Get Help</span>
              <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <circle cx="8" cy="8" r="6" />
                <path d="M6.7 6.5a1.4 1.4 0 0 1 2.7.5c0 .9-1.4 1.2-1.4 2M8 11.4h.01" strokeLinecap="round" />
              </svg>
            </Link>
          </div>
        ) : null}
      </article>
    );
  }

  function renderPastOrderCard(order: DashboardBundle["orders"][number]) {
    const shortOrderCode = `#DD${order.id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
    const currentRating = ratings[order.id] ?? 0;
    const isRatingOpen = currentRating > 0;
    const isSkipped = order.status === "skipped";

    return (
      <article
        key={order.id}
        className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white px-4 py-3.5"
      >
        <div className="flex items-start gap-3">
          <div className="relative h-[52px] w-[52px] shrink-0 overflow-hidden rounded-[10px] bg-[#f8f4ec]">
            <Image
              src={getMealImage(order.meal?.name)}
              alt={order.meal?.name ?? "Meal"}
              fill
              unoptimized
              className="object-cover"
            />
          </div>
          <div className="flex-1 space-y-0.5">
            <p className="text-[15px] leading-[20px] font-medium text-[#1a1818]">
              {order.meal?.name ?? "Egg Burrito Bowl"}
            </p>
            <p className="flex items-center gap-1.5 text-[12px] leading-[16px] capitalize text-[#7b7b7b]">
              {isSkipped ? (
                <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                  <rect x="2.5" y="3" width="11" height="10.5" rx="1.5" />
                  <path d="M5.5 1.8v2.4M10.5 1.8v2.4M2.5 6h11" strokeLinecap="round" />
                </svg>
              ) : (
                <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                  <circle cx="8" cy="8" r="6" />
                  <path d="m5.5 8.2 1.7 1.7 3.3-3.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              <span>
                {order.status.replace("_", " ")} · {formatShortDate(order.serviceDate)}
              </span>
            </p>
            <span className="mt-0.5 inline-block rounded-[4px] bg-[#f2f5f1] px-2 py-0.5 text-[10px] font-medium text-[#414c3c]">
              Order {shortOrderCode}
            </span>
          </div>
        </div>

        {!isSkipped ? (
          <div className="flex items-center justify-between border-t border-[#ebe0c9] pt-3">
            {!isRatingOpen ? (
              <button
                type="button"
                onClick={() =>
                  openRateModal(
                    order.id,
                    order.meal?.name ?? "Egg Burrito Bowl",
                    formatShortDate(order.serviceDate),
                    currentRating,
                    order.meal?.id ?? null
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#414c3c] px-4 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#353f31]"
              >
                <span>Rate Meal</span>
                <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                  <path d="m8 2.2 1.7 3.5 3.8.5-2.8 2.7.7 3.8L8 10.9l-3.4 1.8.7-3.8-2.8-2.7 3.8-.5L8 2.2Z" strokeLinejoin="round" />
                </svg>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="text-[12px] text-[#7b7b7b]">You rated</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`Rate ${star} stars`}
                    onClick={() =>
                      setRatings((prev) => ({ ...prev, [order.id]: star }))
                    }
                    className={`cursor-pointer text-[14px] transition ${
                      star <= currentRating ? "text-[#414c3c]" : "text-[#7b7b7b]/50"
                    }`}
                  >
                    {star <= currentRating ? "★" : "☆"}
                  </button>
                ))}
              </div>
            )}
            <Link
              href={`/orders/${order.id}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#1a1818]/30 px-3.5 py-1.5 text-[12px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
            >
              <span>Get Help</span>
              <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <circle cx="8" cy="8" r="6" />
                <path d="M6.7 6.5a1.4 1.4 0 0 1 2.7.5c0 .9-1.4 1.2-1.4 2M8 11.4h.01" strokeLinecap="round" />
              </svg>
            </Link>
          </div>
        ) : null}
      </article>
    );
  }

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-4 pb-28 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-[540px] space-y-5 sm:space-y-6">
        {/* Mobile underlined tabs: Upcoming | Past Orders */}
        <div className="flex items-center justify-center gap-8 border-b border-[#ebe0c9] sm:hidden">
          <button
            type="button"
            onClick={() => setActiveTab("regular")}
            className={`cursor-pointer pb-2.5 text-[14px] transition ${
              activeTab === "regular"
                ? "border-b-2 border-[#414c3c] font-semibold text-[#414c3c]"
                : "font-normal text-[#7b7b7b]"
            }`}
          >
            Upcoming
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("past")}
            className={`cursor-pointer pb-2.5 text-[14px] transition ${
              activeTab === "past"
                ? "border-b-2 border-[#414c3c] font-semibold text-[#414c3c]"
                : "font-normal text-[#7b7b7b]"
            }`}
          >
            Past Orders
          </button>
        </div>

        {/* Desktop Two-Menu Switcher: Regular | Past Orders (unchanged) */}
        <div className="mx-auto hidden w-full max-w-[460px] grid-cols-2 rounded-full border border-[#ebe0c9] bg-white p-1 sm:grid">
          <button
            type="button"
            onClick={() => setActiveTab("regular")}
            className={`cursor-pointer rounded-full px-4 py-2 text-[13px] font-medium transition ${
              activeTab === "regular"
                ? "bg-[#414c3c] text-white"
                : "text-[#7b7b7b] hover:text-[#1a1818]"
            }`}
          >
            Regular
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("past")}
            className={`cursor-pointer rounded-full px-4 py-2 text-[13px] font-medium transition ${
              activeTab === "past"
                ? "bg-[#414c3c] text-white"
                : "text-[#7b7b7b] hover:text-[#1a1818]"
            }`}
          >
            Past Orders
          </button>
        </div>

        {/* Regular (Active / Live Orders) */}
        {activeTab === "regular" ? (
          activeOrders.length > 0 ? (
            <section className="mx-auto max-w-[460px] space-y-6">
            {activeOrders.map((order) => {
              const progress = getOrderProgress(order.status);
              const progressPct =
                progress.step <= 1 ? 15 : progress.step === 2 ? 45 : progress.step === 3 ? 78 : 100;
              const shortOrderCode = `#DD${order.id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;

              return (
                <article
                  key={order.id}
                  className="space-y-4 rounded-[16px] border border-[#ebe0c9] bg-white p-4 shadow-xs"
                >
                  <Link href={`/orders/${order.id}`} className="block">
                    <div className="relative h-[220px] w-full overflow-hidden rounded-[10px] bg-[#f8f4ec]">
                      <Image
                        src="/images/cuisine-indian.png"
                        alt={order.meal?.name ?? "Meal order"}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                  </Link>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h1 className="text-[24px] leading-[30px] font-medium text-[#1a1818]">
                        {order.meal?.name ?? "Paneer Biryani"}
                      </h1>
                      <Link
                        href={`/orders/${order.id}`}
                        className="text-[13px] font-medium text-[#414c3c] hover:underline"
                      >
                        Track ›
                      </Link>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="rounded-[6px] bg-[#f2f5f1] px-2.5 py-1 text-[12px] font-medium text-[#414c3c]">
                        Order {shortOrderCode}
                      </span>
                      <span className="rounded-[6px] bg-[#f2f5f1] px-2.5 py-1 text-[12px] font-medium text-[#414c3c]">
                        1 Item
                      </span>
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    <p className="text-[12px] text-[#7b7b7b]">Estimate Delivery</p>
                    <p className="text-[15px] font-medium text-[#1a1818]">
                      {formatShortDate(order.serviceDate)}, {slotWindow(order.mealSlot)}
                    </p>
                  </div>

                  {/* 4-step Delivery Progress Bar */}
                  <div className="relative pt-1">
                    <div className="absolute top-[18px] right-4 left-4 h-[2px] bg-[#ebe0c9]">
                      <div
                        className="h-full bg-[#414c3c] transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <div className="relative flex items-center justify-between">
                      {[0, 1, 2, 3].map((idx) => {
                        const reached = idx < progress.step || (idx === 3 && progress.step === 4);
                        const isEnd = idx === 3;
                        return (
                          <span
                            key={idx}
                            className={`inline-flex h-[32px] w-[32px] items-center justify-center rounded-full border ${
                              reached || isEnd
                                ? "border-[#414c3c] bg-[#414c3c] text-white"
                                : "border-[#d8d3c8] bg-white text-[#7b7b7b]"
                            }`}
                          >
                            <StepIcon index={idx} />
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <p className="text-[13px] text-[#414c3c]">{progress.message}</p>
                </article>
              );
            })}
          </section>
          ) : (
            <div className="mx-auto max-w-[460px]">
              <EmptyState
                icon="orders"
                title="No orders yet"
                description="Your upcoming and past orders will show here once your first plan starts."
                action={
                  <Link
                    href="/plans"
                    className="inline-flex w-full items-center justify-center rounded-full bg-[#414c3c] px-6 py-2.5 text-[13px] font-medium text-white hover:bg-[#353f31] sm:w-auto"
                  >
                    Browse Plans →
                  </Link>
                }
              />
            </div>
          )
        ) : (
          <div className="space-y-6">
            {(thisWeekOrders.length > 0 || !hasRealDelivered) ? (
              <section className="space-y-3">
                <h2 className="text-[13px] font-medium text-[#7b7b7b]">This week</h2>
                <div className="space-y-3">
                  {thisWeekOrders.map((order) => renderPastOrderCard(order))}
                  {!hasRealDelivered
                    ? DEMO_PAST_ORDERS.filter((d) => d.weekGroup === "this_week").map((d) =>
                        renderDemoPastOrderCard(d)
                      )
                    : null}
                </div>
              </section>
            ) : null}

            {(lastWeekOrders.length > 0 || !hasRealDelivered) ? (
              <section className="space-y-3">
                <h2 className="text-[13px] font-medium text-[#7b7b7b]">Last week</h2>
                <div className="space-y-3">
                  {lastWeekOrders.map((order) => renderPastOrderCard(order))}
                  {!hasRealDelivered
                    ? DEMO_PAST_ORDERS.filter((d) => d.weekGroup === "last_week").map((d) =>
                        renderDemoPastOrderCard(d)
                      )
                    : null}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </div>

      {/* Rate Meal Modal (Figma Dashboard / Rate Meal) */}
      {rateModalTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={() => setRateModalTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-none space-y-4 rounded-t-[24px] rounded-b-none bg-white px-5 pt-3 pb-7 text-center shadow-xl sm:max-w-[400px] sm:rounded-[20px] sm:p-6"
          >
            <div aria-hidden="true" className="mx-auto mb-1 h-1 w-10 rounded-full bg-[#d6d3cb] sm:hidden" />
            <div className="relative mx-auto h-14 w-14 overflow-hidden rounded-full bg-[#f8f4ec]">
              <Image
                src={getMealImage(rateModalTarget.mealName)}
                alt={rateModalTarget.mealName}
                fill
                unoptimized
                className="object-cover"
              />
            </div>

            <div className="space-y-1">
              <h3 className="text-[18px] font-medium text-[#1a1818]">
                How was your {rateModalTarget.mealName}?
              </h3>
              <p className="text-[12px] text-[#7b7b7b]">
                Delivered · {rateModalTarget.dateText}
              </p>
            </div>

            {/* 5 Interactive Gold Stars */}
            <div className="flex items-center justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} stars`}
                  onClick={() => setDraftStars(star)}
                  className={`cursor-pointer text-[26px] leading-none transition ${
                    star <= draftStars ? "text-[#d97706]" : "text-[#7b7b7b]/40"
                  }`}
                >
                  {star <= draftStars ? "★" : "☆"}
                </button>
              ))}
            </div>

            {/* Feedback Tags */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {["Tasty", "Good portion", "Fresh", "Well packed", "On time"].map((tag) => {
                const selected = draftTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setDraftTags((prev) =>
                        prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                      )
                    }
                    className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                      selected
                        ? "border-[#414c3c] bg-[#f2f5f1] text-[#1a1818]"
                        : "border-[#ebe0c9] bg-white text-[#1a1818]"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={draftComment}
              onChange={(e) => setDraftComment(e.target.value)}
              placeholder="Tell us more (optional)"
              className="w-full rounded-[10px] border border-[#ebe0c9] bg-white px-3.5 py-2.5 text-[13px] text-[#1a1818] placeholder:text-[#7b7b7b]"
            />

            <button
              type="button"
              disabled={submittingRating}
              onClick={() => void handleSubmitRating()}
              className="w-full cursor-pointer rounded-full bg-[#414c3c] py-2.5 text-[14px] font-medium text-white transition hover:bg-[#353f31] disabled:opacity-50"
            >
              {submittingRating ? "Submitting..." : "Submit Rating"}
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
