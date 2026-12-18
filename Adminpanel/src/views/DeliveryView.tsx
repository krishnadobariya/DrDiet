"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";

type DeliveryStatus = "Ready" | "Dispatched" | "Failed" | "Delivered";

interface StatusHistoryItem {
  label: string;
  time: string;
  tone: "green" | "red";
}

interface DeliveryGroup {
  id: string;
  orderId: string;
  customer: string;
  area: string;
  mealsSummary: string;
  slot: "Breakfast" | "Lunch";
  mode: "Separate" | "Consolidated";
  bookingRef: string;
  status: DeliveryStatus;
  ticketId?: string;
  history: StatusHistoryItem[];
}

const INITIAL_GROUPS: DeliveryGroup[] = [
  {
    id: "DG-5102",
    orderId: "O-27102",
    customer: "Ashish Sharma",
    area: "HSR Layout",
    mealsSummary: "Lunch · 1 meal",
    slot: "Lunch",
    mode: "Separate",
    bookingRef: "Not booked",
    status: "Ready",
    history: [{ label: "Prepared and ready to book", time: "10:45 AM", tone: "green" }],
  },
  {
    id: "DG-5103",
    orderId: "O-27103",
    customer: "Meera Das",
    area: "HSR Layout",
    mealsSummary: "Lunch · 1 meal",
    slot: "Lunch",
    mode: "Consolidated",
    bookingRef: "Not booked",
    status: "Ready",
    history: [{ label: "Prepared and ready to book", time: "10:50 AM", tone: "green" }],
  },
  {
    id: "DG-5104",
    orderId: "O-27104",
    customer: "Priyanka Bose",
    area: "HSR Layout",
    mealsSummary: "Lunch · 1 meal",
    slot: "Lunch",
    mode: "Separate",
    bookingRef: "demo-7741",
    status: "Dispatched",
    history: [
      { label: "Booked · demo-7741", time: "11:10 AM", tone: "green" },
      { label: "Dispatched from HSR Layout", time: "11:25 AM", tone: "green" },
    ],
  },
  {
    id: "DG-5105",
    orderId: "O-27105",
    customer: "Farhan Ali",
    area: "Bellandur",
    mealsSummary: "Lunch · 2 meals",
    slot: "Lunch",
    mode: "Consolidated",
    bookingRef: "demo-7742",
    status: "Dispatched",
    history: [
      { label: "Booked · demo-7742", time: "11:12 AM", tone: "green" },
      { label: "Dispatched from HSR Layout", time: "11:28 AM", tone: "green" },
    ],
  },
  {
    id: "DG-5058",
    orderId: "O-27058",
    customer: "Vikram Iyer",
    area: "Koramangala",
    mealsSummary: "Breakfast · 1 meal",
    slot: "Breakfast",
    mode: "Separate",
    bookingRef: "demo-7702",
    status: "Failed",
    ticketId: "T-318",
    history: [
      { label: "Booked · demo-7702", time: "6:12 AM", tone: "green" },
      { label: "Dispatched from HSR Layout", time: "6:40 AM", tone: "green" },
      { label: "Delivery failed", time: "9:05 AM", tone: "red" },
      { label: "Ticket assigned to Priya Nair", time: "9:25 AM", tone: "green" },
    ],
  },
  {
    id: "DG-5057",
    orderId: "O-27057",
    customer: "Divya Pillai",
    area: "Bellandur",
    mealsSummary: "Breakfast · 1 meal",
    slot: "Breakfast",
    mode: "Separate",
    bookingRef: "demo-7701",
    status: "Dispatched",
    history: [
      { label: "Booked · demo-7701", time: "6:10 AM", tone: "green" },
      { label: "Dispatched from HSR Layout", time: "6:38 AM", tone: "green" },
    ],
  },
  {
    id: "DG-5041",
    orderId: "O-27041",
    customer: "Anil George",
    area: "BTM Layout",
    mealsSummary: "Breakfast · 1 meal",
    slot: "Breakfast",
    mode: "Separate",
    bookingRef: "demo-7690",
    status: "Delivered",
    history: [
      { label: "Booked · demo-7690", time: "6:05 AM", tone: "green" },
      { label: "Dispatched from HSR Layout", time: "6:30 AM", tone: "green" },
      { label: "Delivered (provider confirmed)", time: "7:14 AM", tone: "green" },
    ],
  },
];

function deliveryStatusClass(status: DeliveryStatus): string {
  switch (status) {
    case "Ready":
      return "bg-[#fef3c7] text-[#b45309]";
    case "Dispatched":
      return "bg-[#e2e573] text-[#1a1818]";
    case "Failed":
      return "bg-[#fee2e2] text-[#dc2626]";
    case "Delivered":
      return "bg-[#dcfce7] text-[#15803d]";
  }
}

