"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";

type SubscriptionStatus =
  | "Cancel requested"
  | "Active"
  | "Paused"
  | "Expired"
  | "Payment failed";

type PlanType = "Monthly" | "Weekly" | "Quarterly";

interface SubscriptionRecord {
  id: string;
  customerName: string;
  phone: string;
  plan: PlanType;
  goal: string;
  mealsUsed: number;
  mealsTotal: number;
  endsLabel: string;
  status: SubscriptionStatus;
  autoRenew: boolean;
  paidPaise: number;
  ratePerMealPaise: number;
  dateRange: string;
  deliveryArea: string;
  nextRenewalPaise?: number;
  paymentLabel: string;
  paymentStatus: string;
  pauseHistory: string;
  auditTrail: string[];
  dateBucket: "active" | "ending_soon" | "past";
}

const INITIAL_SUBSCRIPTIONS: SubscriptionRecord[] = [
  {
    id: "SUB-1042",
    customerName: "Ashish Sharma",
    phone: "+91 98765 43210",
    plan: "Monthly",
    goal: "Weight Loss",
    mealsUsed: 11,
    mealsTotal: 22,
    endsLabel: "10 Feb",
    status: "Cancel requested",
    autoRenew: true,
    paidPaise: 554_400,
    ratePerMealPaise: 24_000,
    dateRange: "12 Jan – 10 Feb 2027",
    deliveryArea: "HSR Layout 560102",
    nextRenewalPaise: 534_400,
    paymentLabel: "12 Jan payment",
    paymentStatus: "Paid",
    pauseHistory: "No pauses or skips",
    auditTrail: [
      "27 Jan 8:40 AM · Customer requested cancellation",
      "12 Jan 6:05 AM · Subscription activated",
    ],
    dateBucket: "active",
  },
  {
    id: "SUB-1041",
    customerName: "Neha Rao",
    phone: "+91 98450 21984",
    plan: "Weekly",
    goal: "Balanced Wellness",
    mealsUsed: 4,
    mealsTotal: 10,
    endsLabel: "30 Jan",
    status: "Cancel requested",
    autoRenew: true,
    paidPaise: 273_000,
    ratePerMealPaise: 26_000,
    dateRange: "20 Jan – 30 Jan 2027",
    deliveryArea: "Indiranagar 560038",
    nextRenewalPaise: 273_000,
    paymentLabel: "20 Jan payment",
    paymentStatus: "Paid",
    pauseHistory: "1 skip (22 Jan)",
    auditTrail: [
      "26 Jan 7:15 PM · Customer requested cancellation",
      "20 Jan 6:10 AM · Subscription activated",
    ],
    dateBucket: "ending_soon",
  },
  {
    id: "SUB-1040",
    customerName: "Rahul Menon",
    phone: "+91 99001 77432",
    plan: "Monthly",
    goal: "High Protein",
    mealsUsed: 12,
    mealsTotal: 30,
    endsLabel: "19 Feb",
    status: "Cancel requested",
    autoRenew: false,
    paidPaise: 724_500,
    ratePerMealPaise: 23_000,
    dateRange: "10 Jan – 19 Feb 2027",
    deliveryArea: "Koramangala 560034",
    paymentLabel: "10 Jan payment",
    paymentStatus: "Paid",
    pauseHistory: "2 pauses (15–16 Jan)",
    auditTrail: [
      "26 Jan 11:02 AM · Customer requested cancellation",
      "10 Jan 6:00 AM · Subscription activated",
    ],
    dateBucket: "active",
  },
  {
    id: "SUB-1039",
    customerName: "Sana Khan",
    phone: "+91 97412 88321",
    plan: "Weekly",
    goal: "Weight Loss",
    mealsUsed: 4,
    mealsTotal: 5,
    endsLabel: "29 Jan",
    status: "Cancel requested",
    autoRenew: true,
    paidPaise: 136_500,
    ratePerMealPaise: 26_000,
    dateRange: "22 Jan – 29 Jan 2027",
    deliveryArea: "HSR Layout 560102",
    nextRenewalPaise: 136_500,
    paymentLabel: "22 Jan payment",
    paymentStatus: "Paid",
    pauseHistory: "No pauses or skips",
    auditTrail: [
      "25 Jan 6:30 PM · Customer requested cancellation",
      "22 Jan 6:05 AM · Subscription activated",
    ],
    dateBucket: "ending_soon",
  },
  {
    id: "SUB-1038",
    customerName: "Vikram Iyer",
    phone: "+91 98860 11234",
    plan: "Monthly",
    goal: "Lean Muscle",
    mealsUsed: 8,
    mealsTotal: 22,
    endsLabel: "16 Feb",
    status: "Active",
    autoRenew: true,
    paidPaise: 554_400,
    ratePerMealPaise: 24_000,
    dateRange: "18 Jan – 16 Feb 2027",
    deliveryArea: "HSR Layout 560102",
    nextRenewalPaise: 554_400,
    paymentLabel: "18 Jan payment",
    paymentStatus: "Paid",
    pauseHistory: "No pauses or skips",
    auditTrail: ["18 Jan 6:02 AM · Subscription activated"],
    dateBucket: "active",
  },
  {
    id: "SUB-1037",
    customerName: "Meera Das",
    phone: "+91 96112 44509",
    plan: "Quarterly",
    goal: "Balanced Wellness",
    mealsUsed: 20,
    mealsTotal: 66,
    endsLabel: "30 Mar",
    status: "Active",
    autoRenew: true,
    paidPaise: 1_524_600,
    ratePerMealPaise: 22_000,
    dateRange: "02 Jan – 30 Mar 2027",
    deliveryArea: "Indiranagar 560038",
    nextRenewalPaise: 1_524_600,
    paymentLabel: "02 Jan payment",
    paymentStatus: "Paid",
    pauseHistory: "1 skip (14 Jan)",
    auditTrail: ["02 Jan 6:00 AM · Subscription activated"],
    dateBucket: "active",
  },
  {
    id: "SUB-1036",
    customerName: "Arjun Shetty",
    phone: "+91 99801 55312",
    plan: "Monthly",
    goal: "Weight Loss",
    mealsUsed: 14,
    mealsTotal: 22,
    endsLabel: "8 Feb",
    status: "Paused",
    autoRenew: true,
    paidPaise: 554_400,
    ratePerMealPaise: 24_000,
    dateRange: "05 Jan – 08 Feb 2027",
    deliveryArea: "Koramangala 560034",
    nextRenewalPaise: 554_400,
    paymentLabel: "05 Jan payment",
    paymentStatus: "Paid",
    pauseHistory: "Paused 25 Jan – 28 Jan",
    auditTrail: [
      "25 Jan 9:10 AM · Paused by admin (travel)",
      "05 Jan 6:00 AM · Subscription activated",
    ],
    dateBucket: "active",
  },
  {
    id: "SUB-1035",
    customerName: "Divya Pillai",
    phone: "+91 98451 66780",
    plan: "Weekly",
    goal: "Balanced Wellness",
    mealsUsed: 2,
    mealsTotal: 5,
    endsLabel: "30 Jan",
    status: "Active",
    autoRenew: false,
    paidPaise: 136_500,
    ratePerMealPaise: 26_000,
    dateRange: "24 Jan – 30 Jan 2027",
    deliveryArea: "HSR Layout 560102",
    paymentLabel: "24 Jan payment",
    paymentStatus: "Paid",
    pauseHistory: "No pauses or skips",
    auditTrail: ["24 Jan 6:05 AM · Subscription activated"],
    dateBucket: "ending_soon",
  },
  {
    id: "SUB-1034",
    customerName: "Karan Gupta",
    phone: "+91 97310 33490",
    plan: "Monthly",
    goal: "High Protein",
    mealsUsed: 22,
    mealsTotal: 22,
    endsLabel: "22 Jan",
    status: "Expired",
    autoRenew: false,
    paidPaise: 554_400,
    ratePerMealPaise: 24_000,
    dateRange: "24 Dec – 22 Jan 2027",
    deliveryArea: "Koramangala 560034",
    paymentLabel: "24 Dec payment",
    paymentStatus: "Paid",
    pauseHistory: "No pauses or skips",
    auditTrail: [
      "22 Jan 10:00 PM · Subscription completed",
      "24 Dec 6:00 AM · Subscription activated",
    ],
    dateBucket: "past",
  },
  {
    id: "SUB-1033",
    customerName: "Lata Joshi",
    phone: "+91 99452 77812",
    plan: "Monthly",
    goal: "Weight Loss",
    mealsUsed: 0,
    mealsTotal: 22,
    endsLabel: "—",
    status: "Payment failed",
    autoRenew: true,
    paidPaise: 554_400,
    ratePerMealPaise: 24_000,
    dateRange: "Pending activation",
    deliveryArea: "HSR Layout 560102",
    nextRenewalPaise: 554_400,
    paymentLabel: "27 Jan attempt",
    paymentStatus: "Failed",
    pauseHistory: "No pauses or skips",
    auditTrail: ["27 Jan 7:15 AM · Auto-debit failed (bank timeout)"],
    dateBucket: "active",
  },
  {
    id: "SUB-1032",
    customerName: "Rohan Deshmukh",
    phone: "+91 98204 11902",
    plan: "Monthly",
    goal: "High Protein",
    mealsUsed: 9,
    mealsTotal: 22,
    endsLabel: "14 Feb",
    status: "Active",
    autoRenew: true,
    paidPaise: 554_400,
    ratePerMealPaise: 24_000,
    dateRange: "15 Jan – 14 Feb 2027",
    deliveryArea: "Indiranagar 560038",
    nextRenewalPaise: 554_400,
    paymentLabel: "15 Jan payment",
    paymentStatus: "Paid",
    pauseHistory: "No pauses or skips",
    auditTrail: ["15 Jan 6:00 AM · Subscription activated"],
    dateBucket: "active",
  },
  {
    id: "SUB-1031",
    customerName: "Pooja Nair",
    phone: "+91 98440 88210",
    plan: "Quarterly",
    goal: "Weight Loss",
    mealsUsed: 31,
    mealsTotal: 66,
    endsLabel: "25 Mar",
    status: "Active",
    autoRenew: true,
    paidPaise: 1_524_600,
    ratePerMealPaise: 22_000,
    dateRange: "26 Dec – 25 Mar 2027",
    deliveryArea: "HSR Layout 560102",
    nextRenewalPaise: 1_524_600,
    paymentLabel: "26 Dec payment",
    paymentStatus: "Paid",
    pauseHistory: "2 skips (10 Jan, 18 Jan)",
    auditTrail: ["26 Dec 6:00 AM · Subscription activated"],
    dateBucket: "active",
  },
];

