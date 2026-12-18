"use client";

import React, { useState } from "react";
import Link from "next/link";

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
                onClick={() => setPeriod(tab)}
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
            onClick={() => setToast(`Exported CSV report for ${period} (HSR Layout).`)}
            className="rounded-full border border-[#414c3c]/60 bg-white px-4 py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setToast(`Exported PDF report for ${period} (HSR Layout).`)}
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

      {/* Metric Definitions Modal */}
      {showDefinitions ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
        >
          <div className="w-full max-w-md rounded-[18px] border border-[#ebe0c9] bg-white p-5 shadow-lg">
            <h3 className="text-[16px] font-semibold text-[#1a1818]">Metric definitions</h3>
            <ul className="mt-3 space-y-2 text-[12px] text-[#5a6554]">
              <li>
                <strong className="text-[#1a1818]">Collected payments:</strong> Gateway-verified
                settlements including GST, excluding test and reversed transactions.
              </li>
              <li>
                <strong className="text-[#1a1818]">Wallet credits:</strong> Tracked in the
                append-only wallet ledger; never counted as revenue.
              </li>
              <li>
                <strong className="text-[#1a1818]">Delivery completion:</strong> Confirmed
                delivered orders divided by delivered plus failed orders.
              </li>
            </ul>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowDefinitions(false)}
                className="rounded-full bg-[#414c3c] px-4 py-1.5 text-[12px] font-medium text-white"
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
