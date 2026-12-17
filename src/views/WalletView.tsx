"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { CancellationRequestItem, WalletSummary } from "@/models/wallet.model";
import { formatPaiseInr } from "@/lib/money";
import { ErrorState } from "@/components/StateBlocks";

interface WalletViewProps {
  initialWallet: WalletSummary;
  initialCancellations: CancellationRequestItem[];
  activeSubscriptionId: string | null;
}

const DEMO_WALLET_HISTORY = [
  {
    id: "demo-w-1",
    direction: "credit" as const,
    icon: "refund" as const,
    title: "Refund · missed delivery",
    date: "6 Jan 2027",
    amount: "₹100",
  },
  {
    id: "demo-w-2",
    direction: "credit" as const,
    icon: "gift" as const,
    title: "Referral reward · Priya joined",
    date: "2 Jan 2027",
    amount: "₹500",
  },
  {
    id: "demo-w-3",
    direction: "debit" as const,
    icon: "bag" as const,
    title: "Used on Monthly Plan",
    date: "12 Dec 2026",
    amount: "₹400",
  },
];

function formatWalletRupees(paise: number): string {
  const rupees = paise / 100;
  if (Number.isInteger(rupees)) {
    return `₹${rupees.toLocaleString("en-IN")}`;
  }
  return formatPaiseInr(paise);
}

