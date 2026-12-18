"use client";

import React, { useMemo, useState } from "react";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";

type OrderStatus =
  | "Locked"
  | "In preparation"
  | "Prepared"
  | "Dispatched"
  | "Delivered"
  | "Failed delivery";

type SlotType = "Breakfast" | "Lunch";
type DateTab = "Tue 26 Jan" | "Today, 27 Jan" | "Thu 28 Jan";
type SlotFilter = "All slots" | SlotType;

interface DailyOrder {
  id: string;
  customerName: string;
  outlet: string;
  mealName: string;
  slot: SlotType;
  notes: string | null;
  isAllergyNote?: boolean;
  status: OrderStatus;
  dateTab: DateTab;
}

const INITIAL_ORDERS: DailyOrder[] = [
  {
    id: "O-27102",
    customerName: "Ashish Sharma",
    outlet: "HSR Layout",
    mealName: "Paneer Biryani",
    slot: "Lunch",
    notes: "No peanuts",
    isAllergyNote: true,
    status: "Prepared",
    dateTab: "Today, 27 Jan",
  },
  {
    id: "O-27103",
    customerName: "Meera Das",
    outlet: "HSR Layout",
    mealName: "Paneer Tikka Salad",
    slot: "Lunch",
    notes: null,
    status: "Prepared",
    dateTab: "Today, 27 Jan",
  },
  {
    id: "O-27104",
    customerName: "Neha Rao",
    outlet: "Bellandur",
    mealName: "Stuffed Paneer Capsicum",
    slot: "Lunch",
    notes: "Less spicy",
    status: "In preparation",
    dateTab: "Today, 27 Jan",
  },
  {
    id: "O-27105",
    customerName: "Rahul Menon",
    outlet: "Koramangala",
    mealName: "Egg Burrito Bowl",
    slot: "Lunch",
    notes: "Allergy: soy",
    isAllergyNote: true,
    status: "In preparation",
    dateTab: "Today, 27 Jan",
  },
  {
    id: "O-27106",
    customerName: "Sana Khan",
    outlet: "BTM Layout",
    mealName: "Paneer Biryani",
    slot: "Lunch",
    notes: null,
    status: "Locked",
    dateTab: "Today, 27 Jan",
  },
  {
    id: "O-27107",
    customerName: "Priyanka Bose",
    outlet: "HSR Layout",
    mealName: "Paneer Tikka Salad",
    slot: "Lunch",
    notes: null,
    status: "Dispatched",
    dateTab: "Today, 27 Jan",
  },
  {
    id: "O-27108",
    customerName: "Farhan Ali",
    outlet: "Bellandur",
    mealName: "Egg Burrito Bowl",
    slot: "Lunch",
    notes: "No onion",
    status: "Dispatched",
    dateTab: "Today, 27 Jan",
  },
  {
    id: "O-27058",
    customerName: "Vikram Iyer",
    outlet: "Koramangala",
    mealName: "Egg Bhurji Wrap",
    slot: "Breakfast",
    notes: null,
    status: "Failed delivery",
    dateTab: "Today, 27 Jan",
  },
  {
    id: "O-27057",
    customerName: "Divya Pillai",
    outlet: "Bellandur",
    mealName: "Masala Omelette",
    slot: "Breakfast",
    notes: "No onion",
    status: "Dispatched",
    dateTab: "Today, 27 Jan",
  },
  {
    id: "O-27041",
    customerName: "Anil George",
    outlet: "BTM Layout",
    mealName: "Egg Burrito Bowl",
    slot: "Breakfast",
    notes: null,
    status: "Delivered",
    dateTab: "Today, 27 Jan",
  },
];

const PRODUCTION_TOTALS = [
  { meal: "Egg Bhurji Wrap", bfast: 24, lunch: null, total: 24 },
  { meal: "Masala Omelette", bfast: 18, lunch: null, total: 18 },
  { meal: "Egg Burrito Bowl", bfast: 16, lunch: 14, total: 30 },
  { meal: "Paneer Biryani", bfast: null, lunch: 28, total: 28 },
  { meal: "Stuffed Paneer Capsicum", bfast: null, lunch: 22, total: 22 },
  { meal: "Paneer Tikka Salad", bfast: null, lunch: 20, total: 20 },
];

