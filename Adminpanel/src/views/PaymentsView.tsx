"use client";

import React, { useMemo, useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";

type TxStatus = "Paid" | "Failed";
type MainTab = "Transactions" | "Wallet ledger" | "Reconciliation";

interface TransactionRow {
  id: string;
  date: string;
  customer: string;
  type: string;
  gatewayRef: string;
  method: string;
  amountPaise: number;
  status: TxStatus;
}

interface LedgerRow {
  id: string;
  date: string;
  customer: string;
  sourceReason: string;
  deltaPaise: number; // positive = credit, negative = debit
}

const INITIAL_TRANSACTIONS: TransactionRow[] = [
  {
    id: "TX-1",
    date: "27 Jan",
    customer: "Nisha Kapoor",
    type: "Renewal",
    gatewayRef: "pay_demo_1048",
    method: "UPI",
    amountPaise: 554_400,
    status: "Paid",
  },
  {
    id: "TX-2",
    date: "26 Jan",
    customer: "Lata Joshi",
    type: "New plan",
    gatewayRef: "pay_demo_1047",
    method: "Card",
    amountPaise: 554_400,
    status: "Failed",
  },
  {
    id: "TX-3",
    date: "25 Jan",
    customer: "Neha Rao",
    type: "New plan",
    gatewayRef: "pay_demo_1043",
    method: "UPI",
    amountPaise: 273_000,
    status: "Paid",
  },
  {
    id: "TX-4",
    date: "24 Jan",
    customer: "Farhan Ali",
    type: "Renewal",
    gatewayRef: "pay_demo_1040",
    method: "Card",
    amountPaise: 554_400,
    status: "Failed",
  },
  {
    id: "TX-5",
    date: "23 Jan",
    customer: "Priyanka Bose",
    type: "Trial meal",
    gatewayRef: "pay_demo_1036",
    method: "UPI",
    amountPaise: 9_900,
    status: "Paid",
  },
  {
    id: "TX-6",
    date: "22 Jan",
    customer: "Anil George",
    type: "Renewal",
    gatewayRef: "pay_demo_1031",
    method: "Net banking",
    amountPaise: 136_500,
    status: "Failed",
  },
  {
    id: "TX-7",
    date: "20 Jan",
    customer: "Meera Das",
    type: "New plan",
    gatewayRef: "pay_demo_1019",
    method: "Card",
    amountPaise: 1_524_600,
    status: "Paid",
  },
  {
    id: "TX-8",
    date: "12 Jan",
    customer: "Ashish Sharma",
    type: "New plan",
    gatewayRef: "pay_demo_0987",
    method: "Card",
    amountPaise: 554_400,
    status: "Paid",
  },
];

const INITIAL_LEDGER: LedgerRow[] = [
  {
    id: "LG-1",
    date: "24 Jan",
    customer: "Rohit Verma",
    sourceReason: "Cancellation credit · CR-1031",
    deltaPaise: 196_000,
  },
  {
    id: "LG-2",
    date: "19 Jan",
    customer: "Arjun Shetty",
    sourceReason: "Promotion",
    deltaPaise: 20_000,
  },
  {
    id: "LG-3",
    date: "15 Jan",
    customer: "Divya Pillai",
    sourceReason: "Used at checkout",
    deltaPaise: -15_000,
  },
  {
    id: "LG-4",
    date: "12 Dec",
    customer: "Ashish Sharma",
    sourceReason: "Used at checkout",
    deltaPaise: -40_000,
  },
];

const RECONCILIATION_ITEMS = [
  {
    ref: "pay_demo_1047",
    customer: "Lata Joshi",
    issue: "Gateway timeout — verify webhook before retry",
    amountPaise: 554_400,
  },
  {
    ref: "pay_demo_1040",
    customer: "Farhan Ali",
    issue: "Pending settlement confirmation from provider",
    amountPaise: 554_400,
  },
];

const CUSTOMER_BASE_BALANCES_PAISE: Record<string, number> = {
  "Ashish Sharma": 20_000,
  "Neha Rao": 0,
  "Arjun Shetty": 20_000,
  "Rohit Verma": 196_000,
};

function formatInr(paise: number): string {
  const rupees = Math.round(Math.abs(paise) / 100);
  return `₹${rupees.toLocaleString("en-IN")}`;
}

export function PaymentsView() {
  const [activeTab, setActiveTab] = useState<MainTab>("Transactions");
  const [search, setSearch] = useState<string>("");
  const [ledger, setLedger] = useState<LedgerRow[]>(INITIAL_LEDGER);
  const [balancesPaise, setBalancesPaise] = useState<Record<string, number>>(
    CUSTOMER_BASE_BALANCES_PAISE,
  );

  // Wallet adjustment form
  const [adjCustomer, setAdjCustomer] = useState<string>("Ashish Sharma");
  const [adjMode, setAdjMode] = useState<"Add credit" | "Deduct">("Add credit");
  const [adjAmountInput, setAdjAmountInput] = useState<string>("0");
  const [adjSource, setAdjSource] = useState<string>("Approved adjustment");
  const [adjReason, setAdjReason] = useState<string>("");
  const [secondApprovalAbove, setSecondApprovalAbove] = useState<string>("");
  const [adjError, setAdjError] = useState<string | null>(null);

  // Payment reversal form
  const [revRef, setRevRef] = useState<string>("");
  const [revReason, setRevReason] = useState<string>("");
  const [revError, setRevError] = useState<string | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const [confirmKind, setConfirmKind] = useState<"adjustment" | "reversal" | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return INITIAL_TRANSACTIONS;
    return INITIAL_TRANSACTIONS.filter(
      (tx) =>
        tx.customer.toLowerCase().includes(q) ||
        tx.gatewayRef.toLowerCase().includes(q) ||
        tx.type.toLowerCase().includes(q),
    );
  }, [search]);

  const currentBalancePaise = balancesPaise[adjCustomer] ?? 0;

  const handleSubmitAdjustment = () => {
    const rupees = Number.parseInt(adjAmountInput.replace(/[^0-9]/g, ""), 10) || 0;
    const deltaPaise = rupees * 100;

    if (deltaPaise <= 0) {
      setAdjError("Enter an amount greater than ₹0.");
      return;
    }
    if (adjMode === "Deduct" && currentBalancePaise - deltaPaise < 0) {
      setAdjError("Wallet balance cannot go below ₹0.");
      return;
    }
    setAdjError(null);
    setModalError(null);
    setConfirmKind("adjustment");
  };

  const executeAdjustment = () => {
    const rupees = Number.parseInt(adjAmountInput.replace(/[^0-9]/g, ""), 10) || 0;
    const deltaPaise = rupees * 100;
    if (!adjReason.trim()) {
      setModalError("A reason is required for the wallet ledger audit log.");
      return;
    }

    const signedDelta = adjMode === "Add credit" ? deltaPaise : -deltaPaise;
    const newEntry: LedgerRow = {
      id: `LG-${ledger.length + 1}`,
      date: "27 Jan",
      customer: adjCustomer,
      sourceReason: `${adjSource} · ${adjReason.trim()}`,
      deltaPaise: signedDelta,
    };

    setLedger((prev) => [newEntry, ...prev]);
    setBalancesPaise((prev) => ({
      ...prev,
      [adjCustomer]: (prev[adjCustomer] ?? 0) + signedDelta,
    }));
    setConfirmKind(null);
    setModalError(null);
    setAdjAmountInput("0");
    setAdjReason("");
    setAdjError(null);
    showAdminToast(
      "Sent for approval",
      "The balance changes only after approval.",
    );
    setToast(
      `Posted ${adjMode === "Add credit" ? "+" : "-"}${formatInr(deltaPaise)} ledger entry for ${adjCustomer}.`,
    );
  };

  const handleRequestReversal = () => {
    if (!revRef) {
      setRevError("Select a gateway reference to request a reversal.");
      return;
    }
    setRevError(null);
    setModalError(null);
    setConfirmKind("reversal");
  };

  const executeReversal = () => {
    if (!revReason.trim()) {
      setModalError("A reason is required to request a payment reversal.");
      return;
    }
    setConfirmKind(null);
    setModalError(null);
    showAdminToast(
      "Reversal requested",
      "No money moves until it is approved.",
    );
    setToast(`Submitted payment reversal request for ${revRef} (${revReason.trim()}).`);
    setRevRef("");
    setRevReason("");
    setRevError(null);
  };

  if (INITIAL_TRANSACTIONS.length === 0) {
    return (
      <AdminEmptyState
        title="No transactions in this period"
        description="Choose different dates to see payments."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:min-h-[calc(100vh-84px)] lg:flex-row lg:items-stretch">
      {/* Left Column */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
        {/* 4 KPI Cards */}
        <section
          aria-label="Payments summary"
          className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
        >
          <article className="rounded-[14px] border border-[#ebe0c9]/80 bg-white px-4 py-2.5">
            <p className="text-[11px] text-[#7b7b7b]">Revenue</p>
            <p className="mt-0.5 text-[22px] leading-[26px] font-semibold text-[#1a1818] tabular-nums">
              ₹5,86,400
            </p>
            <p className="mt-0.5 text-[10.5px] text-[#7b7b7b]">Paid incl. GST · 1–27 Jan</p>
          </article>

          <article className="rounded-[14px] border border-[#ebe0c9]/80 bg-white px-4 py-2.5">
            <p className="text-[11px] text-[#7b7b7b]">Failed payments</p>
            <p className="mt-0.5 text-[22px] leading-[26px] font-semibold text-[#dc2626] tabular-nums">
              3
            </p>
            <p className="mt-0.5 text-[10.5px] text-[#7b7b7b]">Last 7 days</p>
          </article>

          <article className="rounded-[14px] border border-[#ebe0c9]/80 bg-white px-4 py-2.5">
            <p className="text-[11px] text-[#7b7b7b]">Wallet credits</p>
            <p className="mt-0.5 text-[22px] leading-[26px] font-semibold text-[#1a1818] tabular-nums">
              ₹6,850
            </p>
            <p className="mt-0.5 text-[10.5px] text-[#7b7b7b]">Issued · 1–27 Jan</p>
          </article>

          <article className="rounded-[14px] border border-[#ebe0c9]/80 bg-white px-4 py-2.5">
            <p className="text-[11px] text-[#7b7b7b]">To reconcile</p>
            <p className="mt-0.5 text-[22px] leading-[26px] font-semibold text-[#b45309] tabular-nums">
              2
            </p>
            <p className="mt-0.5 text-[10.5px] text-[#7b7b7b]">Gateway vs records</p>
          </article>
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

        {/* Main Tabbed Table Card */}
        <section
          aria-label="Transactions and reconciliation"
          className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3"
        >
          {/* Tabs + Search */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="tablist" aria-label="Payments view" className="flex flex-wrap gap-1.5">
              {(["Transactions", "Wallet ledger", "Reconciliation"] as const).map((tab) => {
                const active = activeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab)}
                    className={`rounded-full px-3.5 py-1 text-[11.5px] font-medium transition ${
                      active
                        ? "bg-[#414c3c] text-white"
                        : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            <input
              type="search"
              aria-label="Search name or reference"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or reference"
              className="w-full rounded-xl border border-[#e2ddd0] bg-white px-3 py-1 text-[11.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none sm:w-[190px]"
            />
          </div>

          <div className="mt-2.5 overflow-x-auto">
            {activeTab === "Transactions" ? (
              <table className="w-full min-w-[600px] text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#ebe0c9] text-[11px] font-medium text-[#8d887e]">
                    <th className="pb-2 font-medium">Date</th>
                    <th className="pb-2 font-medium">Customer</th>
                    <th className="pb-2 font-medium">Type</th>
                    <th className="pb-2 font-medium">Gateway ref</th>
                    <th className="pb-2 font-medium">Method</th>
                    <th className="pb-2 text-right font-medium">Amount</th>
                    <th className="pb-2 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebe0c9]/70">
                  {filteredTx.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#fcfaf6]">
                      <td className="py-2 text-[#7b7b7b]">{tx.date}</td>
                      <td className="py-2 font-medium text-[#1a1818]">{tx.customer}</td>
                      <td className="py-2 text-[#5a6554]">{tx.type}</td>
                      <td className="py-2 text-[#7b7b7b]">{tx.gatewayRef}</td>
                      <td className="py-2 text-[#5a6554]">{tx.method}</td>
                      <td className="py-2 text-right font-medium text-[#1a1818] tabular-nums">
                        {formatInr(tx.amountPaise)}
                      </td>
                      <td className="py-2 text-right">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${
                            tx.status === "Paid"
                              ? "bg-[#dcfce7] text-[#15803d]"
                              : "bg-[#fee2e2] text-[#dc2626]"
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : activeTab === "Wallet ledger" ? (
              <table className="w-full min-w-[540px] text-left text-[11.5px]">
                <thead>
                  <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                    <th className="pb-1.5 font-medium">Date</th>
                    <th className="pb-1.5 font-medium">Customer</th>
                    <th className="pb-1.5 font-medium">Source and reason</th>
                    <th className="pb-1.5 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebe0c9]/70">
                  {ledger.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2 text-[#7b7b7b]">{row.date}</td>
                      <td className="py-2 font-medium text-[#1a1818]">{row.customer}</td>
                      <td className="py-2 text-[#5a6554]">{row.sourceReason}</td>
                      <td
                        className={`py-2 text-right font-semibold tabular-nums ${
                          row.deltaPaise >= 0 ? "text-[#15803d]" : "text-[#1a1818]"
                        }`}
                      >
                        {row.deltaPaise >= 0 ? "+ " : "− "}
                        {formatInr(row.deltaPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="divide-y divide-[#ebe0c9]/70 text-[12px]">
                {RECONCILIATION_ITEMS.map((item) => (
                  <div key={item.ref} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="font-medium text-[#1a1818]">
                        {item.customer} · <span className="text-[#7b7b7b]">{item.ref}</span>
                      </p>
                      <p className="text-[11px] text-[#b45309]">{item.issue}</p>
                    </div>
                    <span className="font-semibold text-[#1a1818] tabular-nums">
                      {formatInr(item.amountPaise)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Recent Wallet Ledger Card */}
        <section
          aria-label="Recent wallet ledger"
          className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3"
        >
          <div>
            <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Recent wallet ledger</h2>

            <table className="mt-2.5 w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[11.5px] font-medium text-[#8d887e]">
                  <th className="pb-2 font-medium">Date</th>
                  <th className="pb-2 font-medium">Customer</th>
                  <th className="pb-2 font-medium">Source and reason</th>
                  <th className="pb-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {ledger.slice(0, 4).map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 text-[#7b7b7b]">{row.date}</td>
                    <td className="py-2.5 font-medium text-[#1a1818]">{row.customer}</td>
                    <td className="py-2.5 text-[#5a6554]">{row.sourceReason}</td>
                    <td
                      className={`py-2.5 text-right font-semibold tabular-nums ${
                        row.deltaPaise >= 0 ? "text-[#15803d]" : "text-[#1a1818]"
                      }`}
                    >
                      {row.deltaPaise >= 0 ? "+ " : "− "}
                      {formatInr(row.deltaPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-2 text-[10.5px] text-[#8d887e]">
            Balances come only from ledger entries. They cannot be typed over.
          </p>
        </section>
      </div>

      {/* Right Column */}
      <aside
        aria-label="Wallet adjustment and payment reversal"
        className="flex w-full shrink-0 flex-col gap-3 lg:w-[390px] xl:w-[420px]"
      >
        {/* Wallet Adjustment Card */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
          <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Wallet adjustment</h2>

          <div className="mt-2 space-y-2">
            <div>
              <label htmlFor="adj-cust" className="block text-[10.5px] text-[#7b7b7b]">
                Customer
              </label>
              <select
                id="adj-cust"
                value={adjCustomer}
                onChange={(e) => {
                  setAdjCustomer(e.target.value);
                  setAdjError(null);
                }}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1.5 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              >
                {Object.keys(CUSTOMER_BASE_BALANCES_PAISE).map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <span className="text-[11px] text-[#7b7b7b]">Current balance</span>
              <span className="text-[16px] font-semibold text-[#1a1818] tabular-nums">
                {formatInr(currentBalancePaise)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(["Add credit", "Deduct"] as const).map((mode) => {
                const active = adjMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setAdjMode(mode);
                      setAdjError(null);
                    }}
                    className={`rounded-full py-1.5 text-[11.5px] font-medium transition ${
                      active
                        ? "bg-[#414c3c] text-white"
                        : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>

            <div>
              <label htmlFor="adj-amt" className="block text-[10.5px] text-[#7b7b7b]">
                Amount
              </label>
              <div className="relative mt-0.5">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[12px] text-[#7b7b7b]">
                  ₹
                </span>
                <input
                  id="adj-amt"
                  type="text"
                  inputMode="numeric"
                  value={adjAmountInput}
                  onChange={(e) => {
                    setAdjAmountInput(e.target.value.replace(/[^0-9]/g, ""));
                    if (adjError) setAdjError(null);
                  }}
                  className="w-full rounded-lg border border-[#d6cfc0] py-1.5 pr-2.5 pl-6 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="adj-src" className="block text-[10.5px] text-[#7b7b7b]">
                Source
              </label>
              <input
                id="adj-src"
                type="text"
                value={adjSource}
                onChange={(e) => setAdjSource(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="adj-reason" className="block text-[10.5px] text-[#7b7b7b]">
                Reason (required)
              </label>
              <textarea
                id="adj-reason"
                rows={2}
                value={adjReason}
                onChange={(e) => {
                  setAdjReason(e.target.value);
                  if (adjError) setAdjError(null);
                }}
                placeholder="Add a reason for the audit log"
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="adj-limit" className="block text-[10.5px] text-[#7b7b7b]">
                Second approval above
              </label>
              <input
                id="adj-limit"
                type="text"
                value={secondApprovalAbove}
                onChange={(e) => setSecondApprovalAbove(e.target.value)}
                placeholder="Limit not set"
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            {adjError ? (
              <p role="alert" className="text-[11px] font-medium text-[#dc2626]">
                {adjError}
              </p>
            ) : null}

            <button
              type="button"
              onClick={handleSubmitAdjustment}
              className="mt-1 w-full rounded-full bg-[#414c3c] py-2 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
            >
              Submit for approval
            </button>
          </div>
        </section>

        {/* Payment Reversal Card */}
        <section className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
          <div className="space-y-2">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Payment reversal</h2>
              <p className="mt-0.5 text-[10.5px] leading-[14px] text-[#7b7b7b]">
                For duplicate or failed-processing payments only. Cancellations are credited to the
                wallet.
              </p>
            </div>

            <div>
              <label htmlFor="rev-ref" className="block text-[10.5px] text-[#7b7b7b]">
                Gateway reference
              </label>
              <select
                id="rev-ref"
                value={revRef}
                onChange={(e) => {
                  setRevRef(e.target.value);
                  if (revError) setRevError(null);
                }}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1.5 text-[12px] text-[#5a6554] focus:border-[#414c3c] focus:outline-none"
              >
                <option value="">Select a transaction</option>
                {INITIAL_TRANSACTIONS.map((tx) => (
                  <option key={tx.id} value={tx.gatewayRef}>
                    {tx.gatewayRef} ({tx.customer})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rev-reason" className="block text-[10.5px] text-[#7b7b7b]">
                Reason (required)
              </label>
              <input
                id="rev-reason"
                type="text"
                value={revReason}
                onChange={(e) => {
                  setRevReason(e.target.value);
                  if (revError) setRevError(null);
                }}
                placeholder="Add a reason"
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            {revError ? (
              <p role="alert" className="text-[11px] font-medium text-[#dc2626]">
                {revError}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleRequestReversal}
            className="mt-2.5 w-full rounded-full border border-[#dc2626] bg-white py-2 text-[12px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2]"
          >
            Request reversal
          </button>
        </section>
      </aside>

      {/* Popup - Wallet adjustment */}
      <ConfirmModal
        open={confirmKind === "adjustment"}
        title="Send this adjustment for approval?"
        description={`${adjCustomer}'s wallet balance does not change until another permitted person approves it.`}
        requireReason
        reasonLabel="Reason (required)"
        reasonPlaceholder="Why is this adjustment needed?"
        reasonValue={adjReason}
        onReasonChange={(val) => {
          setAdjReason(val);
          if (modalError) setModalError(null);
        }}
        errorMessage={modalError}
        cancelLabel="Cancel"
        confirmLabel="Submit"
        variant="primary"
        onCancel={() => {
          setConfirmKind(null);
          setModalError(null);
        }}
        onConfirm={executeAdjustment}
      />

      {/* Popup - Payment reversal */}
      <ConfirmModal
        open={confirmKind === "reversal"}
        title="Request this reversal?"
        description="Use this only for duplicate or failed-processing payments. It needs approval before money moves."
        requireReason
        reasonLabel="Reason (required)"
        reasonPlaceholder="What went wrong?"
        reasonValue={revReason}
        onReasonChange={(val) => {
          setRevReason(val);
          if (modalError) setModalError(null);
        }}
        errorMessage={modalError}
        cancelLabel="Cancel"
        confirmLabel="Request reversal"
        variant="danger"
        onCancel={() => {
          setConfirmKind(null);
          setModalError(null);
        }}
        onConfirm={executeReversal}
      />
    </div>
  );
}
