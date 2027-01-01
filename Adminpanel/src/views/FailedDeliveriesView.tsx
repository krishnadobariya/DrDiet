"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import type { FailedDeliveryRowDto } from "@/services/reports.service";

interface FailedDeliveriesViewProps {
  initialRows: FailedDeliveryRowDto[];
}

export function FailedDeliveriesView({ initialRows }: FailedDeliveriesViewProps) {
  const [slotFilter, setSlotFilter] = useState("All");
  const [areaFilter, setAreaFilter] = useState("All");

  const areaOptions = useMemo(
    () => ["All", ...Array.from(new Set(initialRows.map((r) => r.area))).sort()],
    [initialRows],
  );

  const filtered = useMemo(() => {
    return initialRows.filter((r) => {
      if (slotFilter !== "All" && r.slot !== slotFilter) return false;
      if (areaFilter !== "All" && r.area !== areaFilter) return false;
      return true;
    });
  }, [initialRows, slotFilter, areaFilter]);

  return (
    <div className="w-full space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LuxurySelect
            value={slotFilter}
            onChange={(e) => setSlotFilter(e.target.value)}
            className="h-9 rounded-full border border-[#d6cfc0] bg-white px-3.5 text-[12px] font-medium"
          >
            <option value="All">All slots</option>
            <option value="Breakfast">Breakfast</option>
            <option value="Lunch">Lunch</option>
            <option value="Dinner">Dinner</option>
          </LuxurySelect>

          <LuxurySelect
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="h-9 rounded-full border border-[#d6cfc0] bg-white px-3.5 text-[12px] font-medium"
          >
            {areaOptions.map((a) => (
              <option key={a} value={a}>
                {a === "All" ? "All areas" : a}
              </option>
            ))}
          </LuxurySelect>
        </div>

        <Link
          href="/reports"
          className="rounded-full border border-[#d6cfc0] bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
        >
          ← Back to reports
        </Link>
      </div>

      <section className="rounded-[18px] border border-[#ebe0c9] bg-white p-5">
        {filtered.length === 0 ? (
          <AdminEmptyState
            title="No failed deliveries"
            description="No orders are currently marked as failed_delivery."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[580px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                  <th className="pb-2">Date</th>
                  <th className="pb-2">Order</th>
                  <th className="pb-2">Customer</th>
                  <th className="pb-2">Area</th>
                  <th className="pb-2">Slot</th>
                  <th className="pb-2">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 text-[#7b7b7b]">{r.date}</td>
                    <td className="py-2.5 font-medium text-[#1a1818]">{r.orderCode}</td>
                    <td className="py-2.5 font-medium text-[#1a1818]">{r.customer}</td>
                    <td className="py-2.5 text-[#5a6554]">{r.area}</td>
                    <td className="py-2.5 text-[#5a6554]">{r.slot}</td>
                    <td className="py-2.5">
                      <span className="rounded-full bg-[#fee2e2] px-2.5 py-0.5 text-[10.5px] font-medium text-[#dc2626]">
                        {r.outcome}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
