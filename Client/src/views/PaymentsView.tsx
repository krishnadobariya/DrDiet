"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { DashboardBundle } from "@/models/subscription.model";
import type { PaymentHistoryItem, PaymentMethodItem } from "@/models/content.model";

interface PaymentsViewProps {
  dashboard: DashboardBundle;
  paymentHistory?: PaymentHistoryItem[];
  initialMethods?: PaymentMethodItem[];
}

import { downloadInvoicePdf } from "@/lib/invoicePdf";

function formatRupees(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

function downloadReceipt(title: string, amount: string, date: string) {
  const safeId = title.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10).toUpperCase() || "RECEIPT";
  const normalizedAmount = amount.replace(/₹/g, "Rs. ");
  downloadInvoicePdf(
    {
      invoiceNumber: `#${safeId}`,
      issueDate: date,
      statusLabel: "PAID",
      planName: title,
      durationLabel: "Subscription",
      startDate: date,
      paymentMethod: "Online Payment",
      items: [
        {
          description: title,
          subDescription: `Billing date: ${date}`,
          quantityLabel: "-",
          unitRateLabel: normalizedAmount,
          amountLabel: normalizedAmount,
        },
      ],
      subtotalLabel: normalizedAmount,
      deliveryFeeLabel: "Rs. 0",
      taxLabel: "Rs. 0",
      totalPaidLabel: normalizedAmount,
    },
    `drdiet-invoice-${title.toLowerCase().replace(/\s+/g, "-")}.pdf`
  );
}

export function PaymentsView({
  paymentHistory = [],
  initialMethods = [],
}: PaymentsViewProps) {
  const router = useRouter();
  const [showAddMethod, setShowAddMethod] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] = useState<{
    id: string;
    title: string;
    sub: string;
    amount: string;
    badge: string;
    badgeTone: "paid" | "refunded";
  } | null>(null);
  const [methods, setMethods] = useState<PaymentMethodItem[]>(initialMethods);
  const [newMethodLabel, setNewMethodLabel] = useState("");

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel("customer-payments-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "payment_attempts" },
        () => router.refresh()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "customer_payment_methods" },
        () => {
          void fetch("/api/payment-methods")
            .then((r) => (r.ok ? r.json() : null))
            .then((json: { data?: { methods?: PaymentMethodItem[] } } | null) => {
              if (json?.data?.methods) setMethods(json.data.methods);
            });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [router]);

  async function handleSetDefault(id: string) {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/payment-methods", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setErrorMsg(json.error?.message ?? "Could not update default method.");
        return;
      }
      setMethods((prev) =>
        prev.map((m) => ({
          ...m,
          isDefault: m.id === id,
          sub: m.id === id ? "Default" : "Saved",
        }))
      );
      setOpenMenuId(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveMethod(id: string) {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/payment-methods?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setErrorMsg(json.error?.message ?? "Could not remove payment method.");
        return;
      }
      setMethods((prev) => prev.filter((m) => m.id !== id));
      setOpenMenuId(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const transactions = paymentHistory.map((item) => ({
    id: item.id,
    title: item.title,
    sub: item.subtitle,
    amount: formatRupees(item.amountPaise),
    badge: item.badge,
    badgeTone: item.badgeTone,
  }));

  async function handleAddMethod(e: React.FormEvent) {
    e.preventDefault();
    if (!newMethodLabel.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/payment-methods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: newMethodLabel.trim() }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: PaymentMethodItem;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error?.message ?? "Could not save payment method.");
        return;
      }
      setMethods((prev) => [json.data!, ...prev]);
      setNewMethodLabel("");
      setShowAddMethod(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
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
          {errorMsg ? (
            <p className="rounded-[10px] bg-[#fef2f2] px-3 py-2 text-[12px] text-[#b91c1c]">
              {errorMsg}
            </p>
          ) : null}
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
                            disabled={busy}
                            onClick={() => void handleSetDefault(m.id)}
                            className="block w-full cursor-pointer px-3 py-2 text-left text-[12px] text-[#1a1818] hover:bg-[#f8f4ec] disabled:opacity-50"
                          >
                            Set as Default
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRemoveMethod(m.id)}
                          className="block w-full cursor-pointer px-3 py-2 text-left text-[12px] text-[#b91c1c] hover:bg-[#fef2f2] disabled:opacity-50"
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
            {transactions.length === 0 ? (
              <p className="px-4 py-5 text-center text-[13px] text-[#7b7b7b]">
                No transactions yet. Your subscription payments will appear here.
              </p>
            ) : (
              transactions.map((tx) => (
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
              ))
            )}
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
