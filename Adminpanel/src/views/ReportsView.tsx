"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { showAdminToast } from "@/components/AdminToast";
import { useAdminShell } from "@/components/AdminOutletContext";
import type { MetricRowDto, ReportsDataDto } from "@/services/reports.service";

type PeriodKey = "month" | "7d" | "custom";

function MetricList({ items }: { items: MetricRowDto[] }) {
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
              m.isMissing ? "text-[#b45309]" : "text-[#1a1818]"
            }`}
          >
            {m.value}
          </span>
        </div>
      ))}
    </div>
  );
}

interface ReportsViewProps {
  initialData: ReportsDataDto;
}

export function ReportsView({ initialData }: ReportsViewProps) {
  const { selectedOutletId } = useAdminShell();
  const [data, setData] = useState<ReportsDataDto>(initialData);
  const [period, setPeriod] = useState<PeriodKey>("month");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [showDefinitions, setShowDefinitions] = useState(false);
  const isFirstRender = useRef(true);

  const fetchReports = useCallback(
    async (nextPeriod: PeriodKey, from: string, to: string, outletId: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ period: nextPeriod });
        if (nextPeriod === "custom" && from && to) {
          params.set("from", from);
          params.set("to", to);
        }
        if (outletId && outletId !== "all") {
          params.set("outletId", outletId);
        }
        const res = await fetch(`/api/reports?${params.toString()}`, { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as ReportsDataDto;
        setData(json);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      if (selectedOutletId === "all") return;
    }
    void fetchReports(period, fromDate, toDate, selectedOutletId);
  }, [period, fromDate, toDate, selectedOutletId, fetchReports]);

  const handleExportCsv = () => {
    const sections = [
      { title: "Acquisition", rows: data.acquisition },
      { title: "Subscriptions", rows: data.subscriptions },
      { title: "Revenue and finance", rows: data.revenue },
      { title: "Operations", rows: data.operations },
      { title: "Product", rows: data.product },
    ];
    const lines = [["Section", "Metric", "Value", "Description"]];
    for (const sec of sections) {
      for (const r of sec.rows) {
        lines.push([sec.title, r.label, r.value, r.sub]);
      }
    }
    const csv = lines
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `drdiet-reports-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showAdminToast("CSV exported", "All live metrics downloaded.");
  };

  return (
    <div className="w-full space-y-3.5">
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[#ebe0c9] bg-white p-1">
            {(
              [
                { key: "month", label: "This month" },
                { key: "7d", label: "Last 7 days" },
                { key: "custom", label: "Custom" },
              ] as const
            ).map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPeriod(p.key)}
                className={`cursor-pointer rounded-full px-3.5 py-1 text-[11.5px] font-medium transition ${
                  period === p.key
                    ? "bg-[#414c3c] text-white"
                    : "text-[#5a6554] hover:text-[#1a1818]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {period === "custom" ? (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                aria-label="From date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-8 rounded-full border border-[#d6cfc0] bg-white px-3 text-[11.5px]"
              />
              <span className="text-[11px] text-[#7b7b7b]">to</span>
              <input
                type="date"
                aria-label="To date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-8 rounded-full border border-[#d6cfc0] bg-white px-3 text-[11.5px]"
              />
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1.5 text-[11.5px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1.5 text-[11.5px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
          >
            Export PDF
          </button>
        </div>
      </div>

      {/* 6 Report Cards */}
      <div
        className={`grid grid-cols-1 gap-3.5 transition-opacity md:grid-cols-2 lg:grid-cols-3 ${
          loading ? "opacity-60" : "opacity-100"
        }`}
      >
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <h2 className="text-[14px] font-semibold text-[#1a1818]">Acquisition</h2>
          <MetricList items={data.acquisition} />
        </section>

        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <h2 className="text-[14px] font-semibold text-[#1a1818]">Subscriptions</h2>
          <MetricList items={data.subscriptions} />
        </section>

        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <h2 className="text-[14px] font-semibold text-[#1a1818]">Revenue and finance</h2>
          <MetricList items={data.revenue} />
        </section>

        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <h2 className="text-[14px] font-semibold text-[#1a1818]">Operations</h2>
          <MetricList items={data.operations} />
        </section>

        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <h2 className="text-[14px] font-semibold text-[#1a1818]">Product</h2>
          <MetricList items={data.product} />
        </section>

        <section className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <div>
            <h2 className="text-[14px] font-semibold text-[#1a1818]">About these figures</h2>
            <ul className="mt-2.5 space-y-1.5 text-[11px] text-[#5a6554]">
              <li>Period: {data.periodLabel}.</li>
              <li>Test and cancelled payments are excluded.</li>
              <li>Wallet credits are never counted as revenue.</li>
              <li>Source of truth: orders, payments and wallet ledger records.</li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() => setShowDefinitions(true)}
            className="mt-4 w-full cursor-pointer rounded-full border border-[#d6cfc0] bg-white py-1.5 text-[11.5px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
          >
            View metric definitions
          </button>
        </section>
      </div>

      {showDefinitions ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDefinitions(false);
          }}
        >
          <div className="w-full max-w-md rounded-[20px] border border-[#ebe0c9] bg-white p-5 shadow-2xl">
            <h3 className="text-[16px] font-semibold text-[#1a1818]">Metric definitions</h3>
            <ul className="mt-3 space-y-2 text-[12px] text-[#5a6554]">
              <li>
                <strong className="text-[#1a1818]">Collected payments:</strong> Sum of verified
                records in `payments` within the selected IST period.
              </li>
              <li>
                <strong className="text-[#1a1818]">Wallet credits issued:</strong> Append-only
                `credit` entries in `wallet_transactions` (never counted as revenue).
              </li>
              <li>
                <strong className="text-[#1a1818]">Delivery completion:</strong> `delivered` ÷
                (`delivered` + `failed_delivery`) in `meal_orders`.
              </li>
            </ul>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowDefinitions(false)}
                className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-1.5 text-[12px] font-medium text-white"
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
