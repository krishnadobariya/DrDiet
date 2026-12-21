"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import type { DashboardOrderItem } from "@/models/subscription.model";

interface OrderDetailViewProps {
  order: DashboardOrderItem;
  bandName: string | null;
  addressText: string;
  partnerName?: string | null;
  partnerPhone?: string | null;
  deliveryInstructions?: string | null;
}

function formatShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function slotWindow(slot: string): { label: string; window: string } {
  switch (slot) {
    case "breakfast":
      return { label: "Breakfast", window: "6 AM - 9 AM" };
    case "snack":
      return { label: "Evening Snacks", window: "4 PM - 6 PM" };
    case "dinner":
      return { label: "Dinner", window: "7:30 PM - 9:30 PM" };
    default:
      return { label: "Lunch", window: "12 PM - 2 PM" };
  }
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

function formatStatusLabel(status: string): string {
  const map: Record<string, string> = {
    scheduled: "Scheduled",
    confirmed: "Confirmed",
    locked: "Locked",
    in_preparation: "Being prepared",
    prepared: "Prepared",
    dispatched: "Out for delivery",
    delivered: "Delivered",
    skipped: "Skipped",
    cancelled: "Cancelled",
    failed_delivery: "Delivery failed",
  };
  return map[status] ?? status.replace("_", " ");
}

function TimelineIcon({ index, active }: { index: number; active: boolean }) {
  if (active) {
    return (
      <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="m3.5 8.2 3 3 6-6.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (index === 2) {
    return (
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="5.5" cy="17.5" r="2.5" />
        <circle cx="17.5" cy="17.5" r="2.5" />
        <path d="M15 6h3l2 5h-5V6zM3 15h8l3-5H7" />
      </svg>
    );
  }
  if (index === 3) {
    return (
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9.5z" />
        <path d="M9 21V13h6v8" />
      </svg>
    );
  }
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 7h12l1 13H5L6 7z" />
      <path d="M9 7V5a3 3 0 0 1 6 0v2" />
    </svg>
  );
}

export function OrderDetailView({
  order,
  bandName,
  addressText,
  partnerName,
  partnerPhone,
  deliveryInstructions,
}: OrderDetailViewProps) {
  const slotInfo = slotWindow(order.mealSlot);
  const shortOrderCode = `#DD${order.id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
  const isDispatched = order.status === "dispatched";
  const partnerInitials = partnerName
    ? partnerName
        .split(/\s+/)
        .map((p) => p[0]?.toUpperCase() ?? "")
        .join("")
        .slice(0, 2)
    : isDispatched
      ? "RK"
      : "DD";

  const steps = [
    { title: "Order confirmed", sub: "Scheduled in your meal plan", done: true, current: false },
    {
      title: "Being prepared",
      sub: "Kitchen prepares fresh before dispatch",
      done: ["in_preparation", "prepared", "dispatched", "delivered"].includes(order.status),
      current: order.status === "in_preparation" || order.status === "prepared",
    },
    {
      title: "Out for delivery",
      sub: "Courier en route to your address",
      done: order.status === "delivered",
      current: isDispatched,
    },
    {
      title: "Delivered",
      sub: `Expected ${slotInfo.window}`,
      done: order.status === "delivered",
      current: false,
    },
  ];

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[660px] space-y-4">
        {/* Top Bar */}
        <div className="flex items-center justify-between rounded-[12px] bg-white px-4 py-3 shadow-xs">
          <Link
            href="/orders"
            className="flex items-center gap-3 text-[#1a1818] hover:opacity-80"
          >
            <span className="text-[16px]" aria-hidden="true">←</span>
            <div>
              <p className="text-[15px] leading-[20px] font-medium text-[#1a1818]">Track Order</p>
              <p className="text-[11px] leading-[15px] text-[#7b7b7b]">Order {shortOrderCode}</p>
            </div>
          </Link>
          <Link href="/profile" className="text-[13px] font-medium text-[#414c3c] hover:underline">
            Help
          </Link>
        </div>

        {/* Dark Green Status Banner */}
        <section className="rounded-[16px] bg-[#414c3c] p-5 text-white">
          <p className="text-[12px] font-medium text-[#e2e573]">
            {formatStatusLabel(order.status)}
          </p>
          <h1 className="mt-1 text-[24px] leading-[30px] font-medium">
            {order.status === "delivered"
              ? "Delivered"
              : `Arriving ${formatShortDate(order.serviceDate)}`}
          </h1>
          <p className="mt-1 text-[13px] text-[#f8f4ec]/90">
            {formatShortDate(order.serviceDate)} · {slotInfo.label} slot {slotInfo.window}
          </p>
        </section>

        {/* Vertical 4-Step Timeline */}
        <section className="rounded-[16px] border border-[#ebe0c9] bg-white p-5">
          {steps.map((s, idx) => (
            <div key={s.title} className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full ${
                    s.done
                      ? "bg-[#414c3c] text-white"
                      : s.current
                        ? "bg-[#e2e573] text-[#1a1818]"
                        : "border border-[#d8d3c8] bg-white text-[#7b7b7b]"
                  }`}
                >
                  <TimelineIcon index={idx} active={s.done} />
                </span>
                {idx < steps.length - 1 ? (
                  <span
                    className={`h-6 w-[1.5px] ${
                      s.done ? "bg-[#414c3c]" : "bg-[#ebe0c9]"
                    }`}
                  />
                ) : null}
              </div>
              <div className={idx < steps.length - 1 ? "pb-3" : ""}>
                <p
                  className={`text-[14px] leading-[20px] font-medium ${
                    s.done || s.current ? "text-[#1a1818]" : "text-[#7b7b7b]"
                  }`}
                >
                  {s.title}
                </p>
                <p className="text-[12px] leading-[16px] text-[#7b7b7b]">{s.sub}</p>
              </div>
            </div>
          ))}
        </section>

        {/* Delivery Partner Card */}
        <section className="flex items-center justify-between rounded-[16px] border border-[#ebe0c9] bg-white px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f2f5f1] text-[12px] font-medium text-[#414c3c]">
              {partnerInitials}
            </span>
            <div>
              <p className="text-[14px] font-medium text-[#1a1818]">
                {partnerName
                  ? `${partnerName} is delivering your order`
                  : isDispatched
                    ? "Rahul is delivering your order"
                    : "Delivery partner will be assigned"}
              </p>
              <p className="text-[12px] text-[#7b7b7b]">Delivery partner</p>
            </div>
          </div>
          <a
            href={`tel:${partnerPhone ?? "+919876543210"}`}
            aria-label="Call delivery partner"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#414c3c] text-white transition hover:bg-[#353f31]"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4.5 3.5h3l1.5 3.5-1.8 1.4a10.5 10.5 0 0 0 4.4 4.4l1.4-1.8 3.5 1.5v3a1.5 1.5 0 0 1-1.6 1.5A12.5 12.5 0 0 1 3 5.1 1.5 1.5 0 0 1 4.5 3.5Z" />
            </svg>
          </a>
        </section>

        {/* Your Meal Card */}
        <section className="space-y-3 rounded-[16px] border border-[#ebe0c9] bg-white p-4">
          <h2 className="text-[14px] font-medium text-[#1a1818]">Your meal</h2>
          <div className="flex items-center gap-3">
            <div className="relative h-[56px] w-[56px] shrink-0 overflow-hidden rounded-[8px] bg-[#f8f4ec]">
              <Image
                src={order.meal?.imageUrl ?? getMealImage(order.meal?.name)}
                alt={order.meal?.name ?? "Meal"}
                fill
                unoptimized
                className="object-cover"
              />
            </div>
            <div>
              <p className="text-[15px] font-medium text-[#1a1818]">
                {order.meal?.name ?? "Selected Meal"}
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <span className="rounded bg-[#f2f5f1] px-2 py-0.5 text-[11px] font-medium text-[#414c3c]">
                  {order.meal?.caloriesKcal ? `${order.meal.caloriesKcal} kcal` : "Balanced kcal"}
                </span>
                <span className="rounded bg-[#f2f5f1] px-2 py-0.5 text-[11px] font-medium text-[#414c3c]">
                  {order.meal?.proteinG ? `${order.meal.proteinG} g protein` : "High protein"}
                </span>
              </div>
            </div>
          </div>
          <p className="flex items-center gap-2 rounded-[10px] bg-[#f2f5f1] px-3 py-2 text-[12px] text-[#414c3c]">
            <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
              <rect x="2.5" y="3" width="11" height="10.5" rx="1.5" />
              <path d="M5.5 1.8v2.4M10.5 1.8v2.4M2.5 6h11" strokeLinecap="round" />
            </svg>
            <span>Part of your {bandName ?? "Monthly Plan"}</span>
          </p>
        </section>

        {/* Delivering To */}
        <section className="space-y-2 rounded-[16px] border border-[#ebe0c9] bg-white p-4">
          <h2 className="text-[14px] font-medium text-[#1a1818]">Delivering to</h2>
          <p className="flex items-start gap-2 text-[13px] text-[#7b7b7b]">
            <svg className="mt-0.5 h-4 w-4 shrink-0 text-[#414c3c]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9.5z" />
              <path d="M9 21V13h6v8" />
            </svg>
            <span>{addressText}</span>
          </p>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f2f5f1] px-2.5 py-1 text-[11px] font-medium text-[#414c3c]">
            <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
              <circle cx="8" cy="8" r="6" />
              <path d="m5.5 8.2 1.7 1.7 3.3-3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{deliveryInstructions || "Don't ring the bell"}</span>
          </span>
        </section>

        <Link
          href="/profile"
          className="flex w-full items-center justify-center gap-2 rounded-full border border-[#1a1818]/40 bg-white py-3 text-[14px] font-medium text-[#1a1818] hover:bg-[#f2f5f1]"
        >
          <span>Need help with this order?</span>
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 11V9a6 6 0 0 1 12 0v2" />
            <rect x="2.5" y="10.5" width="3" height="4.5" rx="1" />
            <rect x="14.5" y="10.5" width="3" height="4.5" rx="1" />
          </svg>
        </Link>
      </div>
    </main>
  );
}
