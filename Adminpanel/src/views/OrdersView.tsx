"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import { AdminErrorState } from "@/components/AdminErrorState";
import { useAdminShell } from "@/components/AdminOutletContext";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  DailyOrderDto,
  OrdersPageDataDto,
  OrderUiStatus,
  SlotLabel,
} from "@/services/orders.service";

type SlotFilter = "All slots" | SlotLabel;

function statusBadgeClass(status: OrderUiStatus): string {
  switch (status) {
    case "Locked":
      return "bg-[#edeae1] text-[#6d685f]";
    case "In preparation":
      return "bg-[#fef3c7] text-[#b45309]";
    case "Prepared":
      return "bg-[#e7efe4] text-[#414c3c]";
    case "Dispatched":
      return "bg-[#eff4b8] text-[#414c3c]";
    case "Delivered":
      return "bg-[#dcfce7] text-[#15803d]";
    case "Failed delivery":
      return "bg-[#fee2e2] text-[#dc2626]";
  }
}

interface OrdersViewProps {
  initialData: OrdersPageDataDto;
}

export function OrdersView({ initialData }: OrdersViewProps) {
  const { selectedOutletId } = useAdminShell();
  const [data, setData] = useState<OrdersPageDataDto>(initialData);
  const [selectedDate, setSelectedDate] = useState<string>(initialData.selectedDate);
  const [slotFilter, setSlotFilter] = useState<SlotFilter>("All slots");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [inspectedOrder, setInspectedOrder] = useState<DailyOrderDto | null>(null);
  const isFirstRender = useRef(true);

  const fetchOrders = useCallback(
    async (dateStr: string, outletId: string, showSpinner = false) => {
      if (showSpinner) setLoading(true);
      try {
        const params = new URLSearchParams();
        if (dateStr) params.set("date", dateStr);
        if (outletId && outletId !== "all") params.set("outletId", outletId);
        const res = await fetch(`/api/orders?${params.toString()}`, { cache: "no-store" });
        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error ?? "Failed to load daily orders");
        }
        const json = (await res.json()) as OrdersPageDataDto;
        setData(json);
        setLoadError(null);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : "Failed to load daily orders");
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
    void fetchOrders(selectedDate, selectedOutletId, true);
  }, [selectedDate, selectedOutletId, fetchOrders]);

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null =
      null;
    try {
      const supabase = createSupabaseBrowserClient();
      const handleRealtime = () => {
        void fetchOrders(selectedDate, selectedOutletId, false);
      };
      channel = supabase
        .channel("admin-orders-live")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "meal_orders" },
          handleRealtime,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "meal_selections" },
          handleRealtime,
        )
        .subscribe();
    } catch {
      // Ignore realtime init errors
    }

    return () => {
      if (channel) {
        try {
          const supabase = createSupabaseBrowserClient();
          void supabase.removeChannel(channel);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [selectedDate, selectedOutletId, fetchOrders]);

  const filteredOrders = useMemo(() => {
    if (slotFilter === "All slots") return data.orders;
    return data.orders.filter((o) => o.slot === slotFilter);
  }, [data.orders, slotFilter]);

  const summaryCounts = useMemo(() => {
    const counts = {
      locked: 0,
      inPreparation: 0,
      prepared: 0,
      dispatched: 0,
      delivered: 0,
      failed: 0,
    };
    for (const o of filteredOrders) {
      if (o.status === "Locked") counts.locked += 1;
      else if (o.status === "In preparation") counts.inPreparation += 1;
      else if (o.status === "Prepared") counts.prepared += 1;
      else if (o.status === "Dispatched") counts.dispatched += 1;
      else if (o.status === "Delivered") counts.delivered += 1;
      else if (o.status === "Failed delivery") counts.failed += 1;
    }
    return counts;
  }, [filteredOrders]);

  const failedOrders = useMemo(
    () => filteredOrders.filter((o) => o.status === "Failed delivery"),
    [filteredOrders],
  );

  const transitionOrder = async (
    order: DailyOrderDto,
    nextStatus: "in_preparation" | "prepared" | "dispatched",
    toastLabel: string,
  ) => {
    if (updatingOrderId) return;
    setUpdatingOrderId(order.id);
    try {
      const res = await fetch(`/api/orders/${order.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nextStatus }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error ?? "Failed to update order status");
      }
      showAdminToast(`${order.displayCode} · ${toastLabel}`, `${order.customerName} (${order.mealName})`);
      await fetchOrders(selectedDate, selectedOutletId, false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update order status";
      showAdminToast(msg, "error");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleDownloadManifest = () => {
    if (filteredOrders.length === 0) {
      showAdminToast("No orders to export", "Select a date or slot with scheduled orders.");
      return;
    }
    const headers = ["Order", "Customer", "Phone", "Outlet", "Slot", "Meal", "Status", "Notes", "Address"];
    const rows = filteredOrders.map((o) => [
      o.displayCode,
      o.customerName,
      o.customerPhone,
      o.outlet,
      o.slot,
      o.mealName,
      o.status,
      o.notes ?? "",
      o.addressText,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `drdiet-manifest-${selectedDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showAdminToast("Delivery manifest downloaded", `${filteredOrders.length} orders exported.`);
  };

  const renderActionButton = (order: DailyOrderDto) => {
    const busy = updatingOrderId === order.id;
    switch (order.status) {
      case "Prepared":
        return (
          <button
            type="button"
            disabled={busy}
            onClick={() => void transitionOrder(order, "dispatched", "Dispatched")}
            className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-1 text-[11px] font-medium text-white transition hover:bg-[#343d30] disabled:opacity-50"
          >
            {busy ? "..." : "Dispatch"}
          </button>
        );
      case "In preparation":
        return (
          <button
            type="button"
            disabled={busy}
            onClick={() => void transitionOrder(order, "prepared", "Marked Prepared")}
            className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-1 text-[11px] font-medium text-white transition hover:bg-[#343d30] disabled:opacity-50"
          >
            {busy ? "..." : "Ready"}
          </button>
        );
      case "Locked":
        return (
          <button
            type="button"
            disabled={busy}
            onClick={() => void transitionOrder(order, "in_preparation", "Preparation Started")}
            className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-1 text-[11px] font-medium text-white transition hover:bg-[#343d30] disabled:opacity-50"
          >
            {busy ? "..." : "Start"}
          </button>
        );
      case "Failed delivery":
        return (
          <button
            type="button"
            disabled={busy}
            onClick={() => void transitionOrder(order, "dispatched", "Dispatched for Retry")}
            className="cursor-pointer rounded-full border border-[#dc2626] bg-white px-4 py-1 text-[11px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2] disabled:opacity-50"
          >
            {busy ? "..." : "Retry"}
          </button>
        );
      case "Dispatched":
      case "Delivered":
        return (
          <button
            type="button"
            onClick={() => setInspectedOrder(order)}
            className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-4 py-1 text-[11px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            View
          </button>
        );
    }
  };

  if (loadError && data.orders.length === 0) {
    return (
      <AdminErrorState
        title="Unable to load daily orders"
        description={loadError}
        onRetry={() => void fetchOrders(selectedDate, selectedOutletId, true)}
      />
    );
  }

  return (
    <div className="w-full space-y-3.5">
      {loadError ? (
        <div className="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-2 text-[12px] text-[#b91c1c]">
          {loadError}
        </div>
      ) : null}

      {/* Top Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[#ebe0c9] bg-white p-1">
            {data.dateTabs.map((tab) => {
              const active = selectedDate === tab.date;
              return (
                <button
                  key={tab.date}
                  type="button"
                  onClick={() => setSelectedDate(tab.date)}
                  className={`cursor-pointer rounded-full px-3.5 py-1 text-[11.5px] font-medium transition ${
                    active
                      ? "bg-[#414c3c] text-white"
                      : "text-[#5a6554] hover:bg-[#f8f4ec] hover:text-[#1a1818]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="inline-flex rounded-full border border-[#ebe0c9] bg-white p-1">
            {(["All slots", "Breakfast", "Lunch", "Dinner", "Snack"] as const).map((slot) => {
              const active = slotFilter === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setSlotFilter(slot)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium transition ${
                    active
                      ? "bg-[#e2e573] text-[#1a1818]"
                      : "text-[#5a6554] hover:bg-[#f8f4ec] hover:text-[#1a1818]"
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
          onClick={handleDownloadManifest}
          className="cursor-pointer rounded-full border border-[#414c3c] bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
        >
          Delivery manifest
        </button>
      </div>

      {/* 6 Summary Status Cards */}
      <section
        aria-label="Order status summary"
        className={`grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-3 lg:grid-cols-6 ${
          loading ? "opacity-60" : "opacity-100"
        }`}
      >
        {(
          [
            { label: "Locked", value: summaryCounts.locked, tone: "default" },
            { label: "In preparation", value: summaryCounts.inPreparation, tone: "default" },
            { label: "Prepared", value: summaryCounts.prepared, tone: "default" },
            { label: "Dispatched", value: summaryCounts.dispatched, tone: "default" },
            { label: "Delivered", value: summaryCounts.delivered, tone: "default" },
            {
              label: "Failed delivery",
              value: summaryCounts.failed,
              tone: summaryCounts.failed > 0 ? "danger" : "default",
            },
          ] as const
        ).map((card) => (
          <div
            key={card.label}
            className="rounded-[14px] border border-[#ebe0c9] bg-white px-4 py-3"
          >
            <p className="text-[11px] font-medium text-[#7b7b7b]">{card.label}</p>
            <p
              className={`mt-1 text-[22px] leading-[26px] font-semibold tabular-nums ${
                card.tone === "danger" ? "text-[#dc2626]" : "text-[#1a1818]"
              }`}
            >
              {card.value}
            </p>
          </div>
        ))}
      </section>

      {/* Main Content: Orders Table (left) + Production Totals & Exceptions (right) */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_440px]">
        {/* Left: Orders Table */}
        <section
          aria-label="Daily orders table"
          className={`flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3 transition-opacity ${
            loading ? "opacity-60" : "opacity-100"
          }`}
        >
          {filteredOrders.length === 0 ? (
            <div className="py-8">
              <AdminEmptyState
                title="No orders for this date and slot"
                description="Scheduled subscription meals will appear here automatically."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-[12px]">
                <thead>
                  <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                    <th className="pb-2 font-medium">Order</th>
                    <th className="pb-2 font-medium">Customer</th>
                    <th className="pb-2 font-medium">Outlet</th>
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
                        {order.displayCode}
                      </td>
                      <td className="py-2">
                        <p className="text-[12px] font-medium text-[#1a1818]">
                          {order.customerName}
                        </p>
                        <p className="text-[10.5px] text-[#8d887e]">{order.customerPhone}</p>
                      </td>
                      <td className="py-2 text-[11.5px] text-[#5a6554]">{order.outlet}</td>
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
          )}

          <div className="mt-2 border-t border-[#ebe0c9]/70 pt-2">
            <p className="text-[11px] text-[#7b7b7b]">
              Showing {filteredOrders.length} of {data.orders.length} orders
            </p>
          </div>
        </section>

        {/* Right: Production Totals & Exceptions */}
        <aside aria-label="Production totals and exceptions" className="flex flex-col gap-3.5">
          {/* Production Totals Card */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3.5">
            <h2 className="text-[14px] font-semibold text-[#1a1818]">Production totals</h2>
            {data.productionTotals.length === 0 ? (
              <p className="mt-3 py-3 text-center text-[11.5px] text-[#7b7b7b]">
                No meals scheduled for this date.
              </p>
            ) : (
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
                  {data.productionTotals.map((row) => (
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
                    <td className="pt-2 text-right tabular-nums">{data.totalsSummary.bfast}</td>
                    <td className="pt-2 text-right tabular-nums">{data.totalsSummary.lunch}</td>
                    <td className="pt-2 text-right tabular-nums">{data.totalsSummary.total}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </section>

          {/* Exceptions Card */}
          <section className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3.5">
            <div>
              <h2 className="text-[14px] font-semibold text-[#1a1818]">Exceptions</h2>

              {failedOrders.length === 0 ? (
                <p className="mt-3 text-[11.5px] text-[#7b7b7b]">
                  No failed deliveries or exceptions for this view.
                </p>
              ) : (
                <div className="mt-2.5 space-y-2">
                  {failedOrders.map((errOrder) => (
                    <div key={errOrder.id} className="rounded-xl bg-[#fef2f2] px-3.5 py-2.5">
                      <p className="text-[11.5px] font-semibold text-[#dc2626]">
                        Failed delivery · {errOrder.displayCode}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#5a6554]">
                        {errOrder.customerName} · {errOrder.outlet} · {errOrder.slot}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-[#8d887e]">
                        Retry dispatch or contact customer
                      </p>
                    </div>
                  ))}
                </div>
              )}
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
          aria-label={`Order ${inspectedOrder.displayCode} details`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
        >
          <div className="w-full max-w-md rounded-[18px] border border-[#ebe0c9] bg-white p-5 shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-semibold text-[#1a1818]">
                  Order {inspectedOrder.displayCode}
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
              <div className="flex justify-between gap-3">
                <dt className="text-[#7b7b7b]">Meal</dt>
                <dd className="font-medium text-[#1a1818]">{inspectedOrder.mealName}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#7b7b7b]">Slot</dt>
                <dd className="font-medium text-[#1a1818]">{inspectedOrder.slot}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#7b7b7b]">Notes</dt>
                <dd className="font-medium text-[#1a1818]">{inspectedOrder.notes ?? "None"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-[#7b7b7b]">Address</dt>
                <dd className="text-right font-medium text-[#1a1818]">
                  {inspectedOrder.addressText}
                </dd>
              </div>
            </dl>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setInspectedOrder(null)}
                className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-1.5 text-[12px] font-medium text-white hover:bg-[#343d30]"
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
