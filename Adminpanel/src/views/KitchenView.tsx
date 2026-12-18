"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AdminEmptyState } from "@/components/AdminEmptyState";

type SlotType = "Breakfast" | "Lunch";

interface ProductionRow {
  meal: string;
  slot: SlotType;
  total: number;
  notStarted: number;
  inPrep: number;
  ready: number;
  sent: number;
  allergen: string;
}

interface AllergyOrder {
  id: string;
  customer: string;
  meal: string;
  instruction: string;
  isAllergy: boolean;
  status: string;
}

const INITIAL_PRODUCTION: ProductionRow[] = [
  {
    meal: "Paneer Biryani",
    slot: "Lunch",
    total: 38,
    notStarted: 6,
    inPrep: 12,
    ready: 10,
    sent: 10,
    allergen: "Dairy",
  },
  {
    meal: "Paneer Tikka Salad",
    slot: "Lunch",
    total: 26,
    notStarted: 5,
    inPrep: 7,
    ready: 7,
    sent: 7,
    allergen: "Dairy",
  },
  {
    meal: "Egg Burrito Bowl",
    slot: "Lunch",
    total: 20,
    notStarted: 3,
    inPrep: 5,
    ready: 5,
    sent: 7,
    allergen: "Egg",
  },
  {
    meal: "Egg Burrito Bowl",
    slot: "Breakfast",
    total: 32,
    notStarted: 0,
    inPrep: 0,
    ready: 0,
    sent: 32,
    allergen: "Egg",
  },
  {
    meal: "Egg Bhurji Wrap",
    slot: "Breakfast",
    total: 26,
    notStarted: 0,
    inPrep: 0,
    ready: 0,
    sent: 26,
    allergen: "Egg, gluten",
  },
];

const ALLERGY_ORDERS: AllergyOrder[] = [
  {
    id: "O-27101",
    customer: "Rohit Verma",
    meal: "Egg Burrito Bowl",
    instruction: "Peanut allergy",
    isAllergy: true,
    status: "In prep",
  },
  {
    id: "O-27114",
    customer: "Karan Gupta",
    meal: "Paneer Tikka Salad",
    instruction: "No onion",
    isAllergy: false,
    status: "Not started",
  },
  {
    id: "O-27122",
    customer: "Nisha Kapoor",
    meal: "Paneer Biryani",
    instruction: "Less spicy",
    isAllergy: false,
    status: "In prep",
  },
  {
    id: "O-27130",
    customer: "Ashish Sharma",
    meal: "Paneer Biryani",
    instruction: "Dressing on the side",
    isAllergy: false,
    status: "Ready",
  },
  {
    id: "O-27138",
    customer: "Meera Iyer",
    meal: "Paneer Tikka Salad",
    instruction: "Sesame allergy",
    isAllergy: true,
    status: "Not started",
  },
];

