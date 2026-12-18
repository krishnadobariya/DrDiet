"use client";

import React, { useState } from "react";
import Link from "next/link";

interface FailedDeliveryRow {
  date: string;
  orderId: string;
  customer: string;
  area: string;
  reason: string;
  slot: "Breakfast" | "Lunch";
  outcome: "Open" | "Redelivered" | "Credited";
}

const FAILED_ROWS: FailedDeliveryRow[] = [
  {
    date: "27 Jan",
    orderId: "O-27058",
    customer: "Vikram Iyer",
    area: "Koramangala",
    reason: "Customer not reachable",
    slot: "Breakfast",
    outcome: "Open",
  },
  {
    date: "25 Jan",
    orderId: "O-26981",
    customer: "Sana Khan",
    area: "BTM Layout",
    reason: "Address not found",
    slot: "Lunch",
    outcome: "Redelivered",
  },
  {
    date: "22 Jan",
    orderId: "O-26870",
    customer: "Rahul Menon",
    area: "Koramangala",
    reason: "No rider available",
    slot: "Lunch",
    outcome: "Credited",
  },
  {
    date: "20 Jan",
    orderId: "O-26742",
    customer: "Neha Rao",
    area: "Bellandur",
    reason: "Customer not reachable",
    slot: "Breakfast",
    outcome: "Redelivered",
  },
  {
    date: "18 Jan",
    orderId: "O-26655",
    customer: "Lata Joshi",
    area: "Bellandur",
    reason: "Rider delayed",
    slot: "Lunch",
    outcome: "Credited",
  },
  {
    date: "14 Jan",
    orderId: "O-26431",
    customer: "Meera Das",
    area: "HSR Layout",
    reason: "Address not found",
    slot: "Lunch",
    outcome: "Redelivered",
  },
  {
    date: "11 Jan",
    orderId: "O-26290",
    customer: "Arjun Shetty",
    area: "HSR Layout",
    reason: "No rider available",
    slot: "Breakfast",
    outcome: "Credited",
  },
  {
    date: "6 Jan",
    orderId: "O-26077",
    customer: "Karan Gupta",
    area: "BTM Layout",
    reason: "Rider delayed",
    slot: "Lunch",
    outcome: "Credited",
  },
];

export function FailedDeliveriesView() {
  const [toast, setToast] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-3.5 lg:min-h-[calc(100vh-84px)]">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Link
          href="/reports"
          className="rounded-full border border-[#414c3c]/60 bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
        >
          Back to reports
        </Link>

        <button
          type="button"
          onClick={() => setToast("Exported failed deliveries CSV (1–27 January 2027).")}
          className="rounded-full border border-[#414c3c]/60 bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
        >
          Export CSV
        </button>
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

      {/* Main Table Card */}
      <section
        aria-label="Failed deliveries drill-down"
        className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4"
      >
        <div>
          <h2 className="text-[14px] font-semibold text-[#1a1818]">8 of 14 shown</h2>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[11px] font-medium text-[#8d887e]">
                  <th className="pb-2.5 font-medium">Date</th>
                  <th className="pb-2.5 font-medium">Order</th>
                  <th className="pb-2.5 font-medium">Customer</th>
                  <th className="pb-2.5 font-medium">Area</th>
                  <th className="pb-2.5 font-medium">Reason recorded</th>
                  <th className="pb-2.5 font-medium">Slot</th>
                  <th className="pb-2.5 font-medium">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {FAILED_ROWS.map((row) => (
                  <tr key={row.orderId} className="hover:bg-[#fcfaf6]">
                    <td className="py-3 text-[#5a6554]">{row.date}</td>
                    <td className="py-3 text-[#5a6554] tabular-nums">{row.orderId}</td>
                    <td className="py-3 font-medium text-[#1a1818]">{row.customer}</td>
                    <td className="py-3 text-[#5a6554]">{row.area}</td>
                    <td className="py-3 text-[#1a1818]">{row.reason}</td>
                    <td className="py-3 text-[#5a6554]">{row.slot}</td>
                    <td
                      className={`py-3 font-medium ${
                        row.outcome === "Open" ? "text-[#b45309]" : "text-[#1a1818]"
                      }`}
                    >
                      {row.outcome}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <p className="mt-3 text-[11px] text-[#8d887e]">
          Reasons and outcomes are sample values.
        </p>
      </section>
    </div>
  );
}
