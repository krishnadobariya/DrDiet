"use client";

import React, { useState } from "react";
import Link from "next/link";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";

type PeriodKey = "This month" | "Last 7 days" | "Custom";

interface MetricRow {
  label: string;
  sub: string;
  value: string;
  isMissing?: boolean;
  href?: string;
}

const ACQUISITION_METRICS: MetricRow[] = [
  { label: "New customers", sub: "First paid plan in period", value: "18" },
  { label: "Registrations completed", sub: "Verified sign-ups", value: "31" },
  { label: "Subscription conversion", sub: "New paying customers ÷ registrations", value: "58%" },
  { label: "Acquisition source", sub: "Needs a source field", value: "Not tracked", isMissing: true },
];

const SUBSCRIPTION_METRICS: MetricRow[] = [
  { label: "Active subscriptions", sub: "Status Active at period end", value: "128" },
  { label: "New subscriptions", sub: "First payment in period", value: "52" },
  { label: "Renewal rate", sub: "Renewed ÷ eligible to renew", value: "81%" },
  { label: "Trial to paid", sub: "Trial buyers who bought a plan", value: "44%" },
  { label: "Pause rate", sub: "Paused ÷ active", value: "6%" },
  { label: "Skip rate", sub: "Skipped ÷ scheduled meals", value: "4%" },
  { label: "Cancellation rate", sub: "Cancelled ÷ active", value: "3%" },
  { label: "Average value", sub: "Collected ÷ paid subscriptions", value: "₹5,532" },
  { label: "Meals per subscription", sub: "Purchased meals ÷ subscriptions", value: "24" },
  { label: "Churn", sub: "Definition needs approval", value: "Not defined", isMissing: true },
];

const REVENUE_METRICS: MetricRow[] = [
  { label: "Gross subscription sales", sub: "Before wallet redemption", value: "₹5,89,350" },
  { label: "Collected payments", sub: "Gateway verified, incl. GST", value: "₹5,86,400" },
  { label: "Renewal revenue", sub: "Collected from renewals", value: "₹2,11,200" },
  { label: "Failed payments", sub: "Failed attempts in period", value: "11" },
  { label: "Pending reconciliation", sub: "Gateway differs from records", value: "2" },
  { label: "Wallet credit issued", sub: "Not counted as revenue", value: "₹6,850" },
  { label: "Wallet credit redeemed", sub: "Used at checkout", value: "₹2,950" },
  { label: "Reversals", sub: "Duplicate or failed processing", value: "1" },
];

const OPERATIONS_METRICS: MetricRow[] = [
  { label: "Daily orders", sub: "Service date 27 Jan", value: "142" },
  { label: "Meals delivered", sub: "Delivery confirmed", value: "2,310" },
  {
    label: "Failed deliveries",
    sub: "Provider or staff marked",
    value: "14",
    href: "/reports/failed-deliveries",
  },
  { label: "Delivery completion", sub: "Delivered ÷ (delivered + failed)", value: "99.4%" },
  { label: "On-time delivery", sub: "Needs an agreed promise time", value: "Not measured", isMissing: true },
  { label: "Meal wastage", sub: "Needs kitchen wastage records", value: "Not captured", isMissing: true },
  { label: "Delivery cost", sub: "Depends on Pidge billing", value: "Not tracked", isMissing: true },
];

const PRODUCT_METRICS: MetricRow[] = [
  { label: "Plan builder completion", sub: "Valid plans ÷ builder starts", value: "41%" },
  { label: "Checkout conversion", sub: "Paid ÷ checkout starts", value: "63%" },
  { label: "Payment success", sub: "Successful ÷ eligible attempts", value: "91%" },
  { label: "Meal swap rate", sub: "Changed before cut-off ÷ eligible", value: "18%" },
  { label: "Weekly planner use", sub: "Active subscribers who opened it", value: "35%" },
  { label: "Support resolution", sub: "Average, created to resolved", value: "6 h 20 m" },
];

