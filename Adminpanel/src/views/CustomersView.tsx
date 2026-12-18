"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";

type CustomerStatus =
  | "Active"
  | "Paused"
  | "Expired"
  | "Payment failed"
  | "Suspended";

interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  plan: string;
  goal: string;
  area: string;
  status: CustomerStatus;
  diet: string;
  spicePreference: string;
  allergy: string;
  hardRestrictions: string;
  dislikes: string;
  addressLine1: string;
  addressLine2: string;
  subscriptionSummary: string;
  subscriptionRequest: string;
  nextDelivery: string;
  lastPayment: string;
  walletBalancePaise: number;
  supportTicket: string;
  supportStatus: string;
}

const INITIAL_CUSTOMERS: CustomerRecord[] = [
  {
    id: "C-101",
    name: "Ashish Sharma",
    email: "ashish@drdiet.fit",
    phone: "+91 98765 43210",
    plan: "Monthly",
    goal: "Weight Loss",
    area: "HSR Layout",
    status: "Active",
    diet: "Veg + Egg",
    spicePreference: "Not recorded",
    allergy: "Allergy: peanuts",
    hardRestrictions: "Hard restrictions: none",
    dislikes: "Dislikes: none recorded",
    addressLine1: "Flat 402, Green Glen Gardens, HSR Layout",
    addressLine2: "Bangalore 560102, Karnataka",
    subscriptionSummary: "Monthly · 11 of 22 used",
    subscriptionRequest: "Cancellation CR-1042",
    nextDelivery: "28 Jan · Lunch",
    lastPayment: "₹5,544 · 12 Jan",
    walletBalancePaise: 20_000,
    supportTicket: "T-302 · Change delivery slot",
    supportStatus: "Resolved",
  },
  {
    id: "C-102",
    name: "Neha Rao",
    email: "neha.rao@drdiet.fit",
    phone: "+91 98450 11224",
    plan: "Weekly",
    goal: "Balanced Meal",
    area: "Bellandur",
    status: "Active",
    diet: "Veg",
    spicePreference: "Less spicy",
    allergy: "Allergy: none",
    hardRestrictions: "Hard restrictions: no mushrooms",
    dislikes: "Dislikes: brinjal",
    addressLine1: "Villa 14, Adarsh Palm Retreat, Bellandur",
    addressLine2: "Bangalore 560103, Karnataka",
    subscriptionSummary: "Weekly · 4 of 10 used",
    subscriptionRequest: "Cancellation CR-1041",
    nextDelivery: "28 Jan · Lunch",
    lastPayment: "₹2,730 · 20 Jan",
    walletBalancePaise: 0,
    supportTicket: "T-298 · Skip tomorrow breakfast",
    supportStatus: "Resolved",
  },
  {
    id: "C-103",
    name: "Rahul Menon",
    email: "rahul.m@drdiet.fit",
    phone: "+91 99001 55873",
    plan: "Monthly",
    goal: "Weight Gain",
    area: "Koramangala",
    status: "Active",
    diet: "Egg",
    spicePreference: "Medium",
    allergy: "Allergy: soy",
    hardRestrictions: "Hard restrictions: soy-free",
    dislikes: "Dislikes: none recorded",
    addressLine1: "18, 4th Block, Koramangala",
    addressLine2: "Bangalore 560034, Karnataka",
    subscriptionSummary: "Monthly · 12 of 30 used",
    subscriptionRequest: "Cancellation CR-1040",
    nextDelivery: "28 Jan · Lunch",
    lastPayment: "₹7,245 · 10 Jan",
    walletBalancePaise: 35_000,
    supportTicket: "None",
    supportStatus: "—",
  },
  {
    id: "C-104",
    name: "Sana Khan",
    email: "sana.khan@drdiet.fit",
    phone: "+91 97410 30961",
    plan: "Weekly",
    goal: "Weight Loss",
    area: "BTM Layout",
    status: "Active",
    diet: "Veg",
    spicePreference: "Medium",
    allergy: "Allergy: none",
    hardRestrictions: "Hard restrictions: none",
    dislikes: "Dislikes: none recorded",
    addressLine1: "204, Lakeview Residency, BTM Layout",
    addressLine2: "Bangalore 560076, Karnataka",
    subscriptionSummary: "Weekly · 4 of 5 used",
    subscriptionRequest: "Cancellation CR-1039",
    nextDelivery: "28 Jan · Lunch",
    lastPayment: "₹1,365 · 22 Jan",
    walletBalancePaise: 10_000,
    supportTicket: "None",
    supportStatus: "—",
  },
  {
    id: "C-105",
    name: "Vikram Iyer",
    email: "vikram.iyer@drdiet.fit",
    phone: "+91 98860 74512",
    plan: "Monthly",
    goal: "Balanced Meal",
    area: "Koramangala",
    status: "Active",
    diet: "Egg",
    spicePreference: "Spicy",
    allergy: "Allergy: none",
    hardRestrictions: "Hard restrictions: none",
    dislikes: "Dislikes: none recorded",
    addressLine1: "72, 6th Block, Koramangala",
    addressLine2: "Bangalore 560095, Karnataka",
    subscriptionSummary: "Monthly · 8 of 22 used",
    subscriptionRequest: "None",
    nextDelivery: "28 Jan · Breakfast",
    lastPayment: "₹5,544 · 18 Jan",
    walletBalancePaise: 0,
    supportTicket: "T-310 · Failed breakfast delivery",
    supportStatus: "Open",
  },
  {
    id: "C-106",
    name: "Meera Das",
    email: "meera.das@drdiet.fit",
    phone: "+91 90080 26347",
    plan: "Quarterly",
    goal: "Weight Loss",
    area: "HSR Layout",
    status: "Active",
    diet: "Veg",
    spicePreference: "Mild",
    allergy: "Allergy: none",
    hardRestrictions: "Hard restrictions: none",
    dislikes: "Dislikes: cauliflower",
    addressLine1: "19, Sector 2, HSR Layout",
    addressLine2: "Bangalore 560102, Karnataka",
    subscriptionSummary: "Quarterly · 20 of 66 used",
    subscriptionRequest: "None",
    nextDelivery: "28 Jan · Lunch",
    lastPayment: "₹15,246 · 02 Jan",
    walletBalancePaise: 50_000,
    supportTicket: "None",
    supportStatus: "—",
  },
  {
    id: "C-107",
    name: "Arjun Shetty",
    email: "arjun.s@drdiet.fit",
    phone: "+91 96320 48105",
    plan: "Monthly",
    goal: "Weight Gain",
    area: "HSR Layout",
    status: "Paused",
    diet: "Veg + Egg",
    spicePreference: "Medium",
    allergy: "Allergy: none",
    hardRestrictions: "Hard restrictions: none",
    dislikes: "Dislikes: none recorded",
    addressLine1: "88, Sector 1, HSR Layout",
    addressLine2: "Bangalore 560102, Karnataka",
    subscriptionSummary: "Monthly · 14 of 22 used",
    subscriptionRequest: "Paused till 28 Jan",
    nextDelivery: "29 Jan · Lunch",
    lastPayment: "₹5,544 · 05 Jan",
    walletBalancePaise: 0,
    supportTicket: "None",
    supportStatus: "—",
  },
  {
    id: "C-108",
    name: "Karan Gupta",
    email: "karan.g@drdiet.fit",
    phone: "+91 95380 62790",
    plan: "Monthly",
    goal: "Weight Loss",
    area: "BTM Layout",
    status: "Expired",
    diet: "Veg",
    spicePreference: "Not recorded",
    allergy: "Allergy: none",
    hardRestrictions: "Hard restrictions: none",
    dislikes: "Dislikes: none recorded",
    addressLine1: "12, 2nd Stage, BTM Layout",
    addressLine2: "Bangalore 560076, Karnataka",
    subscriptionSummary: "Monthly · 22 of 22 used",
    subscriptionRequest: "None",
    nextDelivery: "None",
    lastPayment: "₹5,544 · 24 Dec",
    walletBalancePaise: 15_000,
    supportTicket: "None",
    supportStatus: "—",
  },
  {
    id: "C-109",
    name: "Lata Joshi",
    email: "lata.joshi@drdiet.fit",
    phone: "+91 94480 19036",
    plan: "Monthly",
    goal: "Balanced Meal",
    area: "Bellandur",
    status: "Payment failed",
    diet: "Veg",
    spicePreference: "Mild",
    allergy: "Allergy: none",
    hardRestrictions: "Hard restrictions: none",
    dislikes: "Dislikes: none recorded",
    addressLine1: "305, Eco Space Rd, Bellandur",
    addressLine2: "Bangalore 560103, Karnataka",
    subscriptionSummary: "Monthly · 0 of 22 used",
    subscriptionRequest: "Payment retry pending",
    nextDelivery: "On hold",
    lastPayment: "₹5,544 · Failed",
    walletBalancePaise: 0,
    supportTicket: "T-309 · Payment retry link",
    supportStatus: "Open",
  },
  {
    id: "C-110",
    name: "Imran Sheikh",
    email: "imran.s@drdiet.fit",
    phone: "+91 93420 87154",
    plan: "—",
    goal: "—",
    area: "HSR Layout",
    status: "Suspended",
    diet: "Not recorded",
    spicePreference: "Not recorded",
    allergy: "Allergy: none",
    hardRestrictions: "Hard restrictions: none",
    dislikes: "Dislikes: none recorded",
    addressLine1: "45, 27th Main, HSR Layout",
    addressLine2: "Bangalore 560102, Karnataka",
    subscriptionSummary: "No active plan",
    subscriptionRequest: "Account suspended",
    nextDelivery: "None",
    lastPayment: "None",
    walletBalancePaise: 0,
    supportTicket: "None",
    supportStatus: "—",
  },
];

