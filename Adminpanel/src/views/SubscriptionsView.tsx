"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import { AdminErrorState } from "@/components/AdminErrorState";
import { useAdminShell } from "@/components/AdminOutletContext";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  SubscriptionRecordDto,
  SubscriptionUiStatus,
} from "@/services/subscriptions.service";

const PAGE_SIZE = 10;

function formatInr(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${new Intl.NumberFormat("en-IN").format(rupees)}`;
}

function statusPillClass(status: SubscriptionUiStatus): string {
  switch (status) {
    case "Cancel requested":
      return "bg-[#fef3c7] text-[#b45309]";
    case "Active":
      return "bg-[#dcfce7] text-[#166534]";
    case "Paused":
      return "bg-[#fef3c7] text-[#92400e]";
    case "Expired":
    case "Cancelled":
      return "bg-[#edeae1] text-[#6d685f]";
    case "Payment failed":
      return "bg-[#fee2e2] text-[#b91c1c]";
  }
}

interface SubscriptionsViewProps {
  initialSubscriptions: SubscriptionRecordDto[];
}

export function SubscriptionsView({ initialSubscriptions }: SubscriptionsViewProps) {
  const { selectedOutletId, refreshShellMeta } = useAdminShell();
  const [subscriptions, setSubscriptions] =
    useState<SubscriptionRecordDto[]>(initialSubscriptions);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialSubscriptions[0]?.id ?? null,
  );
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [planFilter, setPlanFilter] = useState<string>("All");
  const [renewalFilter, setRenewalFilter] = useState<string>("All");
  const [dateFilter, setDateFilter] = useState<string>("Any");
  const [page, setPage] = useState(1);

  const [pendingAction, setPendingAction] = useState<
    "pause" | "resume" | "adjust" | "cancel" | null
  >(null);
  const [actionReason, setActionReason] = useState("");
  const [startDateInput, setStartDateInput] = useState("");
  const [endDateInput, setEndDateInput] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const isFirstRender = useRef(true);

  const fetchSubscriptions = useCallback(async (outletId: string, showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const query =
        outletId && outletId !== "all" ? `?outletId=${encodeURIComponent(outletId)}` : "";
      const res = await fetch(`/api/subscriptions${query}`, { cache: "no-store" });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error ?? "Failed to load subscriptions");
      }
      const json = (await res.json()) as { subscriptions: SubscriptionRecordDto[] };
      setSubscriptions(json.subscriptions);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load subscriptions");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      if (selectedOutletId === "all") return;
    }
    void fetchSubscriptions(selectedOutletId, true);
    setPage(1);
  }, [selectedOutletId, fetchSubscriptions]);

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null =
      null;
    try {
      const supabase = createSupabaseBrowserClient();
      const handleRealtime = () => {
        void fetchSubscriptions(selectedOutletId, false);
        void refreshShellMeta();
      };
      channel = supabase
        .channel("admin-subscriptions-live")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "subscriptions" },
          handleRealtime,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "cancellation_requests" },
          handleRealtime,
        )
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
  }, [selectedOutletId, fetchSubscriptions, refreshShellMeta]);

  const planOptions = useMemo(() => {
    const unique = Array.from(new Set(subscriptions.map((s) => s.plan))).sort();
    return ["All", ...unique];
  }, [subscriptions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscriptions.filter((sub) => {
      if (q) {
        const matchesName = sub.customerName.toLowerCase().includes(q);
        const matchesPhone = sub.phone.toLowerCase().includes(q);
        if (!matchesName && !matchesPhone) return false;
      }
      if (statusFilter !== "All" && sub.status !== statusFilter) return false;
      if (planFilter !== "All" && sub.plan !== planFilter) return false;
      if (renewalFilter === "On" && !sub.autoRenew) return false;
      if (renewalFilter === "Off" && sub.autoRenew) return false;
      if (dateFilter !== "Any" && sub.dateBucket !== dateFilter) return false;
      return true;
    });
  }, [subscriptions, search, statusFilter, planFilter, renewalFilter, dateFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const selected = useMemo(() => {
    if (filtered.length === 0) return null;
    return filtered.find((s) => s.id === selectedId) ?? paginatedRows[0] ?? filtered[0] ?? null;
  }, [filtered, paginatedRows, selectedId]);

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setPlanFilter("All");
    setRenewalFilter("All");
    setDateFilter("Any");
    setPage(1);
  };

  const openActionPrompt = (type: "pause" | "resume" | "adjust" | "cancel") => {
    if (!selected) return;
    setPendingAction(type);
    setActionReason("");
    setActionError(null);
    if (type === "adjust") {
      setStartDateInput(selected.startDate);
      setEndDateInput(selected.endDate);
    }
  };

  const confirmAction = async () => {
    if (!selected || !pendingAction || submitting) return;
    const trimmed = actionReason.trim();
    if (!trimmed) {
      setActionError("A reason is required and recorded in the audit log.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/subscriptions/${selected.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: pendingAction,
          reason: trimmed,
          startDate: pendingAction === "adjust" ? startDateInput : undefined,
          endDate: pendingAction === "adjust" ? endDateInput : undefined,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error ?? "Failed to update subscription");
      }

      if (pendingAction === "pause") {
        showAdminToast("Subscription paused", "The change is recorded in the audit trail.");
      } else if (pendingAction === "resume") {
        showAdminToast("Subscription resumed", "Future deliveries are active again.");
      } else if (pendingAction === "adjust") {
        showAdminToast("Subscription dates updated", "Recorded in the audit trail.");
      } else if (pendingAction === "cancel") {
        showAdminToast("Cancellation request created", "It is now waiting for approval.");
      }

      setPendingAction(null);
      setActionReason("");
      setActionError(null);
      await Promise.all([fetchSubscriptions(selectedOutletId, false), refreshShellMeta()]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update subscription";
      setActionError(msg);
      showAdminToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const remainingMeals = selected ? Math.max(0, selected.mealsTotal - selected.mealsUsed) : 0;
  const pctUsed =
    selected && selected.mealsTotal > 0
      ? Math.min(100, Math.round((selected.mealsUsed / selected.mealsTotal) * 100))
      : 0;

  const canPause = selected?.status === "Active";
  const canResume = selected?.status === "Paused";
  const canCancel = selected?.status === "Active" || selected?.status === "Paused";

  if (loadError && subscriptions.length === 0) {
    return (
      <AdminErrorState
        title="Unable to load subscriptions"
        description={loadError}
        onRetry={() => void fetchSubscriptions(selectedOutletId, true)}
      />
    );
  }

  return (
    <div className="flex w-full flex-col gap-3.5 lg:flex-row lg:items-start">
      {/* Left Column: Filters + Table */}
      <section className="min-w-0 flex-1 rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
        {loadError ? (
          <div className="mb-3 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] text-[#b91c1c]">
            {loadError}
          </div>
        ) : null}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Search name or phone"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name or phone"
            className="h-9 min-w-[175px] flex-1 rounded-xl border border-[#e2ddd0] bg-[#fcfaf6] px-3 text-[12.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:bg-white focus:outline-none sm:max-w-[205px]"
          />

          <div className="relative">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white pr-7 pl-3.5 text-[12px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="All">Status: All</option>
              <option value="Cancel requested">Status: Cancel requested</option>
              <option value="Active">Status: Active</option>
              <option value="Paused">Status: Paused</option>
              <option value="Expired">Status: Expired</option>
              <option value="Cancelled">Status: Cancelled</option>
              <option value="Payment failed">Status: Payment failed</option>
            </select>
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[9px] text-[#5a6554]">
              ▾
            </span>
          </div>

          <div className="relative">
            <select
              aria-label="Filter by plan"
              value={planFilter}
              onChange={(e) => {
                setPlanFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white pr-7 pl-3.5 text-[12px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              {planOptions.map((opt) => (
                <option key={opt} value={opt}>
                  Plan: {opt}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[9px] text-[#5a6554]">
              ▾
            </span>
          </div>

          <div className="relative">
            <select
              aria-label="Filter by renewal"
              value={renewalFilter}
              onChange={(e) => {
                setRenewalFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white pr-7 pl-3.5 text-[12px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="All">Renewal: All</option>
              <option value="On">Renewal: On</option>
              <option value="Off">Renewal: Off</option>
            </select>
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[9px] text-[#5a6554]">
              ▾
            </span>
          </div>

          <div className="relative">
            <select
              aria-label="Filter by dates"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white pr-7 pl-3.5 text-[12px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="Any">Dates: Any</option>
              <option value="active">Dates: Active</option>
              <option value="ending_soon">Dates: Ending soon</option>
              <option value="past">Dates: Past</option>
            </select>
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[9px] text-[#5a6554]">
              ▾
            </span>
          </div>
        </div>

        {/* Subscriptions Table */}
        <div
          className={`mt-4 overflow-x-auto transition-opacity ${loading ? "opacity-60" : "opacity-100"}`}
        >
          <table className="w-full min-w-[560px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#ebe0c9] text-[11px] font-medium text-[#8d887e]">
                <th className="pb-2.5 font-medium">Customer</th>
                <th className="pb-2.5 font-medium">Plan</th>
                <th className="pb-2.5 font-medium">Meals used</th>
                <th className="pb-2.5 font-medium">Ends</th>
                <th className="pb-2.5 font-medium">Status</th>
                <th className="pb-2.5 font-medium">Outlet</th>
                <th className="pb-2.5 font-medium">Auto-renew</th>
                <th className="pb-2.5 text-right font-medium">Paid (incl. GST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ebe0c9]/70 text-[12.5px]">
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6">
                    <AdminEmptyState
                      title="No subscriptions match"
                      description="Try clearing a filter or searching by a different customer name or phone."
                      actionLabel="Clear filters"
                      onAction={clearFilters}
                    />
                  </td>
                </tr>
              ) : (
                paginatedRows.map((sub) => {
                  const isSelected = selected?.id === sub.id;
                  const pct =
                    sub.mealsTotal > 0
                      ? Math.min(100, Math.round((sub.mealsUsed / sub.mealsTotal) * 100))
                      : 0;
                  return (
                    <tr
                      key={sub.id}
                      onClick={() => {
                        setSelectedId(sub.id);
                        setPendingAction(null);
                      }}
                      className={`cursor-pointer transition ${
                        isSelected ? "bg-[#f8f4ec]" : "hover:bg-[#fcfaf6]"
                      }`}
                    >
                      <td className="py-3 pr-2 font-medium text-[#1a1818]">{sub.customerName}</td>
                      <td className="py-3 pr-2 text-[#1a1818]">{sub.plan}</td>
                      <td className="py-3 pr-3">
                        <div className="w-[74px]">
                          <p className="text-[11.5px] font-medium text-[#1a1818] tabular-nums">
                            {sub.mealsUsed} of {sub.mealsTotal}
                          </p>
                          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#ebe5d6]">
                            <div
                              className="h-full rounded-full bg-[#414c3c]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-2 text-[#1a1818]">{sub.endsLabel}</td>
                      <td className="py-3 pr-2">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusPillClass(
                            sub.status,
                          )}`}
                        >
                          {sub.status}
                        </span>
                      </td>
                      <td className="py-3 pr-2 text-[#5a6554]">{sub.outletName}</td>
                      <td className="py-3 pr-2 text-[#1a1818]">{sub.autoRenew ? "On" : "Off"}</td>
                      <td className="py-3 text-right font-medium text-[#1a1818] tabular-nums">
                        {formatInr(sub.paidPaise)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="mt-4 flex items-center justify-between border-t border-[#ebe0c9]/70 pt-3 text-[11.5px] text-[#7b7b7b]">
          <span>
            Showing {paginatedRows.length} of {filtered.length} subscriptions
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Previous
            </button>
            <span className="text-[11px] text-[#7b7b7b]">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* Right Column: Subscription Detail Drawer */}
      <aside
        aria-label="Subscription details"
        className="flex w-full shrink-0 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4 lg:w-[380px] xl:w-[420px]"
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
                <p className="mt-0.5 text-[12px] text-[#7b7b7b]">
                  {selected.phone} · {selected.displayCode}
                </p>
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
                    <dt className="text-[#8d887e]">Outlet</dt>
                    <dd className="font-medium text-[#1a1818]">{selected.outletName}</dd>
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
                  {selected.auditTrail.slice(0, 4).map((entry, idx) => (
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
                    disabled={!canPause || submitting}
                    onClick={() => openActionPrompt("pause")}
                    className={`rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition ${
                      canPause
                        ? "cursor-pointer border-[#c8bfae] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                        : "cursor-not-allowed border-transparent bg-[#f3efe6] text-[#a5a095]"
                    }`}
                  >
                    Pause
                  </button>
                  <button
                    type="button"
                    disabled={!canResume || submitting}
                    onClick={() => openActionPrompt("resume")}
                    className={`rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition ${
                      canResume
                        ? "cursor-pointer border-[#c8bfae] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                        : "cursor-not-allowed border-transparent bg-[#f3efe6] text-[#a5a095]"
                    }`}
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => openActionPrompt("adjust")}
                    className="cursor-pointer rounded-full border border-[#c8bfae] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:opacity-50"
                  >
                    Adjust dates
                  </button>
                  <button
                    type="button"
                    disabled={!canCancel || submitting}
                    onClick={() => openActionPrompt("cancel")}
                    className={`rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition ${
                      canCancel
                        ? "cursor-pointer border-[#dc2626] bg-white text-[#dc2626] hover:bg-[#fef2f2]"
                        : "cursor-not-allowed border-[#e5d5d5] bg-[#fcfaf8] text-[#cfa8a8]"
                    }`}
                  >
                    Cancel plan
                  </button>
                </div>

                {pendingAction && pendingAction !== "pause" && pendingAction !== "cancel" ? (
                  <div className="mt-2 space-y-2 rounded-xl border border-[#d6cfc0] bg-[#fcfaf6] p-2.5">
                    {pendingAction === "adjust" ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <div>
                          <label className="block text-[10px] text-[#7b7b7b]">Start date</label>
                          <input
                            type="date"
                            aria-label="Start date"
                            value={startDateInput}
                            onChange={(e) => setStartDateInput(e.target.value)}
                            className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[11px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-[#7b7b7b]">End date</label>
                          <input
                            type="date"
                            aria-label="End date"
                            value={endDateInput}
                            onChange={(e) => setEndDateInput(e.target.value)}
                            className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[11px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                          />
                        </div>
                      </div>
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
                        disabled={submitting}
                        onClick={() => setPendingAction(null)}
                        className="cursor-pointer rounded-full px-2.5 py-1 text-[11px] text-[#5a6554] hover:bg-[#ebe5d6]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void confirmAction()}
                        className="cursor-pointer rounded-full bg-[#414c3c] px-3 py-1 text-[11px] font-medium text-white hover:bg-[#343d30] disabled:opacity-50"
                      >
                        {submitting ? "Saving..." : "Save"}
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
        confirmLabel={submitting ? "Pausing..." : "Pause plan"}
        variant="primary"
        onCancel={() => {
          if (!submitting) {
            setPendingAction(null);
            setActionError(null);
          }
        }}
        onConfirm={() => void confirmAction()}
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
        confirmLabel={submitting ? "Creating..." : "Create request"}
        variant="danger"
        onCancel={() => {
          if (!submitting) {
            setPendingAction(null);
            setActionError(null);
          }
        }}
        onConfirm={() => void confirmAction()}
      />
    </div>
  );
}