export function KitchenView() {
  const [dateFilter, setDateFilter] = useState("Wed 27 Jan");
  const [slot, setSlot] = useState<SlotType>("Lunch");
  const [production, setProduction] = useState<ProductionRow[]>(INITIAL_PRODUCTION);
  const [toast, setToast] = useState<string | null>(null);

  const slotRows = useMemo(
    () => production.filter((p) => p.slot === slot),
    [production, slot],
  );

  const kpis = useMemo(() => {
    return slotRows.reduce(
      (acc, r) => ({
        total: acc.total + r.total,
        notStarted: acc.notStarted + r.notStarted,
        inPrep: acc.inPrep + r.inPrep,
        ready: acc.ready + r.ready,
        sent: acc.sent + r.sent,
      }),
      { total: 0, notStarted: 0, inPrep: 0, ready: 0, sent: 0 },
    );
  }, [slotRows]);

  const handleMarkReady = (mealName: string) => {
    const target = slotRows.find((r) => r.meal === mealName);
    if (!target || target.inPrep === 0) {
      setToast(`No "${mealName}" meals currently in preparation.`);
      return;
    }
    const moved = target.inPrep;
    setProduction((prev) =>
      prev.map((r) =>
        r.slot === slot && r.meal === mealName
          ? { ...r, inPrep: 0, ready: r.ready + moved }
          : r,
      ),
    );
    setToast(`Moved ${moved} "${mealName}" meals from In preparation to Ready.`);
  };

  if (production.length === 0) {
    return (
      <AdminEmptyState
        title="Nothing to cook for this day"
        description="Totals appear once orders are confirmed."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:min-h-[calc(100vh-84px)]">
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <select
              aria-label="Select kitchen date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white py-1.5 pr-7 pl-4 text-[12px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="Wed 27 Jan">Wed 27 Jan</option>
              <option value="Thu 28 Jan">Thu 28 Jan</option>
            </select>
            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[9px] text-[#5a6554]">
              ▾
            </span>
          </div>

          {(["Breakfast", "Lunch"] as const).map((s) => {
            const active = slot === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setSlot(s)}
                className={`rounded-full px-4 py-1.5 text-[12px] font-medium transition ${
                  active
                    ? "bg-[#414c3c] text-white"
                    : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setToast(`Prepared production sheet for ${dateFilter} (${slot}).`)}
            className="rounded-full border border-[#414c3c]/60 bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            Print production sheet
          </button>
          <button
            type="button"
            onClick={() => setToast(`Prepared delivery manifest for ${dateFilter} (${slot}).`)}
            className="rounded-full border border-[#414c3c]/60 bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            Delivery manifest
          </button>
        </div>
      </div>

      {toast ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#c7d3bf] bg-[#f1f5ef] px-4 py-1.5 text-[12px] text-[#414c3c]"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[11px] font-medium underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Main 2-Column Layout */}
      <div className="flex flex-1 flex-col gap-3.5 lg:flex-row lg:items-stretch">
        {/* Left Column */}
        <div
          className={`flex min-w-0 flex-1 flex-col gap-3 ${
            slot === "Lunch" ? "justify-between" : ""
          }`}
        >
          {/* 5 KPI Cards */}
          <section
            aria-label="Kitchen slot summary"
            className="grid grid-cols-2 gap-2.5 sm:grid-cols-5"
          >
            {(slot === "Lunch"
              ? [
                  { label: "Lunch orders", value: kpis.total, tone: "text-[#1a1818]" },
                  { label: "Not started", value: kpis.notStarted, tone: "text-[#1a1818]" },
                  { label: "In preparation", value: kpis.inPrep, tone: "text-[#b45309]" },
                  { label: "Ready", value: kpis.ready, tone: "text-[#15803d]" },
                  { label: "Dispatched", value: kpis.sent, tone: "text-[#1a1818]" },
                ]
              : [
                  { label: "Breakfast orders", value: 58, tone: "text-[#1a1818]" },
                  { label: "Not started", value: 0, tone: "text-[#1a1818]" },
                  { label: "On the way", value: 7, tone: "text-[#b45309]" },
                  { label: "Delivered", value: 50, tone: "text-[#15803d]" },
                  { label: "Failed", value: 1, tone: "text-[#dc2626]" },
                ]
            ).map((card) => (
              <article
                key={card.label}
                className="rounded-[14px] border border-[#ebe0c9]/80 bg-white px-4 py-2.5"
              >
                <p className="text-[11px] text-[#7b7b7b]">{card.label}</p>
                <p className={`mt-1 text-[22px] leading-[26px] font-semibold tabular-nums ${card.tone}`}>
                  {card.value}
                </p>
              </article>
            ))}
          </section>

          {/* Production Totals Card */}
          <section
            aria-label="Production totals"
            className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5"
          >
            <h2 className="text-[14.5px] font-semibold text-[#1a1818]">
              Production totals · {slot.toLowerCase()}
            </h2>

            <div className="mt-2.5 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-[#ebe0c9] text-[11.5px] font-medium text-[#8d887e]">
                    <th className="pb-2 font-medium">Meal</th>
                    <th className="pb-2 font-medium">Total</th>
                    <th className="pb-2 font-medium">Not started</th>
                    <th className="pb-2 font-medium">In prep</th>
                    <th className="pb-2 font-medium">Ready</th>
                    <th className="pb-2 font-medium">Sent</th>
                    <th className="pb-2 font-medium">Allergens</th>
                    {slot === "Lunch" ? (
                      <th className="pb-2 text-right font-medium" aria-label="Mark ready" />
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebe0c9]/70">
                  {slotRows.map((row) => (
                    <tr key={row.meal}>
                      <td className="py-3 font-medium text-[#1a1818]">{row.meal}</td>
                      <td className="py-3 font-semibold text-[#1a1818] tabular-nums">
                        {row.total}
                      </td>
                      <td className="py-3 text-[#5a6554] tabular-nums">{row.notStarted}</td>
                      <td className="py-3 text-[#5a6554] tabular-nums">{row.inPrep}</td>
                      <td className="py-3 text-[#5a6554] tabular-nums">{row.ready}</td>
                      <td className="py-3 text-[#5a6554] tabular-nums">{row.sent}</td>
                      <td className="py-3">
                        <span className="inline-flex rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[11px] font-medium text-[#b45309]">
                          {row.allergen}
                        </span>
                      </td>
                      {slot === "Lunch" ? (
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleMarkReady(row.meal)}
                            className="rounded-full border border-[#414c3c]/60 bg-white px-4 py-1 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
                          >
                            Mark ready
                          </button>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-2.5 text-[10.5px] text-[#8d887e]">
              {slot === "Lunch"
                ? "Mark ready moves the meals now in preparation to Ready."
                : "Breakfast cooking is finished for today."}
            </p>
          </section>

          {slot === "Lunch" ? (
            /* Allergy and Special Instructions Card */
            <section
              aria-label="Allergy and special instructions"
              className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5"
            >
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#1a1818]">
                Allergy and special instructions
              </h2>

              <div className="mt-2.5 overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[#ebe0c9] text-[11.5px] font-medium text-[#8d887e]">
                      <th className="pb-2 pl-2 font-medium">Order</th>
                      <th className="pb-2 font-medium">Customer</th>
                      <th className="pb-2 font-medium">Meal</th>
                      <th className="pb-2 font-medium">Instruction</th>
                      <th className="pb-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebe0c9]/70">
                    {ALLERGY_ORDERS.map((o) => (
                      <tr key={o.id} className={o.isAllergy ? "bg-[#fef2f2]" : ""}>
                        <td className="py-3 pl-2 text-[12px] text-[#7b7b7b] tabular-nums">
                          {o.id}
                        </td>
                        <td className="py-3 font-medium text-[#1a1818]">{o.customer}</td>
                        <td className="py-3 text-[#1a1818]">{o.meal}</td>
                        <td
                          className={`py-3 ${
                            o.isAllergy ? "font-semibold text-[#dc2626]" : "text-[#5a6554]"
                          }`}
                        >
                          {o.instruction}
                        </td>
                        <td className="py-3 text-[#1a1818]">{o.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <p className="mt-2 text-[10.5px] text-[#8d887e]">
              Allergy orders are highlighted. Prepare them separately.
            </p>
          </section>
          ) : null}
        </div>

        {/* Right Column */}
        <aside
          aria-label="Slot summary, exceptions, and cut-offs"
          className={`flex w-full shrink-0 flex-col gap-3 lg:w-[390px] xl:w-[420px] ${
            slot === "Lunch" ? "justify-between" : ""
          }`}
        >
          {slot === "Breakfast" ? (
            <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
              <h2 className="text-[15px] font-semibold text-[#1a1818]">Lunch today</h2>
              <p className="mt-1.5 text-[13px] font-medium text-[#1a1818]">
                84 orders · 24 in preparation
              </p>
              <p className="mt-0.5 text-[12.5px] text-[#7b7b7b]">22 ready · 24 dispatched</p>
              <button
                type="button"
                onClick={() => setSlot("Lunch")}
                className="mt-3 w-full rounded-full border border-[#414c3c]/60 bg-white py-2 text-[12.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
              >
                Open lunch view
              </button>
            </section>
          ) : (
            <>
              {/* Breakfast Today */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
            <h2 className="text-[15px] font-semibold text-[#1a1818]">Breakfast today</h2>
            <p className="mt-1.5 text-[13px] font-medium text-[#1a1818]">
              58 orders · cooking finished
            </p>
            <p className="mt-0.5 text-[12.5px] text-[#7b7b7b]">
              50 delivered · 7 on the way · 1 failed
            </p>
            <Link
              href="/orders"
              className="mt-2.5 inline-block text-[12.5px] font-semibold text-[#1a1818] hover:underline"
            >
              Open daily orders
            </Link>
          </section>

          {/* Exceptions */}
          <section className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#1a1818]">Exceptions</h2>

              <div className="mt-3 space-y-3">
                <div className="rounded-xl bg-[#f4f6f0] px-4 py-3">
                  <p className="text-[13px] font-medium text-[#1a1818]">Paneer Biryani</p>
                  <p className="mt-0.5 text-[12px] text-[#7b7b7b]">38 of 60 daily limit used</p>
                </div>

                <div className="rounded-xl bg-[#fef2f2] px-4 py-3">
                  <p className="text-[13px] font-semibold text-[#dc2626]">
                    Stuffed Paneer Capsicum
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#7b7b7b]">
                    Unavailable on 4 Feb (ingredient)
                  </p>
                </div>

                <div className="rounded-xl bg-[#fdf5df] px-4 py-3">
                  <p className="text-[13px] font-semibold text-[#b45309]">
                    Failed breakfast delivery
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#7b7b7b]">1 order in Koramangala</p>
                </div>
              </div>
            </div>
          </section>

          {/* Upcoming Cut-offs */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
            <h2 className="text-[15px] font-semibold text-[#1a1818]">Upcoming cut-offs</h2>

            <dl className="mt-2.5 space-y-2 text-[13px]">
              <div className="flex items-center justify-between">
                <dt className="font-medium text-[#1a1818]">Lunch, 28 Jan</dt>
                <dd className="text-[#1a1818] tabular-nums">5:30 AM, 28 Jan</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="font-medium text-[#1a1818]">Breakfast, 28 Jan</dt>
                <dd className="font-medium text-[#b45309]">Time not set</dd>
              </div>
            </dl>

            <p className="mt-3 text-[10.5px] text-[#8d887e]">
              Counts can change until the cut-off.
            </p>
          </section>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