const BASE_KPI_COUNTS: Record<OrderStatus, number> = {
  Locked: 14,
  "In preparation": 24,
  Prepared: 22,
  Dispatched: 31,
  Delivered: 50,
  "Failed delivery": 1,
};

function statusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case "Prepared":
      return "bg-[#f1f3ee] text-[#414c3c]";
    case "In preparation":
      return "bg-[#fef3c7] text-[#b45309]";
    case "Locked":
      return "bg-[#f3efe6] text-[#6d675c]";
    case "Dispatched":
      return "bg-[#e2e573] text-[#1a1818]";
    case "Failed delivery":
      return "bg-[#fee2e2] text-[#dc2626]";
    case "Delivered":
      return "bg-[#dcfce7] text-[#15803d]";
  }
}

export function OrdersView() {
  const [orders, setOrders] = useState<DailyOrder[]>(INITIAL_ORDERS);
  const [dateTab, setDateTab] = useState<DateTab>("Today, 27 Jan");
  const [slotFilter, setSlotFilter] = useState<SlotFilter>("All slots");
  const [manifestMsg, setManifestMsg] = useState<string | null>(null);
  const [inspectedOrder, setInspectedOrder] = useState<DailyOrder | null>(null);

  // Track deltas from initial statuses so the 6 KPI cards stay accurate on transitions
  const kpiCounts = useMemo(() => {
    const counts = { ...BASE_KPI_COUNTS };
    orders.forEach((order, idx) => {
      const initial = INITIAL_ORDERS[idx];
      if (initial && order.status !== initial.status) {
        counts[initial.status] = Math.max(0, counts[initial.status] - 1);
        counts[order.status] = counts[order.status] + 1;
      }
    });
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (slotFilter !== "All slots" && o.slot !== slotFilter) return false;
      return true;
    });
  }, [orders, slotFilter]);

  const transitionOrder = (orderId: string, nextStatus: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o)),
    );
    showAdminToast("Order status updated", "The new status shows in daily orders.");
  };

  const renderActionButton = (order: DailyOrder) => {
    switch (order.status) {
      case "Prepared":
        return (
          <button
            type="button"
            onClick={() => transitionOrder(order.id, "Dispatched")}
            className="w-[78px] rounded-full bg-[#414c3c] py-1 text-[11px] font-medium text-white transition hover:bg-[#343d30]"
          >
            Dispatch
          </button>
        );
      case "In preparation":
        return (
          <button
            type="button"
            onClick={() => transitionOrder(order.id, "Prepared")}
            className="w-[78px] rounded-full bg-[#414c3c] py-1 text-[11px] font-medium text-white transition hover:bg-[#343d30]"
          >
            Ready
          </button>
        );
      case "Locked":
        return (
          <button
            type="button"
            onClick={() => transitionOrder(order.id, "In preparation")}
            className="w-[78px] rounded-full bg-[#414c3c] py-1 text-[11px] font-medium text-white transition hover:bg-[#343d30]"
          >
            Start
          </button>
        );
      case "Failed delivery":
        return (
          <button
            type="button"
            onClick={() => transitionOrder(order.id, "Dispatched")}
            className="w-[78px] rounded-full border border-[#dc2626] bg-white py-1 text-[11px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2]"
          >
            Retry
          </button>
        );
      case "Dispatched":
      case "Delivered":
        return (
          <button
            type="button"
            onClick={() => setInspectedOrder(order)}
            className="w-[78px] rounded-full border border-[#c8bfae] bg-white py-1 text-[11px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            View
          </button>
        );
    }
  };

  if (filteredOrders.length === 0) {
    return (
      <AdminEmptyState
        title="No orders for this day"
        description="Pick another date to see its orders."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:min-h-[calc(100vh-84px)]">
      {/* Top Filter & Manifest Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Date Pills */}
          {(["Tue 26 Jan", "Today, 27 Jan", "Thu 28 Jan"] as const).map((tab) => {
            const active = dateTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setDateTab(tab)}
                className={`rounded-full px-3.5 py-1.5 text-[11.5px] font-medium transition ${
                  active
                    ? "bg-[#414c3c] text-white"
                    : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                }`}
              >
                {tab}
              </button>
            );
          })}

          {/* Slot Pills */}
          <div className="ml-1 flex flex-wrap items-center gap-1.5">
            {(["All slots", "Breakfast", "Lunch"] as const).map((slot) => {
              const active = slotFilter === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setSlotFilter(slot)}
                  className={`rounded-full px-3.5 py-1.5 text-[11.5px] font-medium transition ${
                    active
                      ? "bg-[#e2e573] text-[#1a1818]"
                      : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                  }`}
                >
                  {slot}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setManifestMsg(
              `Delivery manifest prepared for ${dateTab} (${slotFilter}) — 142 orders across 4 outlets.`,
            )
          }
          className="rounded-full border border-[#414c3c] bg-white px-4 py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
        >
          Delivery manifest
        </button>
      </div>

      {manifestMsg ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#c7d3bf] bg-[#f1f5ef] px-4 py-2 text-[12px] text-[#414c3c]"
        >
          <span>{manifestMsg}</span>
          <button
            type="button"
            onClick={() => setManifestMsg(null)}
            className="text-[11px] font-medium underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* 6 Status KPI Cards */}
      <section
        aria-label="Order status summary"
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6"
      >
        {(
          [
            { label: "Locked", value: kpiCounts.Locked, isRed: false },
            { label: "In preparation", value: kpiCounts["In preparation"], isRed: false },
            { label: "Prepared", value: kpiCounts.Prepared, isRed: false },
            { label: "Dispatched", value: kpiCounts.Dispatched, isRed: false },
            { label: "Delivered", value: kpiCounts.Delivered, isRed: false },
            { label: "Failed delivery", value: kpiCounts["Failed delivery"], isRed: true },
          ] as const
        ).map((card) => (
          <article
            key={card.label}
            className="rounded-[14px] border border-[#ebe0c9]/80 bg-white px-3.5 py-2.5"
          >
            <p className="text-[11px] text-[#7b7b7b]">{card.label}</p>
            <p
              className={`mt-1 text-[22px] leading-[26px] font-semibold tabular-nums ${
                card.isRed ? "text-[#dc2626]" : "text-[#1a1818]"
              }`}
            >
              {card.value}
            </p>
          </article>
        ))}
      </section>

      {/* Main 2-Column Workspace */}
      <div className="grid flex-1 grid-cols-1 gap-3.5 lg:grid-cols-[1fr_310px] xl:grid-cols-[1fr_330px]">
        {/* Left: Daily Orders Table Card */}
        <section
          aria-label="Daily orders table"
          className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                  <th className="pb-2 font-medium">Order</th>
                  <th className="pb-2 font-medium">Customer</th>
                  <th className="pb-2 font-medium">Meal</th>
                  <th className="pb-2 font-medium">Notes</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 text-right font-medium" aria-label="Action" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#fcfaf6]">
                    <td className="py-2 text-[11px] font-medium text-[#7b7b7b] tabular-nums">
                      {order.id}
                    </td>
                    <td className="py-2">
                      <p className="text-[12px] font-medium text-[#1a1818]">{order.customerName}</p>
                      <p className="text-[10.5px] text-[#8d887e]">{order.outlet}</p>
                    </td>
                    <td className="py-2">
                      <p className="text-[12px] font-medium text-[#1a1818]">{order.mealName}</p>
                      <p className="text-[10.5px] text-[#8d887e]">{order.slot}</p>
                    </td>
                    <td className="py-2">
                      {order.notes ? (
                        <span
                          className={`text-[11px] font-medium ${
                            order.isAllergyNote ? "text-[#dc2626]" : "text-[#5a6554]"
                          }`}
                        >
                          {order.notes}
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#8d887e]">—</span>
                      )}
                    </td>
                    <td className="py-2">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${statusBadgeClass(
                          order.status,
                        )}`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="py-2 text-right">{renderActionButton(order)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-2 border-t border-[#ebe0c9]/70 pt-2">
            <p className="text-[11px] text-[#7b7b7b]">
              Showing {filteredOrders.length} of {slotFilter === "All slots" ? 142 : filteredOrders.length} orders
            </p>
          </div>
        </section>

        {/* Right: Production Totals & Exceptions */}
        <aside aria-label="Production totals and exceptions" className="flex flex-col gap-3.5">
          {/* Production Totals Card */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3.5">
            <h2 className="text-[14px] font-semibold text-[#1a1818]">Production totals</h2>
            <table className="mt-2.5 w-full text-left text-[11.5px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                  <th className="pb-1.5 font-medium">Meal</th>
                  <th className="pb-1.5 text-right font-medium">B&apos;fast</th>
                  <th className="pb-1.5 text-right font-medium">Lunch</th>
                  <th className="pb-1.5 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/50">
                {PRODUCTION_TOTALS.map((row) => (
                  <tr key={row.meal}>
                    <td className="py-1.5 text-[#1a1818]">{row.meal}</td>
                    <td className="py-1.5 text-right text-[#5a6554] tabular-nums">
                      {row.bfast ?? "—"}
                    </td>
                    <td className="py-1.5 text-right text-[#5a6554] tabular-nums">
                      {row.lunch ?? "—"}
                    </td>
                    <td className="py-1.5 text-right font-semibold text-[#1a1818] tabular-nums">
                      {row.total}
                    </td>
                  </tr>
                ))}
                <tr className="border-t border-[#ebe0c9] font-semibold text-[#1a1818]">
                  <td className="pt-2">All meals</td>
                  <td className="pt-2 text-right tabular-nums">58</td>
                  <td className="pt-2 text-right tabular-nums">84</td>
                  <td className="pt-2 text-right tabular-nums">142</td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* Exceptions Card */}
          <section className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3.5">
            <div>
              <h2 className="text-[14px] font-semibold text-[#1a1818]">Exceptions</h2>

              <div className="mt-2.5 rounded-xl bg-[#fef2f2] px-3.5 py-2.5">
                <p className="text-[11.5px] font-semibold text-[#dc2626]">
                  Failed delivery · O-27058
                </p>
                <p className="mt-0.5 text-[11px] text-[#5a6554]">
                  Vikram Iyer · Koramangala · Breakfast
                </p>
                <p className="mt-0.5 text-[10.5px] text-[#8d887e]">Retry or record the reason</p>
              </div>

              <p className="mt-3 text-[11px] text-[#7b7b7b]">
                No ingredient or capacity exceptions.
              </p>
            </div>

            <div className="mt-3 border-t border-[#ebe0c9]/70 pt-2.5">
              <p className="text-[11px] font-medium text-[#1a1818]">Next cut-off</p>
              <p className="mt-0.5 text-[10.5px] text-[#7b7b7b]">
                6 hours before each dispatch batch
              </p>
            </div>
          </section>
        </aside>
      </div>

      {/* Lightweight Order Detail Modal for "View" */}
      {inspectedOrder ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Order ${inspectedOrder.id} details`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
        >
          <div className="w-full max-w-md rounded-[18px] border border-[#ebe0c9] bg-white p-5 shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-semibold text-[#1a1818]">
                  Order {inspectedOrder.id}
                </h3>
                <p className="mt-0.5 text-[12px] text-[#7b7b7b]">
                  {inspectedOrder.customerName} · {inspectedOrder.outlet}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusBadgeClass(
                  inspectedOrder.status,
                )}`}
              >
                {inspectedOrder.status}
              </span>
            </div>
            <dl className="mt-4 space-y-2 text-[12.5px]">
              <div className="flex justify-between">
                <dt className="text-[#7b7b7b]">Meal</dt>
                <dd className="font-medium text-[#1a1818]">{inspectedOrder.mealName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#7b7b7b]">Slot</dt>
                <dd className="font-medium text-[#1a1818]">{inspectedOrder.slot}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#7b7b7b]">Notes</dt>
                <dd className="font-medium text-[#1a1818]">{inspectedOrder.notes ?? "None"}</dd>
              </div>
            </dl>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setInspectedOrder(null)}
                className="rounded-full bg-[#414c3c] px-4 py-1.5 text-[12px] font-medium text-white hover:bg-[#343d30]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
