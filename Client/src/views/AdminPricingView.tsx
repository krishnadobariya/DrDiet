"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useState } from "react";
import type { CouponRecord, PricingBandRecord } from "@/models/pricing.model";
import { formatPaiseInr } from "@/lib/money";
import { ErrorState } from "@/components/StateBlocks";

export function AdminPricingView({
  initialBands,
  initialCoupons,
}: {
  initialBands: PricingBandRecord[];
  initialCoupons: CouponRecord[];
}) {
  const [bands, setBands] = useState<PricingBandRecord[]>(initialBands);
  const [coupons, setCoupons] = useState<CouponRecord[]>(initialCoupons);
  const [error, setError] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"fixed" | "percentage">("fixed");
  const [discountValue, setDiscountValue] = useState("20000");
  const [reason, setReason] = useState("");

  async function handleAddCoupon(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        discountType,
        discountValue: Number(discountValue),
        reason: reason || "Admin added coupon",
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message ?? "Could not create coupon.");
      return;
    }
    const refreshed = await fetch("/api/admin/pricing").then((r) => r.json());
    if (refreshed.ok) {
      setBands(refreshed.data.bands);
      setCoupons(refreshed.data.coupons);
    }
    setCode("");
    setReason("");
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-[var(--text-primary)]">Pricing Bands &amp; Coupons</h1>
      {error ? <ErrorState message={error} /> : null}

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="text-lg font-semibold">Volume Pricing Bands</h2>
        <div className="mt-4 space-y-2 text-sm">
          {bands.map((b) => (
            <div key={b.id} className="flex justify-between rounded-lg bg-[var(--bg-muted)] px-4 py-2.5">
              <span>
                {b.name} ({b.minMeals}–{b.maxMeals ?? "∞"} meals){" "}
                {b.isProposed ? (
                  <span className="ml-2 rounded bg-amber-900 px-1.5 py-0.5 text-[10px] text-white">
                    PROPOSED
                  </span>
                ) : null}
              </span>
              <span className="font-semibold">{formatPaiseInr(b.ratePerMealPaise)} / meal</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="text-lg font-semibold">Coupons</h2>
        <form onSubmit={handleAddCoupon} className="grid gap-3 sm:grid-cols-4">
          <input
            placeholder="Code (e.g. WELCOME200)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          <LuxurySelect
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as "fixed" | "percentage")}
            className="rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
          >
            <option value="fixed">Fixed (paise)</option>
            <option value="percentage">Percentage (%)</option>
          </LuxurySelect>
          <input
            type="number"
            placeholder="Value (paise or %)"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          <input
            placeholder="Audit reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white sm:col-span-4 sm:w-fit"
          >
            Create coupon
          </button>
        </form>

        <div className="space-y-2 text-sm">
          {coupons.map((c) => (
            <div key={c.id} className="flex justify-between rounded-lg border border-[var(--border-subtle)] px-4 py-2">
              <span className="font-mono font-semibold">{c.code}</span>
              <span>
                {c.discountType === "fixed" ? formatPaiseInr(c.discountValue) : `${c.discountValue}%`} · Used{" "}
                {c.usageCount}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
