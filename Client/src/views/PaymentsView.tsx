"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { DashboardBundle } from "@/models/subscription.model";
import type { PaymentHistoryItem } from "@/models/content.model";

interface PaymentsViewProps {
  dashboard: DashboardBundle;
  paymentHistory?: PaymentHistoryItem[];
}

function formatRupees(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

function downloadReceipt(title: string, amount: string, date: string) {
  const content = `DR DIET - PAYMENT RECEIPT\n\nItem: ${title}\nAmount: ${amount}\nDate: ${date}\nStatus: Paid\n`;
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `drdiet-receipt-${title.toLowerCase().replace(/\s+/g, "-")}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

export function PaymentsView({ dashboard, paymentHistory = [] }: PaymentsViewProps) {
  const [showAddMethod, setShowAddMethod] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] = useState<{
    id: string;
    title: string;
    sub: string;
    amount: string;
    badge: string;
    badgeTone: "paid" | "refunded";
  } | null>(null);
  const [methods, setMethods] = useState([
    { id: "pm-1", title: "UPI · ashish@okaxis", sub: "Default", type: "upi" as const },
    { id: "pm-2", title: "Card ending 4242", sub: "Expires 08/28", type: "card" as const },
  ]);
  const [newMethodLabel, setNewMethodLabel] = useState("");

  function handleSetDefault(id: string) {
    setMethods((prev) =>
      prev.map((m) => ({
        ...m,
        sub: m.id === id ? "Default" : m.sub === "Default" ? "Saved" : m.sub,
      }))
    );
    setOpenMenuId(null);
  }

  function handleRemoveMethod(id: string) {
    setMethods((prev) => prev.filter((m) => m.id !== id));
    setOpenMenuId(null);
  }

  const sub = dashboard.subscription;
  const subAmount = sub?.finalPaidPaise ? formatRupees(sub.finalPaidPaise) : "₹5,344";
  const subDate = sub?.startDate
    ? new Date(`${sub.startDate}T00:00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "12 Dec 2026";

  const transactions =
    paymentHistory.length > 0
      ? paymentHistory.map((item) => ({
          id: item.id,
          title: item.title,
          sub: item.subtitle,
          amount: formatRupees(item.amountPaise),
          badge: item.badge,
          badgeTone: item.badgeTone,
        }))
      : [
          ...(sub
            ? [
                {
                  id: sub.id,
                  title: `${sub.bandName ?? "Monthly"} Plan`,
                  sub: `${subDate} · Paid via Checkout`,
                  amount: subAmount,
                  badge: "Paid",
                  badgeTone: "paid" as const,
                },
              ]
            : []),
          {
            id: "tx-1",
            title: "Monthly Plan renewal",
            sub: "12 Jan 2027 · UPI",
            amount: "₹5,344",
            badge: "Paid",
            badgeTone: "paid" as const,
          },
          {
            id: "tx-2",
            title: "Missed delivery refund",
            sub: "6 Jan 2027 · Wallet",
            amount: "₹100",
            badge: "Refunded",
            badgeTone: "refunded" as const,
          },
        ];

  function handleAddMethod(e: React.FormEvent) {
    e.preventDefault();
    if (!newMethodLabel.trim()) return;
    setMethods((prev) => [
      ...prev,
      {
        id: `pm-${Date.now()}`,
        title: newMethodLabel.trim(),
        sub: "Saved",
        type: newMethodLabel.includes("@") ? "upi" : "card",
      },
    ]);
    setNewMethodLabel("");
    setShowAddMethod(false);
  }

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[660px] space-y-6">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 -mx-4 -mt-8 flex items-center justify-between border-b border-[#ebe0c9] bg-white px-4 py-3.5 sm:static sm:mx-0 sm:mt-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-3.5">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 text-[15px] font-medium text-[#1a1818] hover:opacity-80"
          >
            <span aria-hidden="true">←</span>
            <span>Payments &amp; Invoices</span>
          </Link>
        </div>

        {/* Saved payment methods */}
        <section className="space-y-3">
          <h2 className="text-[13px] font-medium text-[#1a1818]">Saved payment methods</h2>
          <div className="divide-y divide-[#ebe0c9] rounded-[14px] border border-[#ebe0c9] bg-white">
            {methods.length === 0 ? (
              <p className="px-4 py-4 text-[13px] text-[#7b7b7b]">
                No saved payment methods. Click &ldquo;+ Add payment method&rdquo; below.
              </p>
            ) : (
              methods.map((m) => (
                <div
                  key={m.id}
                  className="relative flex items-center justify-between px-4 py-3.5 first:rounded-t-[14px] last:rounded-b-[14px]"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#f8f4ec] text-[#414c3c]">
                      {m.type === "upi" ? (
                        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                          <rect x="4" y="2.5" width="12" height="15" rx="2" />
                          <path d="M8 14.5h4" strokeLinecap="round" />
                        </svg>
                      ) : (
                        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                          <rect x="2.5" y="4.5" width="15" height="11" rx="2" />
                          <path d="M2.5 8.5h15" />
                        </svg>
                      )}
                    </span>
                    <div>
                      <p className="text-[13px] font-medium text-[#1a1818]">{m.title}</p>
                      <p className="text-[11px] text-[#7b7b7b]">{m.sub}</p>
                    </div>
                  </div>
                  <div className="relative">
                    <button
                      type="button"
                      aria-label={`Options for ${m.title}`}
                      onClick={() => setOpenMenuId((prev) => (prev === m.id ? null : m.id))}
                      className="cursor-pointer rounded-full px-2 py-1 text-[14px] text-[#7b7b7b] hover:bg-[#f8f4ec] hover:text-[#1a1818]"
                    >
                      ⋮
                    </button>
                    {openMenuId === m.id ? (
                      <div className="absolute right-0 z-20 mt-1 w-36 overflow-hidden rounded-[10px] border border-[#ebe0c9] bg-white py-1 shadow-md">
                        {m.sub !== "Default" ? (
                          <button
                            type="button"
                            onClick={() => handleSetDefault(m.id)}
                            className="block w-full cursor-pointer px-3 py-2 text-left text-[12px] text-[#1a1818] hover:bg-[#f8f4ec]"
                          >
                            Set as Default
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => handleRemoveMethod(m.id)}
                          className="block w-full cursor-pointer px-3 py-2 text-left text-[12px] text-[#b91c1c] hover:bg-[#fef2f2]"
                        >
                          Remove
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>

          {!showAddMethod ? (
            <button
              type="button"
              onClick={() => setShowAddMethod(true)}
              className="cursor-pointer text-[13px] font-medium text-[#414c3c] hover:underline"
            >
              + Add payment method
            </button>
          ) : (
            <form onSubmit={handleAddMethod} className="flex gap-2">
              <input
                type="text"
                value={newMethodLabel}
                onChange={(e) => setNewMethodLabel(e.target.value)}
                placeholder="e.g. name@okicici or Card ending 1234"
                className="flex-1 rounded-[10px] border border-[#ebe0c9] bg-white px-3 py-2 text-[13px] text-[#1a1818]"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-2 text-[12px] font-medium text-white"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setShowAddMethod(false)}
                className="cursor-pointer rounded-full border border-[#ebe0c9] bg-white px-3 py-2 text-[12px] text-[#7b7b7b]"
              >
                Cancel
              </button>
            </form>
          )}
        </section>

        {/* Transactions */}
        <section className="space-y-3">
          <h2 className="text-[13px] font-medium text-[#1a1818]">Transactions</h2>
          <div className="divide-y divide-[#ebe0c9] overflow-hidden rounded-[14px] border border-[#ebe0c9] bg-white">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                onClick={() => setSelectedTx(tx)}
                className="flex cursor-pointer items-center justify-between px-4 py-3.5 transition hover:bg-[#fcfaf5]"
              >
                <div>
                  <p className="text-[13px] font-medium text-[#1a1818]">{tx.title}</p>
                  <p className="text-[11px] text-[#7b7b7b]">{tx.sub}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-[13px] font-medium text-[#1a1818]">{tx.amount}</p>
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        tx.badgeTone === "refunded"
                          ? "bg-[#e2e573]/60 text-[#414c3c]"
                          : "bg-[#f2f5f1] text-[#414c3c]"
                      }`}
                    >
                      {tx.badge}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={`Download invoice for ${tx.title}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      downloadReceipt(tx.title, tx.amount, tx.sub);
                    }}
                    className="cursor-pointer rounded-full p-1.5 text-[#7b7b7b] hover:bg-[#f8f4ec] hover:text-[#1a1818]"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M10 3.5v9m0 0 3.5-3.5M10 12.5 6.5 9" />
                      <path d="M4 15.5h12" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Invoice Detail Modal */}
        {selectedTx ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-[400px] space-y-4 rounded-[18px] bg-white p-5 shadow-xl">
              <div className="flex items-center justify-between border-b border-[#ebe0c9] pb-3">
                <h3 className="text-[16px] font-medium text-[#1a1818]">Invoice Details</h3>
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  className="cursor-pointer text-[14px] text-[#7b7b7b] hover:text-[#1a1818]"
                >
                  ✕
                </button>
              </div>
              <div className="space-y-2 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#7b7b7b]">Description</span>
                  <span className="font-medium text-[#1a1818]">{selectedTx.title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7b7b7b]">Date &amp; Method</span>
                  <span className="text-[#1a1818]">{selectedTx.sub}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7b7b7b]">Amount</span>
                  <span className="font-semibold text-[#1a1818]">{selectedTx.amount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7b7b7b]">Status</span>
                  <span className="rounded bg-[#f2f5f1] px-2 py-0.5 text-[11px] font-medium text-[#414c3c]">
                    {selectedTx.badge}
                  </span>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  className="flex-1 cursor-pointer rounded-full border border-[#ebe0c9] py-2 text-[13px] font-medium text-[#7b7b7b]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => downloadReceipt(selectedTx.title, selectedTx.amount, selectedTx.sub)}
                  className="flex-1 cursor-pointer rounded-full bg-[#414c3c] py-2 text-[13px] font-medium text-white"
                >
                  Download Receipt
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