const PAGE_SIZE = 10;
const TOTAL_SUBSCRIPTIONS_BADGE = 164;

function formatInr(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString("en-IN")}`;
}

function statusPillClass(status: SubscriptionStatus): string {
  switch (status) {
    case "Cancel requested":
    case "Paused":
      return "bg-[#fef3c7] text-[#b45309]";
    case "Active":
      return "bg-[#dcfce7] text-[#15803d]";
    case "Expired":
      return "bg-[#f1ede3] text-[#7b7b7b]";
    case "Payment failed":
      return "bg-[#fee2e2] text-[#dc2626]";
  }
}

type AdminActionKind = "pause" | "resume" | "adjust" | "cancel";

export function SubscriptionsView() {
  const [rows, setRows] = useState<SubscriptionRecord[]>(INITIAL_SUBSCRIPTIONS);
  const [search, setSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [planFilter, setPlanFilter] = useState<string>("All");
  const [renewalFilter, setRenewalFilter] = useState<string>("All");
  const [datesFilter, setDatesFilter] = useState<string>("Any");
  const [page, setPage] = useState<number>(0);
  const [selectedId, setSelectedId] = useState<string>(INITIAL_SUBSCRIPTIONS[0]?.id ?? "");

  // Inline action modal/prompt state
  const [pendingAction, setPendingAction] = useState<AdminActionKind | null>(null);
  const [actionReason, setActionReason] = useState<string>("");
  const [actionDateRange, setActionDateRange] = useState<string>("");
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (q) {
        const matchesName = row.customerName.toLowerCase().includes(q);
        const matchesPhone = row.phone.toLowerCase().includes(q);
        if (!matchesName && !matchesPhone) return false;
      }
      if (statusFilter !== "All" && row.status !== statusFilter) return false;
      if (planFilter !== "All" && row.plan !== planFilter) return false;
      if (renewalFilter === "On" && !row.autoRenew) return false;
      if (renewalFilter === "Off" && row.autoRenew) return false;
      if (datesFilter === "Active now" && row.dateBucket !== "active") return false;
      if (datesFilter === "Ending in 7 days" && row.dateBucket !== "ending_soon") return false;
      if (datesFilter === "Past" && row.dateBucket !== "past") return false;
      return true;
    });
  }, [rows, search, statusFilter, planFilter, renewalFilter, datesFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const selected = useMemo(() => {
    const match = filtered.find((r) => r.id === selectedId);
    return match ?? pageRows[0] ?? filtered[0] ?? null;
  }, [filtered, pageRows, selectedId]);

  const openActionPrompt = (kind: AdminActionKind) => {
    if (!selected) return;
    setPendingAction(kind);
    setActionReason("");
    setActionDateRange(selected.dateRange);
    setActionError(null);
  };

  const confirmAction = () => {
    if (!selected || !pendingAction) return;
    if (actionReason.trim().length === 0) {
      setActionError("Please enter a reason for the audit log.");
      return;
    }

    const timestamp = "27 Jan 11:45 AM";
    let nextStatus: SubscriptionStatus = selected.status;
    let nextDateRange = selected.dateRange;
    let logEntry = "";

    switch (pendingAction) {
      case "pause":
        nextStatus = "Paused";
        logEntry = `${timestamp} · Paused by admin (${actionReason.trim()})`;
        break;
      case "resume":
        nextStatus = "Active";
        logEntry = `${timestamp} · Resumed by admin (${actionReason.trim()})`;
        break;
      case "adjust":
        nextDateRange = actionDateRange.trim() || selected.dateRange;
        logEntry = `${timestamp} · Dates adjusted to ${nextDateRange} (${actionReason.trim()})`;
        break;
      case "cancel":
        nextStatus = "Cancel requested";
        logEntry = `${timestamp} · Cancellation initiated by admin (${actionReason.trim()})`;
        break;
    }

    setRows((prev) =>
      prev.map((r) =>
        r.id === selected.id
          ? {
              ...r,
              status: nextStatus,
              dateRange: nextDateRange,
              auditTrail: [logEntry, ...r.auditTrail],
            }
          : r,
      ),
    );
    if (pendingAction === "pause") {
      showAdminToast(
        "Subscription paused",
        "The change is recorded in the audit trail.",
      );
    } else if (pendingAction === "cancel") {
      showAdminToast(
        "Cancellation request created",
        "It is now waiting for approval.",
      );
    }
    setPendingAction(null);
    setActionReason("");
    setActionError(null);
  };

  const canPause = selected?.status === "Active";
  const canResume = selected?.status === "Paused";
  const canCancel = selected?.status !== "Expired" && selected?.status !== "Cancel requested";

  const remainingMeals = selected ? Math.max(0, selected.mealsTotal - selected.mealsUsed) : 0;
  const pctUsed =
    selected && selected.mealsTotal > 0
      ? Math.min(100, Math.round((selected.mealsUsed / selected.mealsTotal) * 100))
      : 0;

  if (rows.length === 0) {
    return (
      <AdminEmptyState
        title="No subscriptions yet"
        description="Plans appear here after customers pay."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 lg:min-h-[calc(100vh-84px)] lg:flex-row lg:items-stretch">
      {/* Left Column: Search, Filters, Table, Pagination */}
      <section
        aria-label="Subscriptions list"
        className="flex min-w-0 flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4"
      >
        <div>
          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              aria-label="Search name or phone"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search name or phone"
              className="w-full rounded-xl border border-[#e2ddd0] bg-white px-3.5 py-2 text-[12.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none sm:w-[215px]"
            />

            {/* Status Pill */}
            <div className="relative">
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(0);
                }}
                className="cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white py-1.5 pr-7 pl-3 text-[11.5px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              >
                <option value="All">Status: All</option>
                <option value="Cancel requested">Status: Cancel requested</option>
                <option value="Active">Status: Active</option>
                <option value="Paused">Status: Paused</option>
                <option value="Expired">Status: Expired</option>
                <option value="Payment failed">Status: Payment failed</option>
              </select>
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[9px] text-[#5a6554]">
                ▾
              </span>
            </div>

            {/* Plan Pill */}
            <div className="relative">
              <select
                aria-label="Filter by plan"
                value={planFilter}
                onChange={(e) => {
                  setPlanFilter(e.target.value);
                  setPage(0);
                }}
                className="cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white py-1.5 pr-7 pl-3 text-[11.5px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              >
                <option value="All">Plan: All</option>
                <option value="Monthly">Plan: Monthly</option>
                <option value="Weekly">Plan: Weekly</option>
                <option value="Quarterly">Plan: Quarterly</option>
              </select>
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[9px] text-[#5a6554]">
                ▾
              </span>
            </div>

            {/* Renewal Pill */}
            <div className="relative">
              <select
                aria-label="Filter by auto-renewal"
                value={renewalFilter}
                onChange={(e) => {
                  setRenewalFilter(e.target.value);
                  setPage(0);
                }}
                className="cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white py-1.5 pr-7 pl-3 text-[11.5px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              >
                <option value="All">Renewal: All</option>
                <option value="On">Renewal: On</option>
                <option value="Off">Renewal: Off</option>
              </select>
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[9px] text-[#5a6554]">
                ▾
              </span>
            </div>

            {/* Dates Pill */}
            <div className="relative">
              <select
                aria-label="Filter by dates"
                value={datesFilter}
                onChange={(e) => {
                  setDatesFilter(e.target.value);
                  setPage(0);
                }}
                className="cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white py-1.5 pr-7 pl-3 text-[11.5px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              >
                <option value="Any">Dates: Any</option>
                <option value="Active now">Dates: Active now</option>
                <option value="Ending in 7 days">Dates: Ending in 7 days</option>
                <option value="Past">Dates: Past</option>
              </select>
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[9px] text-[#5a6554]">
                ▾
              </span>
            </div>
          </div>

          {/* Table */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[11px] font-medium text-[#8d887e]">
                  <th className="pb-2.5 pl-2.5 font-medium">Customer</th>
                  <th className="pb-2.5 font-medium">Plan</th>
                  <th className="pb-2.5 font-medium">Meals used</th>
                  <th className="pb-2.5 font-medium">Ends</th>
                  <th className="pb-2.5 font-medium">Status</th>
                  <th className="pb-2.5 font-medium">Auto-renew</th>
                  <th className="pr-2.5 pb-2.5 text-right font-medium">Paid (incl. GST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[13px] text-[#7b7b7b]">
                      No subscriptions match the current filters.
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row) => {
                    const isSelected = selected?.id === row.id;
                    const rowPct =
                      row.mealsTotal > 0
                        ? Math.min(100, Math.round((row.mealsUsed / row.mealsTotal) * 100))
                        : 0;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => {
                          setSelectedId(row.id);
                          if (pendingAction === "pause") {
      showAdminToast(
        "Subscription paused",
        "The change is recorded in the audit trail.",
      );
    } else if (pendingAction === "cancel") {
      showAdminToast(
        "Cancellation request created",
        "It is now waiting for approval.",
      );
    }
    setPendingAction(null);
                          setActionError(null);
                        }}
                        className={`cursor-pointer transition ${
                          isSelected ? "bg-[#f4f6f0]" : "hover:bg-[#fcfaf6]"
                        }`}
                      >
                        <td className="py-3.5 pl-2.5 font-medium text-[#1a1818]">
                          {row.customerName}
                        </td>
                        <td className="py-3.5 text-[#5a6554]">{row.plan}</td>
                        <td className="py-3.5">
                          <div className="w-[74px]">
                            <p className="text-[11.5px] font-medium text-[#1a1818] tabular-nums">
                              {row.mealsUsed} of {row.mealsTotal}
                            </p>
                            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#ebe5d6]">
                              <div
                                className="h-full rounded-full bg-[#414c3c]"
                                style={{ width: `${rowPct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 text-[#5a6554] tabular-nums">{row.endsLabel}</td>
                        <td className="py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusPillClass(
                              row.status,
                            )}`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="py-3.5 text-[#1a1818]">{row.autoRenew ? "On" : "Off"}</td>
                        <td className="py-3.5 pr-2.5 text-right font-medium text-[#1a1818] tabular-nums">
                          {formatInr(row.paidPaise)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pagination Footer */}
        <div className="mt-3 flex items-center justify-between border-t border-[#ebe0c9]/70 pt-3.5">
          <p className="text-[11.5px] text-[#7b7b7b]">
            Showing {pageRows.length} of{" "}
            {filtered.length === rows.length ? TOTAL_SUBSCRIPTIONS_BADGE : filtered.length}{" "}
            subscriptions
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* Right Column: Subscription Detail Drawer */}
      <aside
        aria-label="Subscription details"
        className="flex w-full shrink-0 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4 lg:w-[320px] xl:w-[340px]"
      >
        {!selected ? (
          <p className="py-10 text-center text-[13px] text-[#7b7b7b]">
            Select a subscription row to view details.
          </p>
        ) : (
          <>
            <div className="space-y-4">
              {/* Customer Header */}
              <div>
                <h2 className="text-[19px] leading-[24px] font-semibold text-[#1a1818]">
                  {selected.customerName}
                </h2>
                <p className="mt-0.5 text-[12px] text-[#7b7b7b]">{selected.phone}</p>
                <span
                  className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusPillClass(
                    selected.status,
                  )}`}
                >
                  {selected.status}
                </span>
              </div>

              {/* Configuration */}
              <div>
                <h3 className="text-[12px] font-semibold text-[#1a1818]">Configuration</h3>
                <dl className="mt-1.5 space-y-1 text-[11.5px]">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#8d887e]">Plan</dt>
                    <dd className="font-medium text-[#1a1818]">
                      {selected.plan} · {selected.goal}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#8d887e]">Rate</dt>
                    <dd className="font-medium text-[#1a1818]">
                      {formatInr(selected.ratePerMealPaise)} per meal
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#8d887e]">Dates</dt>
                    <dd className="font-medium text-[#1a1818]">{selected.dateRange}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#8d887e]">Delivery</dt>
                    <dd className="font-medium text-[#1a1818]">{selected.deliveryArea}</dd>
                  </div>
                </dl>
              </div>

              {/* Entitlement */}
              <div>
                <h3 className="text-[12px] font-semibold text-[#1a1818]">Entitlement</h3>
                <p className="mt-1 text-[11.5px] text-[#1a1818]">
                  {selected.mealsUsed} of {selected.mealsTotal} meals used · {remainingMeals}{" "}
                  remaining
                </p>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#ebe5d6]">
                  <div
                    className="h-full rounded-full bg-[#414c3c]"
                    style={{ width: `${pctUsed}%` }}
                  />
                </div>
              </div>

              {/* Renewal and payments */}
              <div>
                <h3 className="text-[12px] font-semibold text-[#1a1818]">Renewal and payments</h3>
                <dl className="mt-1.5 space-y-1 text-[11.5px]">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#8d887e]">Auto-renew</dt>
                    <dd className="font-medium text-[#1a1818]">
                      {selected.autoRenew
                        ? selected.nextRenewalPaise
                          ? `On · next ${formatInr(selected.nextRenewalPaise)}`
                          : "On"
                        : "Off"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#8d887e]">{selected.paymentLabel}</dt>
                    <dd className="font-medium text-[#1a1818]">
                      {formatInr(selected.paidPaise)} · {selected.paymentStatus}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Pause and skip history */}
              <div>
                <h3 className="text-[12px] font-semibold text-[#1a1818]">Pause and skip history</h3>
                <p className="mt-1 text-[11.5px] text-[#7b7b7b]">{selected.pauseHistory}</p>
              </div>

              {/* Audit trail */}
              <div>
                <h3 className="text-[12px] font-semibold text-[#1a1818]">Audit trail</h3>
                <ul className="mt-1 space-y-0.5 text-[10.5px] text-[#7b7b7b]">
                  {selected.auditTrail.slice(0, 3).map((entry, idx) => (
                    <li key={`${entry}-${idx}`} className="truncate" title={entry}>
                      {entry}
                    </li>
                  ))}
                </ul>
              </div>

              <hr className="border-[#ebe0c9]" />

              {/* Admin actions */}
              <div>
                <h3 className="text-[12px] font-semibold text-[#1a1818]">Admin actions</h3>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!canPause}
                    onClick={() => openActionPrompt("pause")}
                    className={`rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition ${
                      canPause
                        ? "border-[#c8bfae] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                        : "cursor-not-allowed border-transparent bg-[#f3efe6] text-[#a5a095]"
                    }`}
                  >
                    Pause
                  </button>
                  <button
                    type="button"
                    disabled={!canResume}
                    onClick={() => openActionPrompt("resume")}
                    className={`rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition ${
                      canResume
                        ? "border-[#c8bfae] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                        : "cursor-not-allowed border-transparent bg-[#f3efe6] text-[#a5a095]"
                    }`}
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => openActionPrompt("adjust")}
                    className="rounded-full border border-[#c8bfae] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
                  >
                    Adjust dates
                  </button>
                  <button
                    type="button"
                    disabled={!canCancel}
                    onClick={() => openActionPrompt("cancel")}
                    className={`rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition ${
                      canCancel
                        ? "border-[#dc2626] bg-white text-[#dc2626] hover:bg-[#fef2f2]"
                        : "cursor-not-allowed border-[#e5d5d5] bg-[#fcfaf8] text-[#cfa8a8]"
                    }`}
                  >
                    Cancel plan
                  </button>
                </div>

                {pendingAction && pendingAction !== "pause" && pendingAction !== "cancel" ? (
                  <div className="mt-2 space-y-1.5 rounded-xl border border-[#d6cfc0] bg-[#fcfaf6] p-2.5">
                    {pendingAction === "adjust" ? (
                      <input
                        type="text"
                        aria-label="New date range"
                        value={actionDateRange}
                        onChange={(e) => setActionDateRange(e.target.value)}
                        placeholder="e.g. 12 Jan – 15 Feb 2027"
                        className="w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                      />
                    ) : null}
                    <input
                      type="text"
                      aria-label="Audit reason"
                      value={actionReason}
                      onChange={(e) => {
                        setActionReason(e.target.value);
                        if (actionError) setActionError(null);
                      }}
                      placeholder="Enter reason for audit log..."
                      className="w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                    />
                    {actionError ? (
                      <p className="text-[10.5px] font-medium text-[#dc2626]">{actionError}</p>
                    ) : null}
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPendingAction(null)}
                        className="rounded-full px-2.5 py-1 text-[11px] text-[#5a6554] hover:bg-[#ebe5d6]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={confirmAction}
                        className="rounded-full bg-[#414c3c] px-3 py-1 text-[11px] font-medium text-white hover:bg-[#343d30]"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1.5 text-[10.5px] text-[#8d887e]">
                    Each change needs a reason and is logged.
                  </p>
                )}
              </div>
            </div>

            {/* Bottom CTA */}
            <div className="mt-4 pt-1">
              {selected.status === "Cancel requested" ? (
                <Link
                  href="/cancellations"
                  className="block w-full rounded-full bg-[#414c3c] px-4 py-2.5 text-center text-[12.5px] font-medium text-white transition hover:bg-[#343d30]"
                >
                  Review cancellation request
                </Link>
              ) : (
                <Link
                  href="/orders"
                  className="block w-full rounded-full border border-[#414c3c] bg-white px-4 py-2.5 text-center text-[12.5px] font-medium text-[#414c3c] transition hover:bg-[#f8f4ec]"
                >
                  View daily orders
                </Link>
              )}
            </div>
          </>
        )}
      </aside>

      {/* Popup - Pause subscription */}
      <ConfirmModal
        open={pendingAction === "pause" && Boolean(selected)}
        title="Pause this subscription?"
        description="Meals that are not yet locked are held until you resume the plan."
        requireReason
        reasonLabel="Reason (required)"
        reasonPlaceholder="Why is it being paused?"
        reasonValue={actionReason}
        onReasonChange={(val) => {
          setActionReason(val);
          if (actionError) setActionError(null);
        }}
        errorMessage={actionError}
        cancelLabel="Cancel"
        confirmLabel="Pause plan"
        variant="primary"
        onCancel={() => {
          if (pendingAction === "pause") {
      showAdminToast(
        "Subscription paused",
        "The change is recorded in the audit trail.",
      );
    } else if (pendingAction === "cancel") {
      showAdminToast(
        "Cancellation request created",
        "It is now waiting for approval.",
      );
    }
    setPendingAction(null);
          setActionError(null);
        }}
        onConfirm={confirmAction}
      />

      {/* Popup - Cancel plan */}
      <ConfirmModal
        open={pendingAction === "cancel" && Boolean(selected)}
        title="Start a cancellation for this plan?"
        description="This opens a cancellation request for approval. Nothing is cancelled or credited yet."
        requireReason
        reasonLabel="Reason (required)"
        reasonPlaceholder="Why is it being cancelled?"
        reasonValue={actionReason}
        onReasonChange={(val) => {
          setActionReason(val);
          if (actionError) setActionError(null);
        }}
        errorMessage={actionError}
        cancelLabel="Keep plan"
        confirmLabel="Create request"
        variant="danger"
        onCancel={() => {
          if (pendingAction === "pause") {
      showAdminToast(
        "Subscription paused",
        "The change is recorded in the audit trail.",
      );
    } else if (pendingAction === "cancel") {
      showAdminToast(
        "Cancellation request created",
        "It is now waiting for approval.",
      );
    }
    setPendingAction(null);
          setActionError(null);
        }}
        onConfirm={confirmAction}
      />
    </div>
  );
}