export function WalletView({
  initialWallet,
  initialCancellations,
  activeSubscriptionId,
}: WalletViewProps) {
  const [wallet, setWallet] = useState<WalletSummary>(initialWallet);
  const [cancellations, setCancellations] = useState<CancellationRequestItem[]>(initialCancellations);
  const [useAtRenewal, setUseAtRenewal] = useState(true);
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/wallet").then((r) => r.json());
    if (res.ok) {
      setWallet(res.data.wallet);
      setCancellations(res.data.cancellations);
    }
  }

  async function handleRequestCancel(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSubscriptionId) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/cancellations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId: activeSubscriptionId, reason }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Could not submit cancellation request.");
        return;
      }
      setReason("");
      setShowCancelForm(false);
      setNotice(
        `Cancellation request submitted for Admin approval. Estimated credit: ${formatPaiseInr(json.data.estimatedCreditPaise)} (after ₹200.00 fee).`
      );
      await refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[660px] space-y-5">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 -mx-4 -mt-8 flex items-center justify-between border-b border-[#ebe0c9] bg-white px-4 py-3.5 sm:static sm:mx-0 sm:mt-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-3.5">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 text-[15px] font-medium text-[#1a1818] hover:opacity-80"
          >
            <span aria-hidden="true">←</span>
            <span>Wallet &amp; Refunds</span>
          </Link>
        </div>

        {/* Dark Olive Wallet Balance Card */}
        <section className="rounded-[16px] bg-[#414c3c] p-5 text-white">
          <p className="text-[12px] font-medium text-[#e2e573]">Wallet balance</p>
          <p className="mt-1 text-[32px] leading-[38px] font-semibold">
            {wallet.transactions.length === 0 && wallet.balancePaise === 0
              ? "₹200"
              : formatWalletRupees(wallet.balancePaise)}
          </p>
          <p className="mt-1 text-[12px] text-[#f8f4ec]/90">
            Refunds and referral rewards land here.
          </p>
        </section>

        {/* Use wallet at renewal toggle */}
        <section className="flex items-center justify-between rounded-[14px] border border-[#ebe0c9] bg-white px-4 py-3.5">
          <div>
            <p className="text-[14px] font-medium text-[#1a1818]">Use wallet at renewal</p>
            <p className="text-[12px] text-[#7b7b7b]">
              Balance is applied automatically to your next payment.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={useAtRenewal}
            onClick={() => setUseAtRenewal((v) => !v)}
            className={`relative h-6 w-11 cursor-pointer rounded-full transition ${
              useAtRenewal ? "bg-[#414c3c]" : "bg-[#d8d3c8]"
            }`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${
                useAtRenewal ? "left-5.5" : "left-0.5"
              }`}
            />
          </button>
        </section>

        {error ? <ErrorState message={error} /> : null}
        {notice ? (
          <div className="rounded-[12px] border border-[#c7d1c1] bg-[#f2f5f1] px-4 py-3 text-[13px] text-[#414c3c]">
            {notice}
          </div>
        ) : null}

        {/* History */}
        <section className="space-y-2.5">
          <h2 className="text-[13px] font-medium text-[#1a1818]">History</h2>
          <div className="divide-y divide-[#ebe0c9] overflow-hidden rounded-[14px] border border-[#ebe0c9] bg-white">
            {wallet.transactions.length > 0
              ? wallet.transactions.map((entry) => {
                  const isCredit = entry.direction === "credit";
                  return (
                    <div key={entry.id} className="flex items-center justify-between px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                            isCredit
                              ? "bg-[#e9f7ef] text-[#15803d]"
                              : "bg-[#f2f5f1] text-[#414c3c]"
                          }`}
                        >
                          {isCredit ? (
                            <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                              <path d="M4 8a4 4 0 1 1 1.2 2.8" strokeLinecap="round" />
                              <path d="M4 5.5V8h2.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          ) : (
                            <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                              <rect x="3" y="4.5" width="10" height="8" rx="1.5" />
                              <path d="M6 4.5V3.5a2 2 0 0 1 4 0v1" />
                            </svg>
                          )}
                        </span>
                        <div>
                          <p className="text-[13px] font-medium text-[#1a1818]">
                            {entry.reason || entry.source.replace(/_/g, " ")}
                          </p>
                          <p className="text-[11px] text-[#7b7b7b]">
                            {new Date(entry.createdAt).toLocaleDateString("en-GB", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[13px] font-medium ${
                          isCredit ? "text-[#15803d]" : "text-[#1a1818]"
                        }`}
                      >
                        {isCredit ? "+" : "−"} {formatWalletRupees(Math.abs(entry.amountPaise))}
                      </span>
                    </div>
                  );
                })
              : DEMO_WALLET_HISTORY.map((item) => {
                  const isCredit = item.direction === "credit";
                  return (
                    <div key={item.id} className="flex items-center justify-between px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                            isCredit
                              ? "bg-[#e9f7ef] text-[#15803d]"
                              : "bg-[#f2f5f1] text-[#414c3c]"
                          }`}
                        >
                          {item.icon === "refund" ? (
                            <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                              <path d="M4 8a4 4 0 1 1 1.2 2.8" strokeLinecap="round" />
                              <path d="M4 5.5V8h2.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          ) : item.icon === "gift" ? (
                            <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                              <rect x="2.5" y="6" width="11" height="7.5" rx="1.2" />
                              <path d="M8 6v7.5M2.5 8.5h11M8 6C6.5 6 5 4.8 5 3.8S6.5 2.5 8 6Zm0 0c1.5 0 3-1.2 3-2.2S9.5 2.5 8 6Z" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          ) : (
                            <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                              <rect x="3" y="5" width="10" height="8" rx="1.5" />
                              <path d="M6 5V4a2 2 0 0 1 4 0v1" />
                            </svg>
                          )}
                        </span>
                        <div>
                          <p className="text-[13px] font-medium text-[#1a1818]">{item.title}</p>
                          <p className="text-[11px] text-[#7b7b7b]">{item.date}</p>
                        </div>
                      </div>
                      <span
                        className={`text-[13px] font-medium ${
                          isCredit ? "text-[#15803d]" : "text-[#1a1818]"
                        }`}
                      >
                        {isCredit ? `+ ${item.amount}` : `− ${item.amount}`}
                      </span>
                    </div>
                  );
                })}
          </div>
        </section>

        {/* Info Banner */}
        <div className="flex items-start gap-2.5 rounded-[12px] bg-[#f2f5f1] px-4 py-3 text-[12px] text-[#414c3c]">
          <svg className="mt-0.5 h-4 w-4 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
            <circle cx="8" cy="8" r="6" />
            <path d="M8 7v4M8 5h.01" strokeLinecap="round" />
          </svg>
          <span>
            Cancellations are credited to your wallet after approval. Failed payments return to your card or UPI in 5–7 working days.
          </span>
        </div>

        {/* Subscription Cancellation Section (Admin Approval Required) */}
        {activeSubscriptionId ? (
          <section className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[14px] font-medium text-[#1a1818]">Cancel Subscription</p>
                <p className="text-[12px] text-[#7b7b7b]">
                  Unused eligible meals are credited to your wallet after ₹200 cancellation fee &amp; Admin approval.
                </p>
              </div>
              {!showCancelForm ? (
                <button
                  type="button"
                  onClick={() => setShowCancelForm(true)}
                  className="shrink-0 cursor-pointer rounded-full border border-[#fecaca] px-3.5 py-1.5 text-[12px] font-medium text-[#b91c1c] hover:bg-[#fef2f2]"
                >
                  Request Cancel
                </button>
              ) : null}
            </div>

            {showCancelForm ? (
              <form onSubmit={handleRequestCancel} className="space-y-3 border-t border-[#ebe0c9] pt-3">
                <input
                  type="text"
                  required
                  minLength={5}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason for cancellation (e.g. travelling out of city)"
                  className="w-full rounded-[10px] border border-[#ebe0c9] px-3 py-2 text-[13px] text-[#1a1818]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCancelForm(false)}
                    className="cursor-pointer rounded-full border border-[#ebe0c9] px-4 py-1.5 text-[12px] text-[#7b7b7b]"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="cursor-pointer rounded-full bg-[#b91c1c] px-4 py-1.5 text-[12px] font-medium text-white disabled:opacity-50"
                  >
                    {submitting ? "Submitting..." : "Submit Request"}
                  </button>
                </div>
              </form>
            ) : null}
          </section>
        ) : null}

        {cancellations.length > 0 ? (
          <section className="space-y-2 rounded-[14px] border border-[#ebe0c9] bg-white p-4">
            <h3 className="text-[13px] font-medium text-[#1a1818]">Cancellation Requests</h3>
            <div className="space-y-2">
              {cancellations.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-[10px] bg-[#f8f4ec] px-3 py-2 text-[12px]"
                >
                  <div>
                    <p className="font-medium capitalize text-[#1a1818]">Status: {c.status}</p>
                    <p className="text-[#7b7b7b]">{c.customerReason}</p>
                  </div>
                  <span className="font-medium text-[#414c3c]">
                    {formatPaiseInr(c.creditIssuedPaise)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
