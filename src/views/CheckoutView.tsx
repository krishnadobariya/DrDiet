"use client";

import React, { useState } from "react";
import Link from "next/link";
import { formatPaiseInr } from "@/lib/money";
import { BlockedState, EmptyState, ErrorState } from "@/components/StateBlocks";

interface CheckoutViewProps {
  addresses: Array<{ id: string; label: string; line1: string; pinCode: string }>;
  walletBalancePaise: number;
  defaultStartDate: string;
}

export function CheckoutView({ addresses, walletBalancePaise, defaultStartDate }: CheckoutViewProps) {
  const [addressId, setAddressId] = useState(addresses[0]?.id ?? "");
  const [isTrial, setIsTrial] = useState(false);
  const [deliveryDaysCount, setDeliveryDaysCount] = useState(15);
  const [mealsPerDay, setMealsPerDay] = useState(2);
  const [couponCode, setCouponCode] = useState("");
  const [walletRedeemInr, setWalletRedeemInr] = useState("0");

  const [pendingAttempt, setPendingAttempt] = useState<{
    paymentAttemptId: string;
    finalPayablePaise: number;
    totalMeals: number;
    bandName: string;
  } | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [activatedSubId, setActivatedSubId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleStartCheckout(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResultMsg(null);

    try {
      const idempotencyKey = `chk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          addressId,
          isTrial,
          startDate: defaultStartDate,
          deliveryDaysCount,
          mealsPerDay,
          weekdays: [1, 2, 3, 4, 5],
          deliveryPreference: "separate",
          couponCode: couponCode.trim() || undefined,
          walletRedeemPaise: Math.max(0, Math.round(Number(walletRedeemInr || 0) * 100)),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Could not start checkout.");
        return;
      }
      setPendingAttempt(json.data);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSimulate(outcome: "succeeded" | "failed" | "pending" | "timed_out" | "duplicate") {
    if (!pendingAttempt) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/checkout/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentAttemptId: pendingAttempt.paymentAttemptId,
          outcome,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Payment test failed.");
        return;
      }

      if (json.data.activated) {
        setActivatedSubId(json.data.subscriptionId);
        setResultMsg(
          json.data.deduplicated
            ? "Duplicate payment event ignored — your subscription was already activated once."
            : "Payment verified! Your subscription is now active."
        );
      } else {
        setActivatedSubId(null);
        setResultMsg(
          `Payment status is "${outcome}". Your subscription is NOT active yet.`
        );
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (addresses.length === 0) {
    return (
      <EmptyState
        title="Add a delivery address first"
        description="We need your delivery address and PIN code before checkout."
        action={
          <Link
            href="/profile"
            className="inline-block rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white"
          >
            Go to Profile →
          </Link>
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Checkout</h1>
        <span className="rounded bg-amber-900 px-2 py-0.5 text-xs font-bold text-white uppercase">
          DEMO Payment
        </span>
      </div>

      {error ? <ErrorState message={error} /> : null}

      <form
        onSubmit={handleStartCheckout}
        className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
      >
        <div>
          <label className="block text-sm font-medium">Delivery address</label>
          <select
            value={addressId}
            onChange={(e) => setAddressId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
          >
            {addresses.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label} — {a.line1} (PIN: {a.pinCode})
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={isTrial}
            onChange={(e) => setIsTrial(e.target.checked)}
          />
          One-time ₹99.00 trial meal (1 meal)
        </label>

        {!isTrial ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium">Delivery days</label>
              <input
                type="number"
                min={1}
                max={180}
                value={deliveryDaysCount}
                onChange={(e) => setDeliveryDaysCount(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Meals per day</label>
              <input
                type="number"
                min={1}
                max={4}
                value={mealsPerDay}
                onChange={(e) => setMealsPerDay(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Coupon code</label>
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Optional"
                className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
              />
            </div>
          </div>
        ) : null}

        <div className="rounded-lg bg-[var(--bg-muted)] p-3 text-xs">
          Available wallet balance: <strong>{formatPaiseInr(walletBalancePaise)}</strong>
          <div className="mt-2 flex items-center gap-2">
            <label htmlFor="walletRedeem">Use wallet (₹):</label>
            <input
              id="walletRedeem"
              type="number"
              min={0}
              value={walletRedeemInr}
              onChange={(e) => setWalletRedeemInr(e.target.value)}
              className="w-24 rounded border border-[var(--border-subtle)] bg-white px-2 py-1 text-xs"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {loading ? "Checking..." : "Proceed to Payment"}
        </button>
      </form>

      {pendingAttempt ? (
        <section className="space-y-4 rounded-2xl border border-amber-300 bg-[var(--status-warn-bg)] p-6">
          <h2 className="text-base font-bold text-[var(--status-warn-text)]">
            DEMO Payment Simulator
          </h2>
          <p className="text-sm text-[var(--status-warn-text)]">
            Plan: <strong>{pendingAttempt.bandName}</strong> ({pendingAttempt.totalMeals} meals) ·
            Total to pay: <strong>{formatPaiseInr(pendingAttempt.finalPayablePaise)}</strong>
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleSimulate("succeeded")}
              className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white"
            >
              Simulate Success
            </button>
            <button
              type="button"
              onClick={() => handleSimulate("pending")}
              className="rounded-lg bg-amber-700 px-3 py-2 text-xs font-semibold text-white"
            >
              Simulate Pending
            </button>
            <button
              type="button"
              onClick={() => handleSimulate("failed")}
              className="rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white"
            >
              Simulate Failure
            </button>
            <button
              type="button"
              onClick={() => handleSimulate("timed_out")}
              className="rounded-lg bg-slate-700 px-3 py-2 text-xs font-semibold text-white"
            >
              Simulate Timeout
            </button>
            <button
              type="button"
              onClick={() => handleSimulate("duplicate")}
              className="rounded-lg border border-slate-400 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
            >
              Test Duplicate Webhook
            </button>
          </div>
        </section>
      ) : null}

      {resultMsg ? (
        activatedSubId ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
            <p className="font-semibold">{resultMsg}</p>
            <p className="mt-1 font-mono text-xs">Subscription ID: {activatedSubId}</p>
          </div>
        ) : (
          <BlockedState
            reason={resultMsg}
            nextStep="Retry payment or choose another payment outcome above."
          />
        )
      ) : null}
    </div>
  );
}
