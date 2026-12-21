"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import { useAdminShell } from "@/components/AdminOutletContext";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  DeliveryGroupDto,
  DeliveryPageDataDto,
  DeliveryUiStatus,
} from "@/services/delivery.service";

function statusPillClass(status: DeliveryUiStatus): string {
  switch (status) {
    case "Ready":
      return "bg-[#fef3c7] text-[#b45309]";
    case "Dispatched":
      return "bg-[#eff4b8] text-[#414c3c]";
    case "Failed":
      return "bg-[#fee2e2] text-[#dc2626]";
    case "Delivered":
      return "bg-[#dcfce7] text-[#15803d]";
  }
}

interface DeliveryViewProps {
  initialData: DeliveryPageDataDto;
}

export function DeliveryView({ initialData }: DeliveryViewProps) {
  const { selectedOutletId } = useAdminShell();
  const [data, setData] = useState<DeliveryPageDataDto>(initialData);
  const [serviceDate, setServiceDate] = useState(initialData.serviceDate);
  const [slotFilter, setSlotFilter] = useState("All");
  const [areaFilter, setAreaFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialData.groups[0]?.id ?? null,
  );
  const [busy, setBusy] = useState(false);

  // Manual fallback state
  const [carrier, setCarrier] = useState("");
  const [carrierRef, setCarrierRef] = useState("");
  const [manualReason, setManualReason] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);
  const [confirmManualOpen, setConfirmManualOpen] = useState(false);
  const [inspectedGroup, setInspectedGroup] = useState<DeliveryGroupDto | null>(null);
  const isFirstRender = useRef(true);

  const fetchDelivery = useCallback(async (dateStr: string, outletId: string) => {
    try {
      const params = new URLSearchParams();
      if (dateStr) params.set("date", dateStr);
      if (outletId && outletId !== "all") params.set("outletId", outletId);
      const res = await fetch(`/api/delivery?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as DeliveryPageDataDto;
      setData(json);
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      if (selectedOutletId === "all") return;
    }
    void fetchDelivery(serviceDate, selectedOutletId);
  }, [serviceDate, selectedOutletId, fetchDelivery]);

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null =
      null;
    try {
      const supabase = createSupabaseBrowserClient();
      const handleRealtime = () => {
        void fetchDelivery(serviceDate, selectedOutletId);
      };
      channel = supabase
        .channel("admin-delivery-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "delivery_groups" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "delivery_bookings" }, handleRealtime)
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
  }, [serviceDate, selectedOutletId, fetchDelivery]);

  const areaOptions = useMemo(
    () => ["All", ...Array.from(new Set(data.groups.map((g) => g.area))).sort()],
    [data.groups],
  );

  const filteredGroups = useMemo(() => {
    return data.groups.filter((g) => {
      if (slotFilter !== "All" && g.slot !== slotFilter) return false;
      if (areaFilter !== "All" && g.area !== areaFilter) return false;
      if (statusFilter !== "All" && g.status !== statusFilter) return false;
      return true;
    });
  }, [data.groups, slotFilter, areaFilter, statusFilter]);

  const counts = useMemo(
    () => ({
      ready: filteredGroups.filter((g) => g.status === "Ready").length,
      dispatched: filteredGroups.filter((g) => g.status === "Dispatched").length,
      delivered: filteredGroups.filter((g) => g.status === "Delivered").length,
      failed: filteredGroups.filter((g) => g.status === "Failed").length,
    }),
    [filteredGroups],
  );

  const selectedGroup: DeliveryGroupDto | null = useMemo(() => {
    if (filteredGroups.length === 0) return null;
    return filteredGroups.find((g) => g.id === selectedId) ?? filteredGroups[0] ?? null;
  }, [filteredGroups, selectedId]);

  const postDeliveryAction = async (
    payload: Record<string, unknown>,
    successTitle: string,
  ) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/delivery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Delivery action failed");
      showAdminToast(successTitle, "Synced with Supabase.");
      await fetchDelivery(serviceDate, selectedOutletId);
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Action failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadManifest = () => {
    if (filteredGroups.length === 0) {
      showAdminToast("No delivery groups", "Nothing to export for this date.");
      return;
    }
    const headers = ["Group", "Order", "Customer", "Area", "Meals", "Mode", "Booking Ref", "Status"];
    const rows = filteredGroups.map((g) => [
      g.displayCode,
      g.orderCode,
      g.customer,
      g.area,
      g.mealsSummary,
      g.mode,
      g.bookingRef,
      g.status,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `drdiet-delivery-${serviceDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showAdminToast("Manifest downloaded", `${filteredGroups.length} delivery groups exported.`);
  };

  return (
    <div className="w-full space-y-3.5">
      {/* Top Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="date"
          aria-label="Service date"
          value={serviceDate}
          onChange={(e) => setServiceDate(e.target.value)}
          className="h-9 rounded-full border border-[#d6cfc0] bg-white px-3.5 text-[12px] font-medium text-[#1a1818]"
        />

        <select
          aria-label="Filter by slot"
          value={slotFilter}
          onChange={(e) => setSlotFilter(e.target.value)}
          className="h-9 cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3.5 text-[12px] font-medium text-[#1a1818]"
        >
          <option value="All">All slots</option>
          <option value="Breakfast">Breakfast</option>
          <option value="Lunch">Lunch</option>
          <option value="Dinner">Dinner</option>
        </select>

        <select
          aria-label="Filter by area"
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value)}
          className="h-9 cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3.5 text-[12px] font-medium text-[#1a1818]"
        >
          {areaOptions.map((a) => (
            <option key={a} value={a}>
              {a === "All" ? "Area" : a}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3.5 text-[12px] font-medium text-[#1a1818]"
        >
          <option value="All">Status</option>
          <option value="Ready">Ready</option>
          <option value="Dispatched">Dispatched</option>
          <option value="Delivered">Delivered</option>
          <option value="Failed">Failed</option>
        </select>
      </div>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Ready to book", value: counts.ready, tone: "default" },
          { label: "Dispatched", value: counts.dispatched, tone: "default" },
          { label: "Delivered", value: counts.delivered, tone: "default" },
          {
            label: "Failed",
            value: counts.failed,
            tone: counts.failed > 0 ? "danger" : "default",
          },
        ].map((card) => (
          <article
            key={card.label}
            className="rounded-[14px] border border-[#ebe0c9]/70 bg-white px-4 py-3.5"
          >
            <p className="text-[11.5px] text-[#7b7b7b]">{card.label}</p>
            <p
              className={`mt-1 text-[24px] leading-[28px] font-semibold tabular-nums ${
                card.tone === "danger" ? "text-[#dc2626]" : "text-[#1a1818]"
              }`}
            >
              {card.value}
            </p>
          </article>
        ))}
      </section>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-[1fr_320px]">
        {/* Left Column */}
        <div className="space-y-3.5">
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
            {filteredGroups.length === 0 ? (
              <AdminEmptyState
                title="No delivery groups for this date"
                description="Delivery groups appear once daily meal orders are scheduled and grouped."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                      <th className="pb-2">Group</th>
                      <th className="pb-2">Customer and area</th>
                      <th className="pb-2">Meals</th>
                      <th className="pb-2">Mode</th>
                      <th className="pb-2">Booking ref</th>
                      <th className="pb-2">Status</th>
                      <th className="pb-2 text-right" aria-label="Action" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebe0c9]/70">
                    {filteredGroups.map((g) => {
                      const isSelected = selectedGroup?.id === g.id;
                      return (
                        <tr
                          key={g.id}
                          onClick={() => setSelectedId(g.id)}
                          className={`cursor-pointer transition ${
                            isSelected
                              ? g.status === "Failed"
                                ? "bg-[#fef2f2]"
                                : "bg-[#f8f4ec]"
                              : "hover:bg-[#fcfaf6]"
                          }`}
                        >
                          <td className="py-2.5 text-[11px] font-medium text-[#7b7b7b]">
                            {g.displayCode}
                          </td>
                          <td className="py-2.5">
                            <p className="font-medium text-[#1a1818]">{g.customer}</p>
                            <p className="text-[10.5px] text-[#8d887e]">{g.area}</p>
                          </td>
                          <td className="py-2.5 text-[#1a1818]">{g.mealsSummary}</td>
                          <td className="py-2.5 text-[#5a6554]">{g.mode}</td>
                          <td className="py-2.5 font-mono text-[11px] text-[#7b7b7b]">
                            {g.bookingRef}
                          </td>
                          <td className="py-2.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${statusPillClass(
                                g.status,
                              )}`}
                            >
                              {g.status}
                            </span>
                          </td>
                          <td className="py-2.5 text-right">
                            {g.status === "Ready" ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void postDeliveryAction(
                                    { action: "book", groupId: g.id },
                                    `Booked ${g.displayCode}`,
                                  );
                                }}
                                className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-1 text-[11px] font-medium text-white hover:bg-[#343d30] disabled:opacity-50"
                              >
                                Book
                              </button>
                            ) : g.status === "Failed" ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void postDeliveryAction(
                                    { action: "retry", groupId: g.id },
                                    `Retried booking for ${g.displayCode}`,
                                  );
                                }}
                                className="cursor-pointer rounded-full border border-[#dc2626] bg-white px-4 py-1 text-[11px] font-medium text-[#dc2626] hover:bg-[#fef2f2] disabled:opacity-50"
                              >
                                Retry
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedId(g.id);
                                  setInspectedGroup(g);
                                }}
                                className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-4 py-1 text-[11px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
                              >
                                {g.status === "Dispatched" ? "Track" : "View"}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 border-t border-[#ebe0c9]/70 pt-2.5 text-[11px] text-[#7b7b7b]">
              Showing {filteredGroups.length} delivery groups
            </p>
          </section>

          {/* Delivery partner: Pidge (DEMO) */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-[#1a1818]">Delivery partner: Pidge</h2>
              <span className="rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#b45309]">
                DEMO
              </span>
            </div>
            <p className="mt-1.5 text-[11.5px] text-[#5a6554]">
              Booking, live tracking and consolidated parcels use the mock Pidge adapter until
              live Pidge API credentials are configured.
            </p>
            <p className="mt-2 text-[11px] text-[#7b7b7b]">
              Separate mode: one group per meal delivery. Consolidated mode: one group per customer
              and service date.
            </p>
            <button
              type="button"
              onClick={handleDownloadManifest}
              className="mt-3 cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-4 py-1.5 text-[11.5px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
            >
              Delivery manifest
            </button>
          </section>
        </div>

        {/* Right Column: Selected Group Details & Manual Fallback */}
        <aside className="space-y-3.5">
          {selectedGroup ? (
            <>
              <section className="space-y-3 rounded-[18px] border border-[#ebe0c9] bg-white p-4">
                <div>
                  <h2
                    className={`text-[14.5px] font-semibold ${
                      selectedGroup.status === "Failed" ? "text-[#dc2626]" : "text-[#1a1818]"
                    }`}
                  >
                    {selectedGroup.status === "Failed"
                      ? `Failed delivery · ${selectedGroup.displayCode}`
                      : `Group ${selectedGroup.displayCode}`}
                  </h2>
                  <p className="mt-0.5 text-[11.5px] text-[#7b7b7b]">
                    {selectedGroup.customer} · {selectedGroup.area} · Order {selectedGroup.orderCode}
                  </p>
                  {selectedGroup.ticketCode ? (
                    <Link
                      href="/support"
                      className="mt-1 inline-block text-[11px] font-medium text-[#dc2626] underline"
                    >
                      Ticket {selectedGroup.ticketCode} is open
                    </Link>
                  ) : null}
                </div>

                {selectedGroup.status !== "Delivered" ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void postDeliveryAction(
                          {
                            action: selectedGroup.status === "Failed" ? "retry" : "book",
                            groupId: selectedGroup.id,
                          },
                          `Booked ${selectedGroup.displayCode}`,
                        )
                      }
                      className="cursor-pointer rounded-full bg-[#414c3c] py-1.5 text-[11.5px] font-medium text-white hover:bg-[#343d30] disabled:opacity-50"
                    >
                      {selectedGroup.status === "Failed" ? "Retry booking" : "Book Pidge"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        showAdminToast(
                          "Rider contact",
                          selectedGroup.riderPhone
                            ? `${selectedGroup.riderName ?? "Rider"}: ${selectedGroup.riderPhone}`
                            : "No rider assigned yet.",
                        )
                      }
                      className="cursor-pointer rounded-full border border-[#d6cfc0] py-1.5 text-[11.5px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
                    >
                      Contact rider
                    </button>
                  </div>
                ) : null}

                {selectedGroup.status === "Delivered" ? (
                  <div className="rounded-xl bg-[#f1f5ef] px-3 py-2.5 text-[11.5px] text-[#15803d]">
                    <p className="font-semibold">Delivered</p>
                    <p className="mt-0.5 text-[#414c3c]">
                      Ref: {selectedGroup.bookingRef} · {selectedGroup.mode} mode
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 border-t border-[#ebe0c9]/70 pt-2.5">
                    <h3 className="text-[12.5px] font-semibold text-[#1a1818]">Manual fallback</h3>
                    <p className="text-[10.5px] text-[#7b7b7b]">
                      Recorded as an audited non-Pidge delivery.
                    </p>

                    <div>
                      <label className="block text-[10.5px] text-[#7b7b7b]">Carrier used</label>
                      <input
                        type="text"
                        value={carrier}
                        onChange={(e) => {
                          setCarrier(e.target.value);
                          if (manualError) setManualError(null);
                        }}
                        placeholder="Enter carrier"
                        className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10.5px] text-[#7b7b7b]">Carrier reference</label>
                      <input
                        type="text"
                        value={carrierRef}
                        onChange={(e) => {
                          setCarrierRef(e.target.value);
                          if (manualError) setManualError(null);
                        }}
                        placeholder="Enter reference"
                        className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10.5px] text-[#7b7b7b]">Reason (required)</label>
                      <input
                        type="text"
                        value={manualReason}
                        onChange={(e) => {
                          setManualReason(e.target.value);
                          if (manualError) setManualError(null);
                        }}
                        placeholder="Add a reason"
                        className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px]"
                      />
                    </div>

                    {manualError ? (
                      <p className="text-[11px] font-medium text-[#dc2626]">{manualError}</p>
                    ) : null}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (!carrier.trim() || !carrierRef.trim() || !manualReason.trim()) {
                          setManualError("Carrier, reference, and reason are all required.");
                          return;
                        }
                        setConfirmManualOpen(true);
                      }}
                      className="w-full cursor-pointer rounded-full border border-[#d6cfc0] bg-white py-1.5 text-[11.5px] font-medium text-[#1a1818] hover:bg-[#f8f4ec] disabled:opacity-50"
                    >
                      Record manual delivery
                    </button>
                  </div>
                )}
              </section>

              <section className="rounded-[18px] border border-[#ebe0c9] bg-white p-4">
                <h2 className="text-[14px] font-semibold text-[#1a1818]">Status history</h2>
                <ul className="mt-2.5 space-y-2 text-[11.5px]">
                  {selectedGroup.history.map((h, idx) => (
                    <li key={`${h.label}-${idx}`} className="flex items-start gap-2">
                      <span
                        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                          h.tone === "red" ? "bg-[#dc2626]" : "bg-[#15803d]"
                        }`}
                      />
                      <div>
                        <p className="font-medium text-[#1a1818]">{h.label}</p>
                        <p className="text-[10.5px] text-[#7b7b7b]">{h.time}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          ) : (
            <section className="rounded-[18px] border border-[#ebe0c9] bg-white p-6 text-center text-[12.5px] text-[#7b7b7b]">
              Select a delivery group to view status history or record manual fallback.
            </section>
          )}
        </aside>
      </div>

      {/* Confirm Manual Delivery */}
      <ConfirmModal
        open={confirmManualOpen && Boolean(selectedGroup)}
        title={`Mark ${selectedGroup?.displayCode ?? "group"} delivered manually?`}
        description={`Carrier: ${carrier} (${carrierRef}). Marks linked meal orders as delivered and writes an audit log entry.`}
        cancelLabel="Cancel"
        confirmLabel={busy ? "Recording..." : "Confirm delivered"}
        variant="primary"
        onCancel={() => {
          if (!busy) setConfirmManualOpen(false);
        }}
        onConfirm={() => {
          if (!selectedGroup) return;
          void postDeliveryAction(
            {
              action: "manual_delivery",
              groupId: selectedGroup.id,
              carrier: carrier.trim(),
              carrierRef: carrierRef.trim(),
              reason: manualReason.trim(),
            },
            "Manual delivery recorded",
          ).then(() => {
            setConfirmManualOpen(false);
            setCarrier("");
            setCarrierRef("");
            setManualReason("");
          });
        }}
      />

      {/* Delivery Group View / Track Modal */}
      {inspectedGroup ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectedGroup(null);
          }}
        >
          <div className="w-full max-w-md rounded-[20px] border border-[#ebe0c9] bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-semibold text-[#1a1818]">
                  {inspectedGroup.status === "Dispatched" ? "Live Tracking" : "Delivery Details"} ·{" "}
                  {inspectedGroup.displayCode}
                </h3>
                <p className="mt-0.5 text-[12px] text-[#7b7b7b]">
                  {inspectedGroup.customer} · {inspectedGroup.area}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusPillClass(
                  inspectedGroup.status,
                )}`}
              >
                {inspectedGroup.status}
              </span>
            </div>

            <dl className="mt-4 space-y-2 text-[12.5px]">
              <div className="flex justify-between">
                <dt className="text-[#7b7b7b]">Meals</dt>
                <dd className="font-medium text-[#1a1818]">{inspectedGroup.mealsSummary}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#7b7b7b]">Mode</dt>
                <dd className="font-medium text-[#1a1818]">{inspectedGroup.mode}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#7b7b7b]">Booking ref</dt>
                <dd className="font-mono text-[12px] font-medium text-[#1a1818]">
                  {inspectedGroup.bookingRef}
                </dd>
              </div>
              {inspectedGroup.riderName ? (
                <div className="flex justify-between">
                  <dt className="text-[#7b7b7b]">Rider</dt>
                  <dd className="font-medium text-[#1a1818]">
                    {inspectedGroup.riderName} ({inspectedGroup.riderPhone ?? "—"})
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="mt-4 border-t border-[#ebe0c9]/70 pt-3">
              <p className="text-[11.5px] font-semibold text-[#1a1818]">Status history</p>
              <ul className="mt-2 space-y-1.5 text-[11.5px]">
                {inspectedGroup.history.map((h, idx) => (
                  <li key={`${h.label}-${idx}`} className="flex items-center justify-between">
                    <span className="text-[#1a1818]">{h.label}</span>
                    <span className="text-[#7b7b7b]">{h.time}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setInspectedGroup(null)}
                className="cursor-pointer rounded-full bg-[#414c3c] px-5 py-1.5 text-[12px] font-medium text-white hover:bg-[#343d30]"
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
