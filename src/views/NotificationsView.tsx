"use client";

import React, { useState } from "react";
import Link from "next/link";

interface NotificationItem {
  id: string;
  category: "Orders" | "Plan" | "Offers";
  group: "Today" | "Earlier";
  icon: "truck" | "clock" | "renew" | "swap" | "wallet";
  title: string;
  body: string;
  time: string;
  unread: boolean;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "n1",
    category: "Orders",
    group: "Today",
    icon: "truck",
    title: "Your lunch is out for delivery",
    body: "Paneer Biryani will reach you between 12 PM – 2 PM.",
    time: "11:42 AM",
    unread: true,
  },
  {
    id: "n2",
    category: "Orders",
    group: "Today",
    icon: "clock",
    title: "Edit window closes soon",
    body: "You can swap or edit tomorrow's meals up to 6 hours before dispatch.",
    time: "9:00 AM",
    unread: true,
  },
  {
    id: "n3",
    category: "Plan",
    group: "Earlier",
    icon: "renew",
    title: "Your plan renews in 3 days",
    body: "Monthly Plan renews on 12 Feb 2027 for ₹5,344.",
    time: "Yesterday",
    unread: false,
  },
  {
    id: "n4",
    category: "Orders",
    group: "Earlier",
    icon: "swap",
    title: "Meal swapped",
    body: "Thursday's lunch changed to Egg Burrito Bowl.",
    time: "8 Jan",
    unread: false,
  },
  {
    id: "n5",
    category: "Offers",
    group: "Earlier",
    icon: "wallet",
    title: "₹100 added to your wallet",
    body: "Refund for your missed delivery on 6 Jan.",
    time: "6 Jan",
    unread: false,
  },
];

function NotificationIcon({ icon }: { icon: NotificationItem["icon"] }) {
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

export function NotificationsView() {
  const [items, setItems] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [filter, setFilter] = useState<"All" | "Orders" | "Plan" | "Offers">("All");

  const filtered = filter === "All" ? items : items.filter((i) => i.category === filter);
  const todayItems = filtered.filter((i) => i.group === "Today");
  const earlierItems = filtered.filter((i) => i.group === "Earlier");

  function markAllRead() {
    setItems((prev) => prev.map((i) => ({ ...i, unread: false })));
  }

  function markOneRead(id: string) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, unread: false } : i)));
  }

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-[660px] space-y-5">
        <div className="flex items-center justify-between border-b border-[#ebe0c9] pb-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-[20px] font-medium text-[#414c3c] hover:opacity-80"
          >
            <span aria-hidden="true">←</span>
            <span>Notifications</span>
          </Link>
          <button
            type="button"
            onClick={markAllRead}
            className="cursor-pointer text-[13px] font-medium text-[#414c3c] hover:underline"
          >
            Mark all read
          </button>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-2">
          {(["All", "Orders", "Plan", "Offers"] as const).map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`cursor-pointer rounded-full border px-4 py-1.5 text-[13px] font-medium transition ${
                  active
                    ? "border-[#414c3c] bg-[#414c3c] text-white"
                    : "border-[#ebe0c9] bg-white text-[#414c3c] hover:border-[#414c3c]"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Today */}
        {todayItems.length > 0 ? (
          <section className="space-y-2.5">
            <h2 className="text-[13px] font-medium text-[#7b7b7b]">Today</h2>
            <div className="divide-y divide-[#ebe0c9] overflow-hidden rounded-[14px] border border-[#ebe0c9]">
              {todayItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => markOneRead(item.id)}
                  className={`flex w-full cursor-pointer items-start justify-between gap-3 p-4 text-left transition ${
                    item.unread ? "bg-[#f2f5f1]" : "bg-white"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        item.unread
                          ? "bg-[#414c3c] text-[#e2e573]"
                          : "bg-[#f8f4ec] text-[#414c3c]"
                      }`}
                    >
                      <NotificationIcon icon={item.icon} />
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-[14px] font-medium text-[#1a1818]">{item.title}</p>
                      <p className="text-[13px] text-[#5a6554]">{item.body}</p>
                      <p className="text-[11px] text-[#7b7b7b]">{item.time}</p>
                    </div>
                  </div>
                  {item.unread ? (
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
                  onClick={() => markOneRead(item.id)}
                  className="flex w-full cursor-pointer items-start justify-between gap-3 bg-white p-4 text-left transition hover:bg-[#fcfaf5]"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f8f4ec] text-[#414c3c]">
                      <NotificationIcon icon={item.icon} />
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-[14px] font-medium text-[#1a1818]">{item.title}</p>
                      <p className="text-[13px] text-[#7b7b7b]">{item.body}</p>
                      <p className="text-[11px] text-[#7b7b7b]">{item.time}</p>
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
