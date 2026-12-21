"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useAdminShell } from "@/components/AdminOutletContext";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  KitchenPageDataDto,
  KitchenSlotLabel,
  ProductionRowDto,
} from "@/services/kitchen.service";

interface KitchenViewProps {
  initialData: KitchenPageDataDto;
}

const SLOTS: KitchenSlotLabel[] = ["Breakfast", "Lunch", "Dinner"];

function escapeCsv(value: string | number): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function KitchenView({ initialData }: KitchenViewProps) {
  const { selectedOutletId } = useAdminShell();
  const [data, setData] = useState<KitchenPageDataDto>(initialData);
  const [serviceDate, setServiceDate] = useState<string>(initialData.serviceDate);
  const [slot, setSlot] = useState<KitchenSlotLabel>("Lunch");
  const [loading, setLoading] = useState<boolean>(false);
  const [markingMeal, setMarkingMeal] = useState<string | null>(null);
  const isFirstOutletMount = useRef(true);

  const fetchKitchenData = useCallback(
    async (targetDate: string, outletId: string | null, silent = false) => {
      if (!silent) {
        setLoading(true);
      }
      try {
        const params = new URLSearchParams({ date: targetDate });
        if (outletId) {
          params.set("outletId", outletId);
        }
        const res = await fetch(`/api/kitchen?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          const errJson = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(errJson?.error ?? "Failed to load kitchen data");
        }
        const nextData = (await res.json()) as KitchenPageDataDto;
        setData(nextData);
      } catch (err) {
        showAdminToast(
          "Kitchen refresh failed",
          err instanceof Error ? err.message : "Could not load kitchen data"
        );
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    []
  );

  // Refetch when selectedOutletId changes after initial mount
  useEffect(() => {
    if (isFirstOutletMount.current) {
      isFirstOutletMount.current = false;
      return;
    }
    void fetchKitchenData(serviceDate, selectedOutletId);
  }, [selectedOutletId, serviceDate, fetchKitchenData]);

  // Supabase Realtime subscription on meal_orders and meal_selections
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel("kitchen-live-updates")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "meal_orders" },
        () => {
          void fetchKitchenData(serviceDate, selectedOutletId, true);
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "meal_selections" },
        () => {
          void fetchKitchenData(serviceDate, selectedOutletId, true);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [serviceDate, selectedOutletId, fetchKitchenData]);

  const handleDateChange = (nextDate: string) => {
    if (!nextDate) return;
    setServiceDate(nextDate);
    void fetchKitchenData(nextDate, selectedOutletId);
  };

  const production = useMemo(
    () => data.production.filter((row) => row.slot === slot),
    [data.production, slot]
  );

  const allergyOrders = useMemo(
    () => data.allergyOrders.filter((row) => row.slot === slot),
    [data.allergyOrders, slot]
  );

  const totals = useMemo(() => {
    return production.reduce(
      (acc, row) => {
        acc.total += row.total;
        acc.notStarted += row.notStarted;
        acc.inPrep += row.inPrep;
        acc.ready += row.ready;
        acc.sent += row.sent;
        return acc;
      },
      { total: 0, notStarted: 0, inPrep: 0, ready: 0, sent: 0 }
    );
  }, [production]);

  const markReady = async (row: ProductionRowDto) => {
    if (row.readyableOrderIds.length === 0) return;
    setMarkingMeal(row.meal);
    try {
      const res = await fetch("/api/kitchen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderIds: row.readyableOrderIds,
          mealName: row.meal,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        updatedCount?: number;
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(json?.error ?? "Failed to mark orders ready");
      }
      showAdminToast(
        "Marked ready",
        `${json?.updatedCount ?? row.readyableOrderIds.length} ${row.meal} order(s) moved to Ready.`
      );
      await fetchKitchenData(serviceDate, selectedOutletId, true);
    } catch (err) {
      showAdminToast(
        "Update failed",
        err instanceof Error ? err.message : "Could not update order status"
      );
    } finally {
      setMarkingMeal(null);
    }
  };

  const handlePrintSheet = () => {
    window.print();
  };

  const handleDownloadManifest = () => {
    const lines: string[] = [
      `Kitchen Manifest,${escapeCsv(data.serviceDateLabel)},Slot,${escapeCsv(slot)}`,
      "",
      "Production Summary",
      "Meal,Total,Not started,In prep,Ready,Sent,Allergens",
      ...production.map((r) =>
        [
          escapeCsv(r.meal),
          r.total,
          r.notStarted,
          r.inPrep,
          r.ready,
          r.sent,
          escapeCsv(r.allergen),
        ].join(",")
      ),
      "",
      "Allergy and Special Instructions",
      "Order,Customer,Meal,Instruction,Allergy,Status",
      ...allergyOrders.map((a) =>
        [
          escapeCsv(a.displayCode),
          escapeCsv(a.customer),
          escapeCsv(a.meal),
          escapeCsv(a.instruction),
          a.isAllergy ? "Yes" : "No",
          escapeCsv(a.status),
        ].join(",")
      ),
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `kitchen-manifest-${serviceDate}-${slot.toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showAdminToast(
      "Manifest exported",
      `Downloaded ${slot} manifest for ${data.serviceDateLabel}.`
    );
  };

  const breakfastFinished =
    data.breakfastSummary.total > 0 &&
    data.breakfastSummary.delivered + data.breakfastSummary.dispatched ===
      data.breakfastSummary.total;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={serviceDate}
            onChange={(e) => handleDateChange(e.target.value)}
            aria-label="Kitchen service date"
            className="h-9 rounded-full border border-[#E2D9C8] bg-white px-3.5 text-[12px] font-medium text-[#1F241C] focus:border-[#344028] focus:outline-none"
          />
          {SLOTS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSlot(s)}
              className={`h-9 rounded-full px-4 text-[12px] font-medium transition-colors ${
                slot === s
                  ? "bg-[#344028] text-white"
                  : "border border-[#E2D9C8] bg-white text-[#1F241C] hover:bg-[#FAF7F0]"
              }`}
            >
              {s}
            </button>
          ))}
          {loading && (
            <span className="ml-1 text-[11px] text-[#6B7263]">Updating…</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrintSheet}
            className="h-9 rounded-full border border-[#E2D9C8] bg-white px-4 text-[12px] font-medium text-[#1F241C] hover:bg-[#FAF7F0]"
          >
            Print production sheet
          </button>
          <button
            type="button"
            onClick={handleDownloadManifest}
            className="h-9 rounded-full border border-[#E2D9C8] bg-white px-4 text-[12px] font-medium text-[#1F241C] hover:bg-[#FAF7F0]"
          >
            Delivery manifest
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-[18px] border border-[#E2D9C8] bg-white p-4">
          <p className="text-[11px] text-[#6B7263]">{slot} orders</p>
          <p className="mt-1 text-[24px] font-semibold tabular-nums text-[#1F241C]">
            {totals.total}
          </p>
        </div>
        <div className="rounded-[18px] border border-[#E2D9C8] bg-white p-4">
          <p className="text-[11px] text-[#6B7263]">Not started</p>
          <p className="mt-1 text-[24px] font-semibold tabular-nums text-[#1F241C]">
            {totals.notStarted}
          </p>
        </div>
        <div className="rounded-[18px] border border-[#E2D9C8] bg-white p-4">
          <p className="text-[11px] text-[#6B7263]">In preparation</p>
          <p className="mt-1 text-[24px] font-semibold tabular-nums text-[#B45309]">
            {totals.inPrep}
          </p>
        </div>
        <div className="rounded-[18px] border border-[#E2D9C8] bg-white p-4">
          <p className="text-[11px] text-[#6B7263]">Ready</p>
          <p className="mt-1 text-[24px] font-semibold tabular-nums text-[#2E6F40]">
            {totals.ready}
          </p>
        </div>
        <div className="rounded-[18px] border border-[#E2D9C8] bg-white p-4">
          <p className="text-[11px] text-[#6B7263]">Dispatched</p>
          <p className="mt-1 text-[24px] font-semibold tabular-nums text-[#1F241C]">
            {totals.sent}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="rounded-[18px] border border-[#E2D9C8] bg-white p-5">
            <h2 className="text-[14px] font-semibold text-[#1F241C]">
              Production totals · {slot.toLowerCase()}
            </h2>
            {production.length === 0 ? (
              <div className="mt-4">
                <AdminEmptyState
                  title={`No ${slot.toLowerCase()} production orders`}
                  description={`No active ${slot.toLowerCase()} meals scheduled for ${data.serviceDateLabel}.`}
                />
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-[#EFE9DB] text-[11px] text-[#6B7263]">
                      <th className="py-2 font-medium">Meal</th>
                      <th className="py-2 font-medium">Total</th>
                      <th className="py-2 font-medium">Not started</th>
                      <th className="py-2 font-medium">In prep</th>
                      <th className="py-2 font-medium">Ready</th>
                      <th className="py-2 font-medium">Sent</th>
                      <th className="py-2 font-medium">Allergens</th>
                      <th className="py-2 font-medium text-right print:hidden" />
                    </tr>
                  </thead>
                  <tbody>
                    {production.map((r) => (
                      <tr
                        key={r.meal}
                        className="border-b border-[#F5F1E8] last:border-0"
                      >
                        <td className="py-3 font-medium text-[#1F241C]">
                          {r.meal}
                        </td>
                        <td className="py-3 font-semibold tabular-nums">
                          {r.total}
                        </td>
                        <td className="py-3 tabular-nums">{r.notStarted}</td>
                        <td className="py-3 tabular-nums">{r.inPrep}</td>
                        <td className="py-3 tabular-nums">{r.ready}</td>
                        <td className="py-3 tabular-nums">{r.sent}</td>
                        <td className="py-3">
                          {r.allergen && r.allergen !== "None" ? (
                            <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-medium text-[#92400E]">
                              {r.allergen}
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#6B7263]">
                              None
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right print:hidden">
                          <button
                            type="button"
                            onClick={() => void markReady(r)}
                            disabled={
                              r.readyableOrderIds.length === 0 ||
                              markingMeal === r.meal
                            }
                            className="h-7 rounded-full border border-[#D4CBB8] bg-white px-3 text-[11px] font-medium text-[#1F241C] hover:bg-[#FAF7F0] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {markingMeal === r.meal ? "Saving…" : "Mark ready"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-[11px] text-[#6B7263]">
              Mark ready moves the meals now in preparation to Ready.
            </p>
          </div>

          <div className="rounded-[18px] border border-[#E2D9C8] bg-white p-5">
            <h2 className="text-[14px] font-semibold text-[#1F241C]">
              Allergy and special instructions
            </h2>
            {allergyOrders.length === 0 ? (
              <div className="mt-4">
                <AdminEmptyState
                  title="No allergy or special instructions"
                  description={`No ${slot.toLowerCase()} orders on ${data.serviceDateLabel} have allergies or special notes.`}
                />
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-[#EFE9DB] text-[11px] text-[#6B7263]">
                      <th className="py-2 font-medium">Order</th>
                      <th className="py-2 font-medium">Customer</th>
                      <th className="py-2 font-medium">Meal</th>
                      <th className="py-2 font-medium">Instruction</th>
                      <th className="py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allergyOrders.map((o) => (
                      <tr
                        key={o.id}
                        className={`border-b border-[#F5F1E8] last:border-0 ${
                          o.isAllergy ? "bg-[#FEF2F2]" : ""
                        }`}
                      >
                        <td className="py-2.5 text-[#6B7263]">
                          {o.displayCode}
                        </td>
                        <td className="py-2.5 font-medium text-[#1F241C]">
                          {o.customer}
                        </td>
                        <td className="py-2.5">{o.meal}</td>
                        <td
                          className={`py-2.5 ${
                            o.isAllergy
                              ? "font-semibold text-[#B42318]"
                              : "text-[#4A5046]"
                          }`}
                        >
                          {o.instruction}
                        </td>
                        <td className="py-2.5 text-[#6B7263]">{o.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-[11px] text-[#6B7263]">
              Allergy orders are highlighted. Prepare them separately.
            </p>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-[18px] border border-[#E2D9C8] bg-white p-5">
            <h2 className="text-[14px] font-semibold text-[#1F241C]">
              Breakfast today
            </h2>
            <p className="mt-2 text-[12px] text-[#1F241C]">
              {data.breakfastSummary.total} orders ·{" "}
              {data.breakfastSummary.total === 0
                ? "no orders scheduled"
                : breakfastFinished
                ? "cooking finished"
                : "in progress"}
            </p>
            <p className="text-[11px] text-[#6B7263]">
              {data.breakfastSummary.delivered} delivered ·{" "}
              {data.breakfastSummary.dispatched} on the way ·{" "}
              {data.breakfastSummary.failed} failed
            </p>
            <Link
              href="/orders"
              className="mt-3 inline-block text-[12px] font-medium text-[#1F241C] hover:underline print:hidden"
            >
              Open daily orders
            </Link>
          </div>

          <div className="rounded-[18px] border border-[#E2D9C8] bg-white p-5">
            <h2 className="text-[14px] font-semibold text-[#1F241C]">
              Exceptions
            </h2>
            {data.exceptions.length === 0 ? (
              <p className="mt-3 text-[12px] text-[#6B7263]">
                No production or delivery exceptions for {data.serviceDateLabel}.
              </p>
            ) : (
              <div className="mt-3 space-y-2 text-[12px]">
                {data.exceptions.map((ex, idx) => {
                  const toneClass =
                    ex.tone === "red"
                      ? "bg-[#FEF2F2] text-[#B42318]"
                      : ex.tone === "amber"
                      ? "bg-[#FFFBEB] text-[#B45309]"
                      : "bg-[#F4F7F2] text-[#2F4F38]";
                  return (
                    <div
                      key={`${ex.title}-${idx}`}
                      className={`rounded-xl p-3 ${toneClass}`}
                    >
                      <p className="font-medium">{ex.title}</p>
                      <p className="text-[11px] opacity-85">{ex.detail}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-[18px] border border-[#E2D9C8] bg-white p-5">
            <h2 className="text-[14px] font-semibold text-[#1F241C]">
              Upcoming cut-offs
            </h2>
            <div className="mt-3 space-y-2 text-[12px]">
              {data.upcomingCutoffs.map((c) => (
                <div
                  key={c.label}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="text-[#1F241C]">{c.label}</span>
                  <span
                    className={
                      c.time === "Time not set"
                        ? "font-medium text-[#B45309]"
                        : "font-medium text-[#1F241C]"
                    }
                  >
                    {c.time}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-[#6B7263]">
              Counts can change until the cut-off.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
