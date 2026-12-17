"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { CustomerNotificationItem } from "@/models/engagement.model";

interface NotificationsViewProps {
  initialNotifications: CustomerNotificationItem[];
}

function formatNotifTime(iso: string): { group: "Today" | "Earlier"; label: string } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { group: "Earlier", label: iso };

  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isToday) {
    return {
      group: "Today",
      label: date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
    };
  }
  return {
    group: "Earlier",
    label: date.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
  };
}

function NotificationIcon({ icon }: { icon: CustomerNotificationItem["icon"] }) {
  if (icon === "truck") {
    return (
      <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2.5 5.5h9.5v8H2.5z" />
        <path d="M12 8.5h3.5l2 2.5v2.5H12" />
        <circle cx="5.5" cy="14.5" r="1.5" />
        <circle cx="14.5" cy="14.5" r="1.5" />
      </svg>
    );
  }
  if (icon === "clock") {
    return (
      <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="10" cy="10" r="7" />
        <path d="M10 6v4l2.5 1.5" />
      </svg>
    );
  }
  if (icon === "renew") {
    return (
      <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9a6 6 0 0 1 10.3-4.1L16 6.5" />
        <path d="M16 3.5v3h-3" />
        <path d="M16 11a6 6 0 0 1-10.3 4.1L4 13.5" />
        <path d="M4 16.5v-3h3" />
      </svg>
    );
  }
  if (icon === "swap") {
    return (
      <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 7h12m0 0-2.5-2.5M16 7l-2.5 2.5" />
        <path d="M16 13H4m0 0 2.5-2.5M4 13l2.5 2.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.5" y="4.5" width="15" height="11" rx="2" />
      <path d="M13 10h4.5v2H13a1 1 0 0 1 0-2Z" />
    </svg>
  );
}

export function NotificationsView({ initialNotifications }: NotificationsViewProps) {
  const [filter, setFilter] = useState<"All" | "Orders" | "Plan" | "Offers">("All");
  const [items, setItems] = useState<CustomerNotificationItem[]>(initialNotifications);

  const filtered = items.filter((item) => (filter === "All" ? true : item.category === filter));
  const todayItems = filtered.filter((item) => formatNotifTime(item.createdAt).group === "Today");
  const earlierItems = filtered.filter((item) => formatNotifTime(item.createdAt).group === "Earlier");

  async function markAllRead() {
    setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    }).catch(() => {});
  }

  async function markOneRead(id: string) {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, isRead: true } : item)));
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: id }),
    }).catch(() => {});
  }

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-6 pb-28 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-[660px] space-y-6">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 -mx-4 -mt-6 flex items-center justify-between border-b border-[#ebe0c9] bg-white px-4 py-3.5 sm:static sm:mx-0 sm:mt-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-4">
          <Link
            href="/dashboard"
            className="flex items-center gap-3 text-[18px] font-medium text-[#1a1818] hover:opacity-80"
          >
            <span aria-hidden="true">←</span>
            <span>Notifications</span>
          </Link>
          <button
            type="button"
            onClick={() => void markAllRead()}
            className="cursor-pointer text-[13px] font-medium text-[#414c3c] hover:underline"
          >
            Mark all read
          </button>
        </div>

        {/* Category Filter Pills */}
        <div className="-mx-4 flex flex-nowrap gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {(["All", "Orders", "Plan", "Offers"] as const).map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-[13px] font-medium transition ${
                  active
                    ? "bg-[#414c3c] text-white"
                    : "border border-[#ebe0c9] bg-white text-[#1a1818] hover:bg-[#f2f5f1]"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center py-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#e2e573] text-[#1a1818]">
              <NotificationIcon icon="truck" />
            </div>
            <h2 className="mt-4 text-[16px] font-medium text-[#1a1818]">You&apos;re all caught up</h2>
            <p className="mt-1 max-w-[340px] text-[12px] text-[#7b7b7b]">
              Order updates, plan reminders, and offers sent from the kitchen or Admin Panel will appear here.
            </p>
          </div>
        ) : null}

        {/* Today */}
        {todayItems.length > 0 ? (
          <section className="space-y-2.5">
            <h2 className="text-[13px] font-medium text-[#7b7b7b]">Today</h2>
            <div className="divide-y divide-[#ebe0c9] overflow-hidden rounded-[14px] border border-[#ebe0c9]">
              {todayItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void markOneRead(item.id)}
                  className={`flex w-full cursor-pointer items-start justify-between gap-3 p-4 text-left transition ${
                    !item.isRead ? "bg-[#f2f5f1]" : "bg-white"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        !item.isRead
                          ? "bg-[#414c3c] text-[#e2e573]"
                          : "bg-[#f8f4ec] text-[#414c3c]"
                      }`}
                    >
                      <NotificationIcon icon={item.icon} />
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-[14px] font-medium text-[#1a1818]">{item.title}</p>
                      <p className="text-[13px] text-[#5a6554]">{item.body}</p>
                      <p className="text-[11px] text-[#7b7b7b]">{formatNotifTime(item.createdAt).label}</p>
                    </div>
                  </div>
                  {!item.isRead ? (
                    <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#414c3c]" />
                  ) : null}
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {/* Earlier */}
        {earlierItems.length > 0 ? (
          <section className="space-y-2.5">
            <h2 className="text-[13px] font-medium text-[#7b7b7b]">Earlier</h2>
            <div className="divide-y divide-[#ebe0c9] overflow-hidden rounded-[14px] border border-[#ebe0c9] bg-white">
              {earlierItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void markOneRead(item.id)}
                  className="flex w-full cursor-pointer items-start justify-between gap-3 bg-white p-4 text-left transition hover:bg-[#fcfaf5]"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f8f4ec] text-[#414c3c]">
                      <NotificationIcon icon={item.icon} />
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-[14px] font-medium text-[#1a1818]">{item.title}</p>
                      <p className="text-[13px] text-[#7b7b7b]">{item.body}</p>
                      <p className="text-[11px] text-[#7b7b7b]">{formatNotifTime(item.createdAt).label}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