function MetricList({ items }: { items: MetricRow[] }) {
  return (
    <div className="mt-2 space-y-1.5">
      {items.map((m) => (
        <div key={m.label} className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {m.href ? (
              <Link
                href={m.href}
                className="text-[11.5px] leading-[15px] font-medium text-[#1a1818] underline decoration-[#414c3c]/40 underline-offset-2 hover:text-[#414c3c]"
              >
                {m.label}
              </Link>
            ) : (
              <p className="text-[11.5px] leading-[15px] font-medium text-[#1a1818]">{m.label}</p>
            )}
            <p className="text-[9.5px] leading-[13px] text-[#8d887e]">{m.sub}</p>
          </div>
          <span
            className={`shrink-0 text-[12px] font-semibold tabular-nums ${
              m.isMissing ? "text-[11px] font-medium text-[#b45309]" : "text-[#1a1818]"
            }`}
          >
            {m.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ReportsView() {
  const [period, setPeriod] = useState<PeriodKey>("This month");
  const [toast, setToast] = useState<string | null>(null);
  const [showDefinitions, setShowDefinitions] = useState<boolean>(false);
  const [showCustomDates, setShowCustomDates] = useState<boolean>(false);
  const [rangeStart, setRangeStart] = useState<number>(1);
  const [rangeEnd, setRangeEnd] = useState<number>(27);
  const [selectingEnd, setSelectingEnd] = useState<boolean>(false);

  const handleDayClick = (day: number) => {
    if (!selectingEnd) {
      setRangeStart(day);
      setRangeEnd(day);
      setSelectingEnd(true);
    } else {
      if (day < rangeStart) {
        setRangeEnd(rangeStart);
        setRangeStart(day);
      } else {
        setRangeEnd(day);
      }
      setSelectingEnd(false);
    }
  };

  if (rangeEnd < rangeStart && !showCustomDates) {
    return (
      <AdminEmptyState
        title="No data for these dates"
        description="Choose a longer or different period."
        actionLabel="Choose dates"
        onAction={() => setShowCustomDates(true)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:min-h-[calc(100vh-84px)]">
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {(["This month", "Last 7 days", "Custom"] as const).map((tab) => {
            const active = period === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setPeriod(tab);
                  if (tab === "Custom") setShowCustomDates(true);
                }}
                className={`rounded-full px-4 py-1.5 text-[11.5px] font-medium transition ${
                  active
                    ? "bg-[#414c3c] text-white"
                    : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                }`}
              >
                {tab === "Custom" ? "Custom ▾" : tab}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              showAdminToast("Export started", "The file downloads when it is ready.");
              setToast(`Exported CSV report for ${period} (HSR Layout).`);
            }}
            className="rounded-full border border-[#414c3c]/60 bg-white px-4 py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              showAdminToast("Export started", "The file downloads when it is ready.");
              setToast(`Exported PDF report for ${period} (HSR Layout).`);
            }}
            className="rounded-full border border-[#414c3c]/60 bg-white px-4 py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            Export PDF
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

      {/* 3x2 Grid */}
      <div className="grid flex-1 grid-cols-1 gap-3 lg:grid-cols-3">
        {/* Card 1: Acquisition */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
          <h2 className="text-[14px] font-semibold text-[#1a1818]">Acquisition</h2>
          <MetricList items={ACQUISITION_METRICS} />
        </section>

        {/* Card 2: Subscriptions */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
          <h2 className="text-[14px] font-semibold text-[#1a1818]">Subscriptions</h2>
          <MetricList items={SUBSCRIPTION_METRICS} />
        </section>

        {/* Card 3: Revenue and finance */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
          <h2 className="text-[14px] font-semibold text-[#1a1818]">Revenue and finance</h2>
          <MetricList items={REVENUE_METRICS} />
        </section>

        {/* Card 4: Operations */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
          <h2 className="text-[14px] font-semibold text-[#1a1818]">Operations</h2>
          <MetricList items={OPERATIONS_METRICS} />
        </section>

        {/* Card 5: Product */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
          <h2 className="text-[14px] font-semibold text-[#1a1818]">Product</h2>
          <MetricList items={PRODUCT_METRICS} />
        </section>

        {/* Card 6: About these figures */}
        <section className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
          <div>
            <h2 className="text-[14px] font-semibold text-[#1a1818]">About these figures</h2>
            <ul className="mt-2.5 space-y-2 text-[11.5px] leading-[16px] text-[#5a6554]">
              <li>Period: 1–27 January 2027.</li>
              <li>Test and cancelled payments are excluded.</li>
              <li>Wallet credits are never counted as revenue.</li>
              <li>Source of truth: orders, payments and wallet ledger records.</li>
              <li>Refresh time: not yet agreed.</li>
              <li>Targets: none until a baseline is approved.</li>
              <li>Exports depend on role permissions.</li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() => setShowDefinitions(true)}
            className="mt-3 w-full rounded-full border border-[#414c3c]/60 bg-white py-2 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            View metric definitions
          </button>
        </section>
      </div>

      {/* Popup - Custom date range */}
      {showCustomDates ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="custom-dates-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCustomDates(false);
          }}
        >
          <div className="w-full max-w-[360px] rounded-[20px] bg-white p-6 shadow-2xl">
            <h3 id="custom-dates-title" className="text-[16px] font-semibold text-[#1a1818]">
              Choose dates
            </h3>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <span className="block text-[10.5px] text-[#7b7b7b]">From</span>
                <div className="mt-1 rounded-xl border border-[#d6cfc0] px-3 py-1.5 text-[12px] text-[#1a1818]">
                  {rangeStart} Jan 2027
                </div>
              </div>
              <div>
                <span className="block text-[10.5px] text-[#7b7b7b]">To</span>
                <div className="mt-1 rounded-xl border border-[#d6cfc0] px-3 py-1.5 text-[12px] text-[#1a1818]">
                  {rangeEnd} Jan 2027
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between px-1 text-[12.5px] font-medium text-[#1a1818]">
              <span className="text-[#7b7b7b]">‹</span>
              <span>January 2027</span>
              <span className="text-[#7b7b7b]">›</span>
            </div>

            <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10.5px] text-[#7b7b7b]">
              {(["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const).map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
              {/* Jan 1, 2027 is Friday => 4 empty cells (Mo-Th) */}
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={`empty-${i}`} />
              ))}
              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => {
                const isEdge = day === rangeStart || day === rangeEnd;
                const isInRange = day > rangeStart && day < rangeEnd;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => handleDayClick(day)}
                    className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full text-[11px] transition ${
                      isEdge
                        ? "bg-[#414c3c] font-semibold text-white"
                        : isInRange
                          ? "bg-[#eff2eb] text-[#1a1818]"
                          : "text-[#7b7b7b] hover:bg-[#f8f4ec]"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowCustomDates(false)}
                className="rounded-full border border-[#414c3c]/60 bg-white px-5 py-2 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCustomDates(false);
                  setToast(`Applied custom range: ${rangeStart} Jan 2027 – ${rangeEnd} Jan 2027.`);
                }}
                className="rounded-full bg-[#414c3c] px-6 py-2 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Popup - Metric definitions */}
      {showDefinitions ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDefinitions(false);
          }}
        >
          <div className="w-full max-w-[820px] rounded-[20px] bg-white p-6 shadow-2xl">
            <h3 className="text-[17px] font-semibold text-[#1a1818]">Metric definitions</h3>
            <p className="mt-0.5 text-[11px] font-medium text-[#b45309]">
              Draft wording. Source, statuses and refresh time need business approval.
            </p>

            <div className="mt-3 max-h-[65vh] overflow-x-auto overflow-y-auto">
              <table className="w-full min-w-[660px] text-left text-[11.5px]">
                <thead>
                  <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                    <th className="pb-2 font-medium">Measure</th>
                    <th className="pb-2 font-medium">Formula</th>
                    <th className="pb-2 font-medium">Counts</th>
                    <th className="pb-2 font-medium">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebe0c9]/60">
                  {[
                    ["Active subscriptions", "Status Active at period end", "Active only", "Subscriptions", false],
                    ["Renewal rate", "Renewed ÷ eligible to renew", "Ended in period", "Subscriptions", false],
                    ["Cancellation rate", "Cancelled ÷ active", "Approved cancellations", "Subscriptions", false],
                    ["Churn", "Not defined", "Needs approval", "Not set", true],
                    ["Collected payments", "Sum of verified payments", "Excludes failed and test", "Payment gateway", false],
                    ["Wallet credit issued", "Sum of credit entries", "Not counted as revenue", "Wallet ledger", true],
                    ["Trial to paid", "Trial buyers who bought a plan ÷ trial buyers", "Window not agreed", "Orders", false],
                    ["Plan builder completion", "Valid plans ÷ builder starts", "All starts", "Product analytics", false],
                    ["Payment success", "Successful ÷ eligible attempts", "Cancel rule not agreed", "Payment gateway", false],
                    ["Delivery completion", "Delivered ÷ (delivered + failed)", "Dispatched orders", "Orders", false],
                    ["Meal swap rate", "Changed before cut-off ÷ eligible", "Eligible meals", "Orders", false],
                    ["Support resolution", "Average, created to resolved", "Resolved tickets", "Tickets", false],
                  ].map(([measure, formula, counts, source, warn]) => (
                    <tr key={String(measure)}>
                      <td className="py-2 pr-3 font-medium text-[#1a1818]">{measure}</td>
                      <td
                        className={`py-2 pr-3 ${
                          measure === "Churn" ? "text-[#b45309]" : "text-[#1a1818]"
                        }`}
                      >
                        {formula}
                      </td>
                      <td className={`py-2 pr-3 ${warn ? "text-[#b45309]" : "text-[#1a1818]"}`}>
                        {counts}
                      </td>
                      <td
                        className={`py-2 ${
                          measure === "Churn" ? "text-[#b45309]" : "text-[#1a1818]"
                        }`}
                      >
                        {source}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowDefinitions(false)}
                className="rounded-full bg-[#414c3c] px-8 py-2 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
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