const PAGE_SIZE = 10;
const TOTAL_CUSTOMERS_BADGE = 212;

function formatInr(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString("en-IN")}`;
}

function customerStatusClass(status: CustomerStatus): string {
  switch (status) {
    case "Active":
      return "bg-[#dcfce7] text-[#15803d]";
    case "Paused":
      return "bg-[#fef3c7] text-[#b45309]";
    case "Expired":
      return "bg-[#f1ede3] text-[#7b7b7b]";
    case "Payment failed":
    case "Suspended":
      return "bg-[#fee2e2] text-[#dc2626]";
  }
}

export function CustomersView() {
  const [customers, setCustomers] = useState<CustomerRecord[]>(INITIAL_CUSTOMERS);
  const [search, setSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [planFilter, setPlanFilter] = useState<string>("All");
  const [goalFilter, setGoalFilter] = useState<string>("All");
  const [areaFilter, setAreaFilter] = useState<string>("All");
  const [page, setPage] = useState<number>(0);
  const [selectedId, setSelectedId] = useState<string>(INITIAL_CUSTOMERS[0]?.id ?? "");

  const [reason, setReason] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showSuspendModal, setShowSuspendModal] = useState<boolean>(false);
  const [showReactivateModal, setShowReactivateModal] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (q) {
        const match =
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      if (planFilter !== "All" && c.plan !== planFilter) return false;
      if (goalFilter !== "All" && c.goal !== goalFilter) return false;
      if (areaFilter !== "All" && c.area !== areaFilter) return false;
      return true;
    });
  }, [customers, search, statusFilter, planFilter, goalFilter, areaFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const selected = useMemo(() => {
    const match = filtered.find((c) => c.id === selectedId);
    return match ?? pageRows[0] ?? filtered[0] ?? null;
  }, [filtered, pageRows, selectedId]);

  const handleToggleSuspend = () => {
    if (!selected) return;
    setModalError(null);
    if (selected.status !== "Suspended") {
      setShowSuspendModal(true);
    } else {
      setShowReactivateModal(true);
    }
  };

  const confirmReactivate = () => {
    if (!selected) return;
    if (!reason.trim()) {
      setModalError("A reason is required to reactivate an account.");
      return;
    }
    setCustomers((prev) =>
      prev.map((c) => (c.id === selected.id ? { ...c, status: "Active" } : c)),
    );
    setShowReactivateModal(false);
    setModalError(null);
    showAdminToast("Account reactivated", `${selected.name} can sign in again.`);
    setToast(`Reactivated ${selected.name} (${reason.trim()}).`);
    setReason("");
    setErrorMsg(null);
  };

  const confirmSuspend = () => {
    if (!selected) return;
    if (!reason.trim()) {
      setModalError("A reason is required to suspend an account.");
      return;
    }
    setCustomers((prev) =>
      prev.map((c) => (c.id === selected.id ? { ...c, status: "Suspended" } : c)),
    );
    setShowSuspendModal(false);
    setModalError(null);
    showAdminToast("Account suspended", `${selected.name} can't sign in until it is restored.`);
    setToast(`Suspended ${selected.name} (${reason.trim()}).`);
    setReason("");
    setErrorMsg(null);
  };

  if (customers.length === 0) {
    return (
      <AdminEmptyState
        title="No customers yet"
        description="Customers appear here after they sign up."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3.5 lg:min-h-[calc(100vh-84px)] lg:flex-row lg:items-stretch">
      {/* Left Column: Search, Filters, Table */}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Search name, phone or email"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search name, phone or email"
            className="w-full rounded-xl border border-[#e2ddd0] bg-white px-3.5 py-1.5 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none sm:w-[220px]"
          />

          {[
            {
              label: "Status",
              value: statusFilter,
              setter: setStatusFilter,
              options: ["All", "Active", "Paused", "Expired", "Payment failed", "Suspended"],
            },
            {
              label: "Plan",
              value: planFilter,
              setter: setPlanFilter,
              options: ["All", "Monthly", "Weekly", "Quarterly"],
            },
            {
              label: "Goal",
              value: goalFilter,
              setter: setGoalFilter,
              options: ["All", "Weight Loss", "Balanced Meal", "Weight Gain"],
            },
            {
              label: "Area",
              value: areaFilter,
              setter: setAreaFilter,
              options: ["All", "HSR Layout", "Bellandur", "Koramangala", "BTM Layout"],
            },
          ].map((f) => (
            <div key={f.label} className="relative">
              <select
                aria-label={`Filter by ${f.label}`}
                value={f.value}
                onChange={(e) => {
                  f.setter(e.target.value);
                  setPage(0);
                }}
                className="cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white py-1.5 pr-7 pl-3.5 text-[11.5px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              >
                {f.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt === "All" ? f.label : opt}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[9px] text-[#5a6554]">
                ▾
              </span>
            </div>
          ))}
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

        {/* Customers Table Card */}
        <section
          aria-label="Customers directory"
          className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[11.5px] font-medium text-[#8d887e]">
                  <th className="pb-2.5 pl-2.5 font-medium">Customer</th>
                  <th className="pb-2.5 font-medium">Phone</th>
                  <th className="pb-2.5 font-medium">Plan</th>
                  <th className="pb-2.5 font-medium">Goal</th>
                  <th className="pb-2.5 font-medium">Area</th>
                  <th className="pb-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[13px] text-[#7b7b7b]">
                      No customers match the current filters.
                    </td>
                  </tr>
                ) : (
                  pageRows.map((c) => {
                    const isSelected = selected?.id === c.id;
                    return (
                      <tr
                        key={c.id}
                        onClick={() => {
                          setSelectedId(c.id);
                          setErrorMsg(null);
                        }}
                        className={`cursor-pointer transition ${
                          isSelected ? "bg-[#f4f6f0]" : "hover:bg-[#fcfaf6]"
                        }`}
                      >
                        <td className="py-3.5 pl-2.5 font-medium text-[#1a1818]">{c.name}</td>
                        <td className="py-3.5 text-[#5a6554] tabular-nums">{c.phone}</td>
                        <td className="py-3.5 text-[#5a6554]">{c.plan}</td>
                        <td className="py-3.5 text-[#5a6554]">{c.goal}</td>
                        <td className="py-3.5 text-[#5a6554]">{c.area}</td>
                        <td className="py-3.5">
                          <span
                            className={`inline-flex rounded-full px-3 py-0.5 text-[11px] font-medium ${customerStatusClass(
                              c.status,
                            )}`}
                          >
                            {c.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-[#ebe0c9]/70 pt-2.5">
            <p className="text-[11px] text-[#7b7b7b]">
              Showing {pageRows.length} of{" "}
              {filtered.length === customers.length ? TOTAL_CUSTOMERS_BADGE : filtered.length}{" "}
              customers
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
      </div>

      {/* Right Column: Customer Detail Drawer */}
      <aside
        aria-label="Customer details"
        className="flex w-full shrink-0 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4 lg:w-[400px] xl:w-[440px]"
      >
        {!selected ? (
          <p className="py-10 text-center text-[13px] text-[#7b7b7b]">
            Select a customer to view profile details.
          </p>
        ) : (
          <>
            <div className="space-y-2.5">
              {/* Header */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[18px] leading-[22px] font-semibold text-[#1a1818]">
                    {selected.name}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#7b7b7b]">
                    {selected.email} · {selected.phone}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${customerStatusClass(
                    selected.status,
                  )}`}
                >
                  {selected.status}
                </span>
              </div>

              {/* Goals and preferences */}
              <div>
                <h3 className="text-[12px] font-semibold text-[#1a1818]">Goals and preferences</h3>
                <dl className="mt-1 space-y-0.5 text-[11.5px]">
                  <div className="flex justify-between">
                    <dt className="text-[#8d887e]">Goal</dt>
                    <dd className="font-medium text-[#1a1818]">{selected.goal}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#8d887e]">Diet</dt>
                    <dd className="font-medium text-[#1a1818]">{selected.diet}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#8d887e]">Spice preference</dt>
                    <dd className="text-[#5a6554]">{selected.spicePreference}</dd>
                  </div>
                </dl>
              </div>

              {/* Restricted Allergen Box */}
              <div className="rounded-xl bg-[#fdf5df] px-3.5 py-2 text-[11px]">
                <p className="text-[10.5px] font-medium text-[#b45309]">
                  Restricted · visible to permitted roles
                </p>
                <p className="mt-0.5 font-semibold text-[#dc2626]">{selected.allergy}</p>
                <p className="text-[#5a6554]">{selected.hardRestrictions}</p>
                <p className="text-[#5a6554]">{selected.dislikes}</p>
              </div>

              {/* Address */}
              <div>
                <h3 className="text-[12px] font-semibold text-[#1a1818]">Address</h3>
                <p className="mt-0.5 text-[11px] leading-[15px] text-[#5a6554]">
                  {selected.addressLine1}
                  <br />
                  {selected.addressLine2}
                </p>
              </div>

              {/* Subscription */}
              <div>
                <h3 className="text-[12px] font-semibold text-[#1a1818]">Subscription</h3>
                <dl className="mt-1 space-y-0.5 text-[11.5px]">
                  <div className="flex justify-between">
                    <dt className="text-[#8d887e]">Plan</dt>
                    <dd className="font-medium text-[#1a1818]">{selected.subscriptionSummary}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#8d887e]">Request</dt>
                    <dd className="font-medium text-[#1a1818]">{selected.subscriptionRequest}</dd>
                  </div>
                </dl>
              </div>

              {/* Orders and payments */}
              <div>
                <h3 className="text-[12px] font-semibold text-[#1a1818]">Orders and payments</h3>
                <dl className="mt-1 space-y-0.5 text-[11.5px]">
                  <div className="flex justify-between">
                    <dt className="text-[#8d887e]">Next delivery</dt>
                    <dd className="font-medium text-[#1a1818]">{selected.nextDelivery}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#8d887e]">Last payment</dt>
                    <dd className="font-medium text-[#1a1818]">{selected.lastPayment}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#8d887e]">Wallet balance</dt>
                    <dd className="font-medium text-[#1a1818] tabular-nums">
                      {formatInr(selected.walletBalancePaise)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Support */}
              <div>
                <h3 className="text-[12px] font-semibold text-[#1a1818]">Support</h3>
                <div className="mt-0.5 flex justify-between text-[11.5px]">
                  <span className="text-[#7b7b7b]">{selected.supportTicket}</span>
                  <span className="font-medium text-[#1a1818]">{selected.supportStatus}</span>
                </div>
              </div>

              {/* Quick Links */}
              <div className="space-y-1.5 pt-0.5">
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/orders"
                    className="rounded-full border border-[#414c3c]/60 bg-white py-1.5 text-center text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
                  >
                    View orders
                  </Link>
                  <Link
                    href="/payments"
                    className="rounded-full border border-[#414c3c]/60 bg-white py-1.5 text-center text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
                  >
                    View wallet
                  </Link>
                </div>
                <Link
                  href="/support"
                  className="block w-full rounded-full bg-[#414c3c] py-1.5 text-center text-[11.5px] font-medium text-white transition hover:bg-[#343d30]"
                >
                  Create support ticket
                </Link>
              </div>
            </div>

            {/* Account control */}
            <div className="mt-2.5 border-t border-[#ebe0c9]/70 pt-2">
              <h3 className="text-[12px] font-semibold text-[#1a1818]">Account control</h3>
              <label htmlFor="cust-reason" className="mt-1 block text-[10px] text-[#7b7b7b]">
                Reason (required)
              </label>
              <input
                id="cust-reason"
                type="text"
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Add a reason"
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
              />
              {errorMsg ? (
                <p role="alert" className="mt-1 text-[10.5px] font-medium text-[#dc2626]">
                  {errorMsg}
                </p>
              ) : null}
              <button
                type="button"
                onClick={handleToggleSuspend}
                className={`mt-2 w-full rounded-full border bg-white py-1.5 text-[11.5px] font-medium transition ${
                  selected.status === "Suspended"
                    ? "border-[#414c3c] text-[#1a1818] hover:bg-[#f8f4ec]"
                    : "border-[#dc2626] text-[#dc2626] hover:bg-[#fef2f2]"
                }`}
              >
                {selected.status === "Suspended" ? "Reactivate account" : "Suspend account"}
              </button>
            </div>
          </>
        )}
      </aside>

      {/* Popup - Suspend account */}
      <ConfirmModal
        open={showSuspendModal && Boolean(selected)}
        title={selected ? `Suspend ${selected.name}'s account?` : "Suspend account?"}
        description="They can't sign in until the account is restored. Their history is kept."
        requireReason
        reasonLabel="Reason (required)"
        reasonPlaceholder="Why is it being suspended?"
        reasonValue={reason}
        onReasonChange={(val) => {
          setReason(val);
          if (modalError) setModalError(null);
        }}
        errorMessage={modalError}
        cancelLabel="Cancel"
        confirmLabel="Suspend account"
        variant="danger"
        onCancel={() => {
          setShowSuspendModal(false);
          setModalError(null);
        }}
        onConfirm={confirmSuspend}
      />

      {/* Popup - Reactivate account */}
      <ConfirmModal
        open={showReactivateModal && Boolean(selected)}
        title={selected ? `Reactivate ${selected.name}'s account?` : "Reactivate account?"}
        description="They will be able to sign in again. Check their plan and scheduled deliveries afterwards."
        requireReason
        reasonLabel="Reason (required)"
        reasonPlaceholder="Why is it being reactivated?"
        reasonValue={reason}
        onReasonChange={(val) => {
          setReason(val);
          if (modalError) setModalError(null);
        }}
        errorMessage={modalError}
        cancelLabel="Cancel"
        confirmLabel="Reactivate account"
        variant="primary"
        onCancel={() => {
          setShowReactivateModal(false);
          setModalError(null);
        }}
        onConfirm={confirmReactivate}
      />
    </div>
  );
}