export function DeliveryView() {
  const [groups, setGroups] = useState<DeliveryGroup[]>(INITIAL_GROUPS);
  const [slotFilter, setSlotFilter] = useState<string>("All slots");
  const [areaFilter, setAreaFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [selectedId, setSelectedId] = useState<string>("DG-5058");

  const [carrier, setCarrier] = useState<string>("");
  const [carrierRef, setCarrierRef] = useState<string>("");
  const [manualReason, setManualReason] = useState<string>("");
  const [manualError, setManualError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showManualModal, setShowManualModal] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return groups.filter((g) => {
      if (slotFilter !== "All slots" && g.slot !== slotFilter) return false;
      if (areaFilter !== "All" && g.area !== areaFilter) return false;
      if (statusFilter !== "All" && g.status !== statusFilter) return false;
      return true;
    });
  }, [groups, slotFilter, areaFilter, statusFilter]);

  const selected = useMemo(() => {
    const match = groups.find((g) => g.id === selectedId);
    return match ?? filtered[0] ?? groups[0] ?? null;
  }, [groups, filtered, selectedId]);

  const handleBookOrRetry = (group: DeliveryGroup) => {
    const newRef = `demo-${7750 + groups.indexOf(group)}`;
    setGroups((prev) =>
      prev.map((g) =>
        g.id === group.id
          ? {
              ...g,
              bookingRef: newRef,
              status: "Dispatched",
              history: [
                ...g.history,
                { label: `Re-booked · ${newRef}`, time: "Just now", tone: "green" },
              ],
            }
          : g,
      ),
    );
    setSelectedId(group.id);
    showAdminToast(
      "Booking request sent",
      "Waiting for the delivery partner to confirm.",
    );
    setToast(`Booked ${group.id} (${group.customer}) with sample ref ${newRef}.`);
  };

  const handleManualDelivery = () => {
    if (!selected) return;
    if (!carrier.trim() || !carrierRef.trim()) {
      setManualError("Carrier and reference are required for manual delivery.");
      return;
    }
    setManualError(null);
    setModalError(null);
    setShowManualModal(true);
  };

  const executeManualDelivery = () => {
    if (!selected) return;
    if (!manualReason.trim()) {
      setModalError("A reason is required for audited manual delivery.");
      return;
    }
    setGroups((prev) =>
      prev.map((g) =>
        g.id === selected.id
          ? {
              ...g,
              bookingRef: carrierRef.trim(),
              status: "Delivered",
              history: [
                ...g.history,
                {
                  label: `Manual delivery via ${carrier.trim()} (${manualReason.trim()})`,
                  time: "Just now",
                  tone: "green",
                },
              ],
            }
          : g,
      ),
    );
    setShowManualModal(false);
    setModalError(null);
    showAdminToast(
      "Delivery recorded",
      "Saved as a manual entry in the audit log.",
    );
    setToast(`Recorded audited manual delivery for ${selected.id}.`);
    setCarrier("");
    setCarrierRef("");
    setManualReason("");
    setManualError(null);
  };

  if (groups.length === 0) {
    return (
      <AdminEmptyState
        title="No deliveries for this day"
        description="Deliveries appear after orders are prepared."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:min-h-[calc(100vh-84px)] lg:flex-row lg:items-stretch">
      {/* Left Column */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#414c3c] px-4 py-1.5 text-[11.5px] font-medium text-white">
            Today, 27 Jan
          </span>

          <div className="relative">
            <select
              aria-label="Filter by slot"
              value={slotFilter}
              onChange={(e) => setSlotFilter(e.target.value)}
              className="cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white py-1.5 pr-7 pl-3.5 text-[11.5px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="All slots">All slots</option>
              <option value="Breakfast">Breakfast</option>
              <option value="Lunch">Lunch</option>
            </select>
            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[9px] text-[#5a6554]">
              ▾
            </span>
          </div>

          <div className="relative">
            <select
              aria-label="Filter by area"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white py-1.5 pr-7 pl-3.5 text-[11.5px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="All">Area</option>
              <option value="HSR Layout">HSR Layout</option>
              <option value="Bellandur">Bellandur</option>
              <option value="Koramangala">Koramangala</option>
              <option value="BTM Layout">BTM Layout</option>
            </select>
            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[9px] text-[#5a6554]">
              ▾
            </span>
          </div>

          <div className="relative">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white py-1.5 pr-7 pl-3.5 text-[11.5px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="All">Status</option>
              <option value="Ready">Ready</option>
              <option value="Dispatched">Dispatched</option>
              <option value="Failed">Failed</option>
              <option value="Delivered">Delivered</option>
            </select>
            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[9px] text-[#5a6554]">
              ▾
            </span>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <section
          aria-label="Delivery summary"
          className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
        >
          {[
            { label: "Ready to book", value: 22, isRed: false },
            { label: "Dispatched", value: 31, isRed: false },
            { label: "Delivered", value: 50, isRed: false },
            { label: "Failed", value: 1, isRed: true },
          ].map((kpi) => (
            <article
              key={kpi.label}
              className="rounded-[14px] border border-[#ebe0c9]/80 bg-white px-4 py-2.5"
            >
              <p className="text-[11px] text-[#7b7b7b]">{kpi.label}</p>
              <p
                className={`mt-0.5 text-[22px] leading-[26px] font-semibold tabular-nums ${
                  kpi.isRed ? "text-[#dc2626]" : "text-[#1a1818]"
                }`}
              >
                {kpi.value}
              </p>
            </article>
          ))}
        </section>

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

        {/* Delivery Groups Table */}
        <section
          aria-label="Delivery groups"
          className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                  <th className="pb-2 pl-2 font-medium">Group</th>
                  <th className="pb-2 font-medium">Customer and area</th>
                  <th className="pb-2 font-medium">Meals</th>
                  <th className="pb-2 font-medium">Mode</th>
                  <th className="pb-2 font-medium">Booking ref</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 text-right font-medium" aria-label="Action" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {filtered.map((g) => {
                  const isSelected = selected?.id === g.id;
                  const isFailed = g.status === "Failed";
                  return (
                    <tr
                      key={g.id}
                      onClick={() => setSelectedId(g.id)}
                      className={`cursor-pointer transition ${
                        isFailed
                          ? "bg-[#fef2f2]"
                          : isSelected
                            ? "bg-[#f4f6f0]"
                            : "hover:bg-[#fcfaf6]"
                      }`}
                    >
                      <td className="py-2 pl-2 text-[11px] font-medium text-[#7b7b7b] tabular-nums">
                        {g.id}
                      </td>
                      <td className="py-2">
                        <p className="font-medium text-[#1a1818]">{g.customer}</p>
                        <p className="text-[10.5px] text-[#8d887e]">{g.area}</p>
                      </td>
                      <td className="py-2 text-[#1a1818]">{g.mealsSummary}</td>
                      <td className="py-2 text-[#5a6554]">{g.mode}</td>
                      <td className="py-2 text-[#7b7b7b]">{g.bookingRef}</td>
                      <td className="py-2">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${deliveryStatusClass(
                            g.status,
                          )}`}
                        >
                          {g.status}
                        </span>
                      </td>
                      <td className="py-2 text-right" onClick={(e) => e.stopPropagation()}>
                        {g.status === "Ready" ? (
                          <button
                            type="button"
                            onClick={() => handleBookOrRetry(g)}
                            className="w-[74px] rounded-full bg-[#414c3c] py-1 text-[11px] font-medium text-white hover:bg-[#343d30]"
                          >
                            Book
                          </button>
                        ) : g.status === "Failed" ? (
                          <button
                            type="button"
                            onClick={() => handleBookOrRetry(g)}
                            className="w-[74px] rounded-full border border-[#dc2626] bg-white py-1 text-[11px] font-medium text-[#dc2626] hover:bg-[#fef2f2]"
                          >
                            Retry
                          </button>
                        ) : g.status === "Dispatched" ? (
                          <button
                            type="button"
                            onClick={() => setSelectedId(g.id)}
                            className="w-[74px] rounded-full border border-[#c8bfae] bg-white py-1 text-[11px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
                          >
                            Track
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedId(g.id)}
                            className="w-[74px] rounded-full border border-[#c8bfae] bg-white py-1 text-[11px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
                          >
                            View
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-2 border-t border-[#ebe0c9]/70 pt-2">
            <p className="text-[11px] text-[#7b7b7b]">
              Showing {filtered.length} delivery groups
            </p>
          </div>
        </section>

        {/* Delivery Partner: Pidge Card */}
        <section
          aria-label="Delivery partner Pidge status"
          className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13.5px] font-semibold text-[#1a1818]">
              Delivery partner: Pidge
            </h2>
            <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10px] font-medium text-[#b45309]">
              DEMO
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[#1a1818]">
            Booking, live tracking and consolidated parcels depend on what the Pidge account
            supports.
          </p>
          <p className="text-[10.5px] text-[#7b7b7b]">
            These are not confirmed yet. Booking references shown here are samples.
          </p>
          <div className="mt-2 text-[11px] text-[#5a6554]">
            <p>Separate mode: one group per meal delivery.</p>
            <p>Consolidated mode: one group per customer and service date.</p>
          </div>
          <button
            type="button"
            onClick={() =>
              setToast("Generated sample delivery manifest for Today, 27 Jan (7 groups).")
            }
            className="mt-2.5 rounded-full border border-[#414c3c]/60 bg-white px-4 py-1 text-[11px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            Delivery manifest
          </button>
        </section>
      </div>

      {/* Right Column */}
      <aside
        aria-label="Selected delivery details"
        className="flex w-full shrink-0 flex-col gap-3 lg:w-[340px] xl:w-[370px]"
      >
        {selected ? (
          <>
            {/* Selected Group / Failed Delivery Card */}
            <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
              <h2 className="text-[15px] font-semibold text-[#1a1818]">
                {selected.status === "Failed" ? "Failed delivery" : selected.status} ·{" "}
                {selected.id}
              </h2>
              <p className="mt-0.5 text-[11px] text-[#7b7b7b]">
                {selected.customer} · {selected.area} · Order {selected.orderId}
              </p>
              {selected.ticketId ? (
                <Link
                  href="/support"
                  className="mt-1 inline-block text-[11px] font-medium text-[#dc2626] hover:underline"
                >
                  Ticket {selected.ticketId} is open
                </Link>
              ) : null}

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleBookOrRetry(selected)}
                  className="rounded-full bg-[#414c3c] py-1.5 text-[11.5px] font-medium text-white transition hover:bg-[#343d30]"
                >
                  {selected.status === "Failed" ? "Retry booking" : "Re-sync booking"}
                </button>
                <button
                  type="button"
                  onClick={() => setToast(`Contacting rider for ${selected.id}...`)}
                  className="rounded-full border border-[#414c3c]/60 bg-white py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
                >
                  Contact rider
                </button>
              </div>

              <div className="mt-3 border-t border-[#ebe0c9]/70 pt-2.5">
                <h3 className="text-[12.5px] font-semibold text-[#1a1818]">Manual fallback</h3>
                <p className="mt-0.5 text-[10.5px] text-[#7b7b7b]">
                  Recorded as a non-Pidge delivery.
                </p>

                <div className="mt-2 space-y-2">
                  <div>
                    <label htmlFor="man-carrier" className="block text-[10px] text-[#7b7b7b]">
                      Carrier used
                    </label>
                    <input
                      id="man-carrier"
                      type="text"
                      value={carrier}
                      onChange={(e) => {
                        setCarrier(e.target.value);
                        if (manualError) setManualError(null);
                      }}
                      placeholder="Enter carrier"
                      className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="man-ref" className="block text-[10px] text-[#7b7b7b]">
                      Carrier reference
                    </label>
                    <input
                      id="man-ref"
                      type="text"
                      value={carrierRef}
                      onChange={(e) => {
                        setCarrierRef(e.target.value);
                        if (manualError) setManualError(null);
                      }}
                      placeholder="Enter reference"
                      className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="man-reason" className="block text-[10px] text-[#7b7b7b]">
                      Reason (required)
                    </label>
                    <input
                      id="man-reason"
                      type="text"
                      value={manualReason}
                      onChange={(e) => {
                        setManualReason(e.target.value);
                        if (manualError) setManualError(null);
                      }}
                      placeholder="Add a reason"
                      className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
                    />
                  </div>

                  {manualError ? (
                    <p role="alert" className="text-[10.5px] font-medium text-[#dc2626]">
                      {manualError}
                    </p>
                  ) : null}

                  <button
                    type="button"
                    onClick={handleManualDelivery}
                    className="w-full rounded-full border border-[#414c3c]/60 bg-white py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
                  >
                    Record manual delivery
                  </button>
                  <p className="text-[10px] text-[#8d887e]">
                    Check the first booking before retrying.
                  </p>
                </div>
              </div>
            </section>

            {/* Status History Card */}
            <section className="flex-1 rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
              <h2 className="text-[13.5px] font-semibold text-[#1a1818]">Status history</h2>
              <ul className="mt-2.5 space-y-2.5 text-[11.5px]">
                {selected.history.map((item, idx) => (
                  <li key={`${item.label}-${idx}`} className="flex items-start gap-2.5">
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                        item.tone === "red" ? "bg-[#dc2626]" : "bg-[#414c3c]"
                      }`}
                    />
                    <div>
                      <p className="text-[#1a1818]">{item.label}</p>
                      <p className="text-[10px] text-[#8d887e]">{item.time}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : null}
      </aside>

      {/* Popup - Manual delivery */}
      <ConfirmModal
        open={showManualModal && Boolean(selected)}
        title="Record this delivery manually?"
        description="Use this only when the delivery partner has no confirmation. The entry is logged with your name."
        requireReason
        reasonLabel="Reason (required)"
        reasonPlaceholder="How was delivery confirmed?"
        reasonValue={manualReason}
        onReasonChange={(val) => {
          setManualReason(val);
          if (modalError) setModalError(null);
        }}
        errorMessage={modalError}
        cancelLabel="Cancel"
        confirmLabel="Record delivery"
        variant="primary"
        onCancel={() => {
          setShowManualModal(false);
          setModalError(null);
        }}
        onConfirm={executeManualDelivery}
      />
    </div>
  );
}
