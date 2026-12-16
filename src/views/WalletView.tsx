"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { CancellationRequestItem, WalletSummary } from "@/models/wallet.model";
import { formatPaiseInr } from "@/lib/money";
import { EmptyState, ErrorState } from "@/components/StateBlocks";

interface WalletViewProps {
  initialWallet: WalletSummary;
  initialCancellations: CancellationRequestItem[];
  activeSubscriptionId: string | null;
}

export function WalletView({
  initialWallet,
  initialCancellations,
  activeSubscriptionId,
}: WalletViewProps) {
  const [wallet, setWallet] = useState<WalletSummary>(initialWallet);
  const [cancellations, setCancellations] = useState<CancellationRequestItem[]>(initialCancellations);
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
    <div className="space-y-8">
      {/* Wallet Hero Card */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--border-subtle)] bg-gradient-to-r from-[#0f5132] to-[#146c43] p-6 text-white shadow-xs sm:p-8">
        <div>
          <p className="text-xs font-semibold tracking-wider text-emerald-100 uppercase">
            Dr Diet Wallet Balance
          </p>
          <p className="mt-2 text-3xl font-bold sm:text-4xl">
            {formatPaiseInr(wallet.balancePaise)}
          </p>
          <p className="mt-1 text-xs text-emerald-100">
            Usable on your next meal plan at checkout (no cash withdrawal or transfer).
          </p>
        </div>

        <Link
          href="/checkout"
          className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-[#0f5132] shadow-xs transition hover:bg-emerald-50"
        >
          Use Wallet at Checkout →
        </Link>
      </section>

      {error ? <ErrorState message={error} /> : null}
      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          {notice}
        </div>
      ) : null}

      {/* Wallet Ledger */}
      <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xs">
        <h2 className="text-lg font-bold text-[var(--text-primary)]">Wallet History (Ledger)</h2>
        {wallet.transactions.length === 0 ? (
          <EmptyState
            title="No wallet transactions yet"
            description="Approved cancellation credits, promotions, and checkout wallet payments will appear here."
          />
        ) : (
          <div className="space-y-2">
            {wallet.transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">{tx.reason}</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Source: {tx.source} · {new Date(tx.createdAt).toLocaleString("en-IN")}
                  </p>
                </div>
                <span
                  className={`font-mono text-sm font-bold ${
                    tx.direction === "credit" ? "text-emerald-700" : "text-red-700"
                  }`}
                >
                  {tx.direction === "credit" ? "+" : "-"}
                  {formatPaiseInr(tx.amountPaise)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Cancellation Request */}
      <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xs">
        <h2 className="text-lg font-bold text-[var(--text-primary)]">
          Cancel Subscription &amp; Wallet Credit
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Unused meals (excluding locked/prepared meals) are converted to wallet credit minus a
          ₹200.00 fee after Admin approval.
        </p>

        {activeSubscriptionId ? (
          <form onSubmit={handleRequestCancel} className="space-y-3">
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              placeholder="Reason for cancellation (e.g. travelling next month)"
              className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Request Cancellation"}
            </button>
          </form>
        ) : (
          <p className="text-sm text-[var(--text-secondary)]">
            You do not have an active or paused subscription to cancel.
          </p>
        )}

        {cancellations.length > 0 ? (
          <div className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-4">
            <h3 className="text-sm font-semibold">Your Cancellation Requests</h3>
            {cancellations.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-4 text-xs space-y-1"
              >
                <div className="flex justify-between font-semibold text-[var(--text-primary)]">
                  <span>Status: {c.status}</span>
                  <span>Credit: {formatPaiseInr(c.creditIssuedPaise)}</span>
                </div>
                <p className="text-[var(--text-secondary)]">
                  Used: {c.consumedMeals} · Locked: {c.lockedOrPreparedMeals} · Eligible unused:{" "}
                  {c.eligibleUnusedMeals} · Fee:{" "}
                  {c.feeWaived ? "Waived" : formatPaiseInr(c.cancellationFeePaise)}
                </p>
                {c.adminReason ? (
                  <p className="text-[var(--text-primary)]">Admin note: {c.adminReason}</p>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
