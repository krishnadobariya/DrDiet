"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useAdminShell } from "@/components/AdminOutletContext";
import type { PaymentsPageDataDto } from "@/services/payments.service";

type MainTab = "Transactions" | "Wallet ledger" | "Reconciliation";

function formatInr(paise: number): string {
  const rupees = Math.round(Math.abs(paise) / 100);
  const formatted = `₹${rupees.toLocaleString("en-IN")}`;
  return paise < 0 ? `- ${formatted}` : formatted;
}

interface PaymentsViewProps {
  initialData: PaymentsPageDataDto;
}

export function PaymentsView({ initialData }: PaymentsViewProps) {
  const { selectedOutletId } = useAdminShell();
  const [data, setData] = useState<PaymentsPageDataDto>(initialData);
  const [activeTab, setActiveTab] = useState<MainTab>("Transactions");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  // Wallet adjustment state
  const [adjCustomerId, setAdjCustomerId] = useState(initialData.customers[0]?.id ?? "");
  const [adjDirection, setAdjDirection] = useState<"credit" | "debit">("credit");
  const [adjAmount, setAdjAmount] = useState("0");
  const [adjSource, setAdjSource] = useState<"admin_adjustment" | "promotion">("admin_adjustment");
  const [adjReason, setAdjReason] = useState("");
  const [adjError, setAdjError] = useState<string | null>(null);
  const [confirmAdjOpen, setConfirmAdjOpen] = useState(false);

  // Payment reversal state
  const [revPaymentId, setRevPaymentId] = useState("");
  const [revReason, setRevReason] = useState("");
  const [revError, setRevError] = useState<string | null>(null);
  const [confirmRevOpen, setConfirmRevOpen] = useState(false);

  const refreshPayments = useCallback(async (outletOverride?: string) => {
    try {
      const targetOutlet = outletOverride ?? selectedOutletId;
      const params = new URLSearchParams();
      if (targetOutlet && targetOutlet !== "all") params.set("outletId", targetOutlet);
      const qs = params.toString();
      const res = await fetch(`/api/payments${qs ? `?${qs}` : ""}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as PaymentsPageDataDto;
      setData(json);
    } catch {
      // Ignore transient errors
    }
  }, [selectedOutletId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const params = new URLSearchParams();
        if (selectedOutletId && selectedOutletId !== "all") {
          params.set("outletId", selectedOutletId);
        }
        const qs = params.toString();
        const res = await fetch(`/api/payments${qs ? `?${qs}` : ""}`, { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as PaymentsPageDataDto;
        if (!cancelled) setData(json);
      } catch {
        // Ignore transient errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedOutletId]);

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null =
      null;
    try {
      const supabase = createSupabaseBrowserClient();
      const handleRealtime = () => {
        void refreshPayments();
      };
      channel = supabase
        .channel("admin-payments-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "payment_attempts" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "wallet_transactions" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "payment_reversals" }, handleRealtime)
        .subscribe();
    } catch {
      // Ignore realtime init errors
    }
    return () => {
      if (channel) {
        try {
          const supabase = createSupabaseBrowserClient();
          void supabase.removeChannel(channel);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [refreshPayments]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.transactions;
    return data.transactions.filter(
      (t) =>
        t.customer.toLowerCase().includes(q) ||
        t.gatewayRef.toLowerCase().includes(q),
    );
  }, [data.transactions, search]);

  const filteredLedger = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.ledger;
    return data.ledger.filter(
      (l) =>
        l.customer.toLowerCase().includes(q) ||
        l.sourceReason.toLowerCase().includes(q),
    );
  }, [data.ledger, search]);

  const selectedCustomer = useMemo(
    () => data.customers.find((c) => c.id === adjCustomerId) ?? data.customers[0] ?? null,
    [data.customers, adjCustomerId],
  );

  const paidTransactions = useMemo(
    () => data.transactions.filter((t) => Boolean(t.paymentId)),
    [data.transactions],
  );

  const submitWalletAdjustment = async () => {
    if (!selectedCustomer || busy) return;
    const rupees = Number.parseInt(adjAmount.replace(/[^0-9]/g, ""), 10) || 0;
    const amountPaise = rupees * 100;
    if (amountPaise < 100) {
      setAdjError("Enter an amount of at least ₹1.");
      setConfirmAdjOpen(false);
      return;
    }
    if (!adjReason.trim()) {
      setAdjError("A reason is required for the audit log.");
      setConfirmAdjOpen(false);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "wallet_adjustment",
          customerId: selectedCustomer.id,
          direction: adjDirection,
          amountPaise,
          source: adjSource,
          reason: adjReason.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to post wallet adjustment");

      setConfirmAdjOpen(false);
      setAdjAmount("0");
      setAdjReason("");
      setAdjError(null);
      showAdminToast(
        `Wallet ${adjDirection === "credit" ? "credited" : "debited"}`,
        `${formatInr(amountPaise)} for ${selectedCustomer.name}`,
      );
      await refreshPayments();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to post wallet adjustment";
      setAdjError(msg);
      showAdminToast(msg, "error");
      setConfirmAdjOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleReconcile = async (attemptId: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reconcile", attemptId }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to reconcile");
      showAdminToast("Reconciled", "Payment attempt marked as reconciled.");
      await refreshPayments();
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Reconciliation failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const submitReversal = async () => {
    if (!revPaymentId || !revReason.trim() || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_reversal",
          paymentId: revPaymentId,
          reason: revReason.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to request reversal");

      setConfirmRevOpen(false);
      setRevPaymentId("");
      setRevReason("");
      setRevError(null);
      showAdminToast("Reversal requested", "Logged in payment_reversals and audit_logs.");
      await refreshPayments();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to request reversal";
      setRevError(msg);
      showAdminToast(msg, "error");
      setConfirmRevOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full space-y-3.5">
      {/* Top 4 KPI Cards */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-[14px] border border-[#ebe0c9]/70 bg-white px-4 py-3.5">
          <p className="text-[11.5px] text-[#7b7b7b]">Revenue</p>
          <p className="mt-1 text-[24px] leading-[28px] font-semibold text-[#1a1818] tabular-nums">
            {data.kpis.revenueFormatted}
          </p>
          <p className="mt-1 text-[11px] text-[#7b7b7b]">Paid incl. GST · {data.monthRangeLabel}</p>
        </article>

        <article className="rounded-[14px] border border-[#ebe0c9]/70 bg-white px-4 py-3.5">
          <p className="text-[11.5px] text-[#7b7b7b]">Failed payments</p>
          <p
            className={`mt-1 text-[24px] leading-[28px] font-semibold tabular-nums ${
              data.kpis.failedPaymentsCount > 0 ? "text-[#dc2626]" : "text-[#1a1818]"
            }`}
          >
            {data.kpis.failedPaymentsCount}
          </p>
          <p className="mt-1 text-[11px] text-[#7b7b7b]">Last 7 days</p>
        </article>

        <article className="rounded-[14px] border border-[#ebe0c9]/70 bg-white px-4 py-3.5">
          <p className="text-[11.5px] text-[#7b7b7b]">Wallet credits</p>
          <p className="mt-1 text-[24px] leading-[28px] font-semibold text-[#1a1818] tabular-nums">
            {data.kpis.walletCreditsFormatted}
          </p>
          <p className="mt-1 text-[11px] text-[#7b7b7b]">Issued · {data.monthRangeLabel}</p>
        </article>

        <article className="rounded-[14px] border border-[#ebe0c9]/70 bg-white px-4 py-3.5">
          <p className="text-[11.5px] text-[#7b7b7b]">To reconcile</p>
          <p
            className={`mt-1 text-[24px] leading-[28px] font-semibold tabular-nums ${
              data.kpis.toReconcileCount > 0 ? "text-[#b45309]" : "text-[#1a1818]"
            }`}
          >
            {data.kpis.toReconcileCount}
          </p>
          <p className="mt-1 text-[11px] text-[#7b7b7b]">Gateway vs records</p>
        </article>
      </section>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_440px]">
        {/* Left Column */}
        <div className="space-y-3.5">
          {/* Tabs + Table */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="inline-flex rounded-full border border-[#ebe0c9] bg-[#fcfaf6] p-1">
                {(["Transactions", "Wallet ledger", "Reconciliation"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`cursor-pointer rounded-full px-3.5 py-1 text-[11.5px] font-medium transition ${
                      activeTab === tab
                        ? "bg-[#414c3c] text-white"
                        : "text-[#5a6554] hover:text-[#1a1818]"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <input
                type="search"
                aria-label="Search name or reference"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or reference"
                className="h-9 w-[200px] rounded-xl border border-[#e2ddd0] bg-[#fcfaf6] px-3 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="mt-4 overflow-x-auto">
              {activeTab === "Transactions" ? (
                filteredTransactions.length === 0 ? (
                  <AdminEmptyState
                    title="No payment transactions"
                    description="Checkout attempts and verified payments will appear here."
                  />
                ) : (
                  <table className="w-full min-w-[600px] text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                        <th className="pb-2">Date</th>
                        <th className="pb-2">Customer</th>
                        <th className="pb-2">Type</th>
                        <th className="pb-2">Gateway ref</th>
                        <th className="pb-2">Outlet</th>
                        <th className="pb-2">Provider</th>
                        <th className="pb-2 text-right">Amount</th>
                        <th className="pb-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebe0c9]/70">
                      {filteredTransactions.slice(0, 20).map((t) => (
                        <tr key={t.id} className="hover:bg-[#fcfaf6]">
                          <td className="py-2.5 text-[#7b7b7b]">{t.date}</td>
                          <td className="py-2.5 font-medium text-[#1a1818]">{t.customer}</td>
                          <td className="py-2.5 text-[#5a6554]">{t.type}</td>
                          <td className="py-2.5 font-mono text-[11px] text-[#7b7b7b]">
                            {t.gatewayRef}
                          </td>
                          <td className="py-2.5 text-[#5a6554]">{t.outletName}</td>
                          <td className="py-2.5 text-[#5a6554]">{t.method}</td>
                          <td className="py-2.5 text-right font-medium text-[#1a1818] tabular-nums">
                            {formatInr(t.amountPaise)}
                          </td>
                          <td className="py-2.5 text-right">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${
                                t.status === "Paid"
                                  ? "bg-[#dcfce7] text-[#15803d]"
                                  : t.status === "Failed"
                                    ? "bg-[#fee2e2] text-[#dc2626]"
                                    : "bg-[#fef3c7] text-[#b45309]"
                              }`}
                            >
                              {t.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              ) : activeTab === "Wallet ledger" ? (
                filteredLedger.length === 0 ? (
                  <AdminEmptyState
                    title="No wallet entries"
                    description="Wallet credits and redemptions appear here."
                  />
                ) : (
                  <table className="w-full min-w-[520px] text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                        <th className="pb-2">Date</th>
                        <th className="pb-2">Customer</th>
                        <th className="pb-2">Source and reason</th>
                        <th className="pb-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebe0c9]/70">
                      {filteredLedger.slice(0, 25).map((l) => (
                        <tr key={l.id} className="hover:bg-[#fcfaf6]">
                          <td className="py-2.5 text-[#7b7b7b]">{l.date}</td>
                          <td className="py-2.5 font-medium text-[#1a1818]">{l.customer}</td>
                          <td className="py-2.5 text-[#5a6554]">{l.sourceReason}</td>
                          <td
                            className={`py-2.5 text-right font-semibold tabular-nums ${
                              l.deltaPaise >= 0 ? "text-[#15803d]" : "text-[#dc2626]"
                            }`}
                          >
                            {l.deltaPaise >= 0 ? `+ ${formatInr(l.deltaPaise)}` : formatInr(l.deltaPaise)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              ) : data.reconcileQueue.length === 0 ? (
                <AdminEmptyState
                  title="All transactions reconciled"
                  description="No timed-out or pending gateway attempts need reconciliation."
                />
              ) : (
                <table className="w-full min-w-[520px] text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                      <th className="pb-2">Date</th>
                      <th className="pb-2">Customer</th>
                      <th className="pb-2">Gateway ref</th>
                      <th className="pb-2 text-right">Amount</th>
                      <th className="pb-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebe0c9]/70">
                    {data.reconcileQueue.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2.5 text-[#7b7b7b]">{item.date}</td>
                        <td className="py-2.5 font-medium text-[#1a1818]">{item.customer}</td>
                        <td className="py-2.5 font-mono text-[11px] text-[#7b7b7b]">
                          {item.gatewayRef}
                        </td>
                        <td className="py-2.5 text-right font-medium tabular-nums">
                          {formatInr(item.amountPaise)}
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleReconcile(item.id)}
                            className="cursor-pointer rounded-full bg-[#414c3c] px-3 py-1 text-[11px] font-medium text-white hover:bg-[#343d30] disabled:opacity-50"
                          >
                            Mark reconciled
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>

          {/* Recent wallet ledger */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
            <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Recent wallet ledger</h2>
            {data.ledger.length === 0 ? (
              <p className="mt-3 text-[12px] text-[#7b7b7b]">No wallet ledger entries yet.</p>
            ) : (
              <table className="mt-2.5 w-full text-left text-[12px]">
                <thead>
                  <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                    <th className="pb-2">Date</th>
                    <th className="pb-2">Customer</th>
                    <th className="pb-2">Source and reason</th>
                    <th className="pb-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebe0c9]/70">
                  {data.ledger.slice(0, 5).map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 text-[#7b7b7b]">{l.date}</td>
                      <td className="py-2 font-medium text-[#1a1818]">{l.customer}</td>
                      <td className="py-2 text-[#5a6554]">{l.sourceReason}</td>
                      <td
                        className={`py-2 text-right font-semibold tabular-nums ${
                          l.deltaPaise >= 0 ? "text-[#15803d]" : "text-[#dc2626]"
                        }`}
                      >
                        {l.deltaPaise >= 0 ? `+ ${formatInr(l.deltaPaise)}` : formatInr(l.deltaPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="mt-2.5 text-[10.5px] text-[#8d887e]">
              Balances come only from ledger entries. They cannot be typed over.
            </p>
          </section>
        </div>

        {/* Right Column */}
        <aside className="space-y-3.5">
          {/* Wallet adjustment */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
            <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Wallet adjustment</h2>
            <div className="mt-3 space-y-2.5">
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Customer</label>
                <LuxurySelect
                  value={selectedCustomer?.id ?? ""}
                  onChange={(e) => setAdjCustomerId(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1.5 text-[12px]"
                >
                  {data.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </LuxurySelect>
              </div>

              <div className="flex items-center justify-between text-[12px]">
                <span className="text-[#7b7b7b]">Current balance</span>
                <span className="font-semibold text-[#1a1818] tabular-nums">
                  {formatInr(selectedCustomer?.balancePaise ?? 0)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { key: "credit", label: "Add credit" },
                    { key: "debit", label: "Deduct" },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => setAdjDirection(d.key)}
                    className={`cursor-pointer rounded-full py-1.5 text-[11.5px] font-medium transition ${
                      adjDirection === d.key
                        ? "bg-[#414c3c] text-white"
                        : "border border-[#d6cfc0] bg-white text-[#1a1818]"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Amount (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={adjAmount}
                  onChange={(e) => {
                    setAdjAmount(e.target.value);
                    if (adjError) setAdjError(null);
                  }}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Source</label>
                <LuxurySelect
                  value={adjSource}
                  onChange={(e) =>
                    setAdjSource(e.target.value as "admin_adjustment" | "promotion")
                  }
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1.5 text-[12px]"
                >
                  <option value="admin_adjustment">Approved adjustment</option>
                  <option value="promotion">Promotion</option>
                </LuxurySelect>
              </div>

              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Reason (required)</label>
                <textarea
                  rows={2}
                  value={adjReason}
                  onChange={(e) => {
                    setAdjReason(e.target.value);
                    if (adjError) setAdjError(null);
                  }}
                  placeholder="Add a reason for the audit log"
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
                />
                {adjError ? (
                  <p className="mt-1 text-[11px] font-medium text-[#dc2626]">{adjError}</p>
                ) : null}
              </div>

              <button
                type="button"
                disabled={busy || !selectedCustomer}
                onClick={() => {
                  const rupees = Number.parseInt(adjAmount, 10) || 0;
                  if (rupees < 1) {
                    setAdjError("Enter an amount of at least ₹1.");
                    return;
                  }
                  if (!adjReason.trim()) {
                    setAdjError("A reason is required for the audit log.");
                    return;
                  }
                  setConfirmAdjOpen(true);
                }}
                className="w-full cursor-pointer rounded-full bg-[#414c3c] py-2 text-[12px] font-medium text-white transition hover:bg-[#343d30] disabled:opacity-50"
              >
                Post wallet adjustment
              </button>
            </div>
          </section>

          {/* Payment reversal */}
          <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
            <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Payment reversal</h2>
            <p className="mt-0.5 text-[10.5px] text-[#7b7b7b]">
              For duplicate or failed-processing payments only. Cancellations are credited to the
              wallet.
            </p>
            <div className="mt-3 space-y-2.5">
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Gateway reference</label>
                <LuxurySelect
                  value={revPaymentId}
                  onChange={(e) => {
                    setRevPaymentId(e.target.value);
                    if (revError) setRevError(null);
                  }}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1.5 text-[12px]"
                >
                  <option value="">Select a transaction</option>
                  {paidTransactions.map((t) => (
                    <option key={t.id} value={t.paymentId!}>
                      {t.gatewayRef} · {t.customer} ({formatInr(t.amountPaise)})
                    </option>
                  ))}
                </LuxurySelect>
              </div>

              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Reason (required)</label>
                <input
                  type="text"
                  value={revReason}
                  onChange={(e) => {
                    setRevReason(e.target.value);
                    if (revError) setRevError(null);
                  }}
                  placeholder="Add a reason"
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
                />
                {revError ? (
                  <p className="mt-1 text-[11px] font-medium text-[#dc2626]">{revError}</p>
                ) : null}
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (!revPaymentId) {
                    setRevError("Select a paid transaction first.");
                    return;
                  }
                  if (!revReason.trim()) {
                    setRevError("A reason is required for payment reversal.");
                    return;
                  }
                  setConfirmRevOpen(true);
                }}
                className="w-full cursor-pointer rounded-full border border-[#dc2626] bg-white py-2 text-[12px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2] disabled:opacity-50"
              >
                Request reversal
              </button>
            </div>
          </section>
        </aside>
      </div>

      {/* Confirm Wallet Adjustment */}
      <ConfirmModal
        open={confirmAdjOpen && Boolean(selectedCustomer)}
        title={`Confirm wallet ${adjDirection}?`}
        description={`Post ${adjDirection} of ₹${adjAmount} to ${selectedCustomer?.name ?? "customer"}'s append-only wallet ledger.`}
        cancelLabel="Cancel"
        confirmLabel={busy ? "Posting..." : "Post entry"}
        variant="primary"
        onCancel={() => {
          if (!busy) setConfirmAdjOpen(false);
        }}
        onConfirm={() => void submitWalletAdjustment()}
      />

      {/* Confirm Reversal */}
      <ConfirmModal
        open={confirmRevOpen}
        title="Request payment reversal?"
        description="Creates a pending payment_reversals record and logs the request in the audit log."
        cancelLabel="Cancel"
        confirmLabel={busy ? "Submitting..." : "Request reversal"}
        variant="danger"
        onCancel={() => {
          if (!busy) setConfirmRevOpen(false);
        }}
        onConfirm={() => void submitReversal()}
      />
    </div>
  );
}
