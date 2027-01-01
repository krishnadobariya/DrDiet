"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";
import { FormModal } from "@/components/FormModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import { AdminErrorState } from "@/components/AdminErrorState";
import { useAdminShell } from "@/components/AdminOutletContext";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { CustomerRecordDto, CustomerUiStatus } from "@/services/customers.service";

const PAGE_SIZE = 10;

function formatInr(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString("en-IN")}`;
}

function statusPillClass(status: CustomerUiStatus): string {
  switch (status) {
    case "Active":
      return "bg-[#dcfce7] text-[#15803d]";
    case "Paused":
      return "bg-[#fef3c7] text-[#b45309]";
    case "Inactive":
    case "Expired":
      return "bg-[#edeae1] text-[#6d685f]";
    case "Payment failed":
    case "Suspended":
      return "bg-[#fee2e2] text-[#dc2626]";
  }
}

interface CustomersViewProps {
  initialCustomers: CustomerRecordDto[];
}

export function CustomersView({ initialCustomers }: CustomersViewProps) {
  const { selectedOutletId, outlets } = useAdminShell();
  const [customers, setCustomers] = useState<CustomerRecordDto[]>(initialCustomers);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialCustomers[0]?.id ?? null,
  );
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [planFilter, setPlanFilter] = useState("All");
  const [goalFilter, setGoalFilter] = useState("All");
  const [areaFilter, setAreaFilter] = useState("All");
  const [page, setPage] = useState(1);

  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [confirmSuspendOpen, setConfirmSuspendOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [newFullName, setNewFullName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newOutletId, setNewOutletId] = useState("");
  const [newLine1, setNewLine1] = useState("");
  const [newLocality, setNewLocality] = useState("");
  const [newCity, setNewCity] = useState("Bangalore");
  const [newState, setNewState] = useState("Karnataka");
  const [newPinCode, setNewPinCode] = useState("");
  const [newReason, setNewReason] = useState("Manual onboarding by admin");

  const [activityModal, setActivityModal] = useState<"orders" | "wallet" | null>(null);
  const [activityLoading, setActivityLoading] = useState(false);
  const [customerOrders, setCustomerOrders] = useState<
    Array<{
      id: string;
      serviceDate: string;
      mealSlot: string;
      status: string;
      outletName: string;
      mealName: string;
    }>
  >([]);
  const [customerWalletBalance, setCustomerWalletBalance] = useState(0);
  const [customerWalletTx, setCustomerWalletTx] = useState<
    Array<{
      id: string;
      direction: "credit" | "debit";
      amount_paise: number;
      source: string;
      reason: string;
      created_at: string;
    }>
  >([]);
  const isFirstRender = useRef(true);

  const fetchCustomers = useCallback(async (outletId: string, showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const query =
        outletId && outletId !== "all" ? `?outletId=${encodeURIComponent(outletId)}` : "";
      const res = await fetch(`/api/customers${query}`, { cache: "no-store" });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error ?? "Failed to load customers");
      }
      const json = (await res.json()) as { customers: CustomerRecordDto[] };
      setCustomers(json.customers);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load customers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      if (selectedOutletId === "all") return;
    }
    void fetchCustomers(selectedOutletId, true);
    setPage(1);
  }, [selectedOutletId, fetchCustomers]);

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null =
      null;
    try {
      const supabase = createSupabaseBrowserClient();
      const handleRealtime = () => {
        void fetchCustomers(selectedOutletId, false);
      };
      channel = supabase
        .channel("admin-customers-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "customers" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "subscriptions" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "wallet_transactions" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "support_tickets" }, handleRealtime)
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
  }, [selectedOutletId, fetchCustomers]);

  const filterOptions = useMemo(() => {
    const plans = Array.from(new Set(customers.map((c) => c.plan).filter((v) => v !== "—"))).sort();
    const goals = Array.from(new Set(customers.map((c) => c.goal).filter((v) => v !== "—"))).sort();
    const areas = Array.from(new Set(customers.map((c) => c.area).filter((v) => v !== "—"))).sort();
    return { plans, goals, areas };
  }, [customers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.phone.toLowerCase().includes(q) &&
        !c.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      if (planFilter !== "All" && c.plan !== planFilter) return false;
      if (goalFilter !== "All" && c.goal !== goalFilter) return false;
      if (areaFilter !== "All" && c.area !== areaFilter) return false;
      return true;
    });
  }, [customers, search, statusFilter, planFilter, goalFilter, areaFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const selected = useMemo(() => {
    if (filtered.length === 0) return null;
    return filtered.find((c) => c.id === selectedId) ?? paginatedRows[0] ?? filtered[0] ?? null;
  }, [filtered, paginatedRows, selectedId]);

  const handleAccountAction = async (
    action: "suspend" | "reactivate" | "inactive" | "delete",
  ) => {
    if (!selected || saving) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setReasonError("A reason is required and recorded in the audit log.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: selected.id,
          action,
          reason: trimmed,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to update account");

      setConfirmSuspendOpen(false);
      setConfirmDeleteOpen(false);
      setReason("");
      setReasonError(null);
      const toastTitle =
        action === "suspend"
          ? "Account suspended"
          : action === "inactive"
            ? "Account marked inactive"
            : action === "delete"
              ? "Customer removed"
              : "Account reactivated";
      showAdminToast(toastTitle, `${selected.name} updated in Supabase.`);
      if (action === "delete") {
        setSelectedId(null);
      }
      await fetchCustomers(selectedOutletId, false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update account";
      setReasonError(msg);
      showAdminToast(msg, "error");
    } finally {
      setSaving(false);
    }
  };

  const openCustomerActivity = async (mode: "orders" | "wallet") => {
    if (!selected) return;
    setActivityModal(mode);
    setActivityLoading(true);
    try {
      const res = await fetch(`/api/customers/${selected.id}/activity`, { cache: "no-store" });
      const json = (await res.json()) as {
        orders?: typeof customerOrders;
        walletBalancePaise?: number;
        walletTransactions?: typeof customerWalletTx;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "Failed to load activity");
      setCustomerOrders(json.orders ?? []);
      setCustomerWalletBalance(json.walletBalancePaise ?? 0);
      setCustomerWalletTx(json.walletTransactions ?? []);
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Failed to load activity", "error");
    } finally {
      setActivityLoading(false);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setPlanFilter("All");
    setGoalFilter("All");
    setAreaFilter("All");
    setPage(1);
  };

  if (loadError && customers.length === 0) {
    return (
      <AdminErrorState
        title="Unable to load customers"
        description={loadError}
        onRetry={() => void fetchCustomers(selectedOutletId, true)}
      />
    );
  }

  return (
    <div className="grid w-full grid-cols-1 gap-3.5 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_440px]">
      {/* Left Column: Filters + Table */}
      <section className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
        <div>
          {loadError ? (
            <div className="mb-3 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12px] text-[#b91c1c]">
              {loadError}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              aria-label="Search name, phone or email"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, phone or email"
              className="h-9 min-w-[180px] flex-1 rounded-xl border border-[#e2ddd0] bg-[#fcfaf6] px-3 text-[12.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:bg-white focus:outline-none sm:max-w-[220px]"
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
                options: ["All", ...filterOptions.plans],
              },
              {
                label: "Goal",
                value: goalFilter,
                setter: setGoalFilter,
                options: ["All", ...filterOptions.goals],
              },
              {
                label: "Area",
                value: areaFilter,
                setter: setAreaFilter,
                options: ["All", ...filterOptions.areas],
              },
            ].map((f) => (
              <div key={f.label} className="relative">
                <LuxurySelect
                  aria-label={`Filter by ${f.label}`}
                  value={f.value}
                  onChange={(e) => {
                    f.setter(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white pr-7 pl-3.5 text-[12px] font-medium text-[#1a1818]"
                >
                  {f.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt === "All" ? f.label : opt}
                    </option>
                  ))}
                </LuxurySelect>
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                setNewOutletId(selectedOutletId !== "all" ? selectedOutletId : "");
                setAddCustomerOpen(true);
              }}
              className="ml-auto cursor-pointer rounded-full bg-[#414c3c] px-4 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
            >
              + Add customer
            </button>
          </div>

          <div
            className={`mt-4 overflow-x-auto transition-opacity ${loading ? "opacity-60" : "opacity-100"}`}
          >
            <table className="w-full min-w-[600px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[11px] font-medium text-[#8d887e]">
                  <th className="pb-2.5 font-medium">Customer</th>
                  <th className="pb-2.5 font-medium">Phone</th>
                  <th className="pb-2.5 font-medium">Plan</th>
                  <th className="pb-2.5 font-medium">Goal</th>
                  <th className="pb-2.5 font-medium">Outlet</th>
                  <th className="pb-2.5 font-medium">Area</th>
                  <th className="pb-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6">
                      <AdminEmptyState
                        title="No customers found"
                        description="Try clearing a filter or searching by name, phone, or email."
                        actionLabel="Clear filters"
                        onAction={clearFilters}
                      />
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((c) => {
                    const isSelected = selected?.id === c.id;
                    return (
                      <tr
                        key={c.id}
                        onClick={() => {
                          setSelectedId(c.id);
                          setReason("");
                          setReasonError(null);
                        }}
                        className={`cursor-pointer transition ${
                          isSelected ? "bg-[#f8f4ec]" : "hover:bg-[#fcfaf6]"
                        }`}
                      >
                        <td className="py-3 font-medium text-[#1a1818]">{c.name}</td>
                        <td className="py-3 text-[#5a6554] tabular-nums">{c.phone}</td>
                        <td className="py-3 text-[#1a1818]">{c.plan}</td>
                        <td className="py-3 text-[#1a1818]">{c.goal}</td>
                        <td className="py-3 text-[#5a6554]">{c.outletName}</td>
                        <td className="py-3 text-[#5a6554]">{c.area}</td>
                        <td className="py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${statusPillClass(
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
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#ebe0c9]/70 pt-3 text-[11.5px] text-[#7b7b7b]">
          <span>
            Showing {paginatedRows.length} of {filtered.length} customers
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:opacity-45"
            >
              Previous
            </button>
            <span className="text-[11px]">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:opacity-45"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* Right Column: Customer Detail */}
      <aside className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
        {!selected ? (
          <p className="py-12 text-center text-[12.5px] text-[#7b7b7b]">
            Select a customer to view preferences, address, and account controls.
          </p>
        ) : (
          <div className="space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[18px] leading-[22px] font-semibold text-[#1a1818]">
                  {selected.name}
                </h2>
                <p className="mt-0.5 text-[11.5px] text-[#7b7b7b]">
                  {selected.email} · {selected.phone}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${statusPillClass(
                  selected.status,
                )}`}
              >
                {selected.status}
              </span>
            </div>

            <div>
              <h3 className="text-[12px] font-semibold text-[#1a1818]">Goals and preferences</h3>
              <dl className="mt-1.5 space-y-1 text-[11.5px]">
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
                  <dd className="font-medium text-[#1a1818]">{selected.spicePreference}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl bg-[#fef7e6] px-3 py-2.5 text-[11px]">
              <p className="text-[#92400e]">Restricted · visible to permitted roles</p>
              <p className="mt-1 font-semibold text-[#dc2626]">{selected.allergy}</p>
              <p className="mt-0.5 text-[#5a6554]">{selected.hardRestrictions}</p>
              <p className="mt-0.5 text-[#5a6554]">{selected.dislikes}</p>
            </div>

            <div>
              <h3 className="text-[12px] font-semibold text-[#1a1818]">Address</h3>
              <p className="mt-1 text-[11.5px] text-[#5a6554]">{selected.addressLine1}</p>
              <p className="text-[11.5px] text-[#7b7b7b]">{selected.addressLine2}</p>
            </div>

            <div>
              <h3 className="text-[12px] font-semibold text-[#1a1818]">Subscription</h3>
              <dl className="mt-1 space-y-1 text-[11.5px]">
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

            <div>
              <h3 className="text-[12px] font-semibold text-[#1a1818]">Orders and payments</h3>
              <dl className="mt-1 space-y-1 text-[11.5px]">
                <div className="flex justify-between">
                  <dt className="text-[#8d887e]">Outlet</dt>
                  <dd className="font-medium text-[#1a1818]">{selected.outletName}</dd>
                </div>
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

            <div>
              <h3 className="text-[12px] font-semibold text-[#1a1818]">Support</h3>
              <div className="mt-1 flex items-center justify-between text-[11.5px]">
                <span className="truncate text-[#5a6554]">{selected.supportTicket}</span>
                <span className="shrink-0 font-medium text-[#1a1818]">
                  {selected.supportStatus}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => void openCustomerActivity("orders")}
                className="cursor-pointer rounded-full border border-[#d6cfc0] py-1.5 text-center text-[11.5px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
              >
                View orders
              </button>
              <button
                type="button"
                onClick={() => void openCustomerActivity("wallet")}
                className="cursor-pointer rounded-full border border-[#d6cfc0] py-1.5 text-center text-[11.5px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
              >
                View wallet
              </button>
            </div>

            <Link
              href="/support"
              className="block w-full rounded-full bg-[#414c3c] py-2 text-center text-[12px] font-medium text-white hover:bg-[#343d30]"
            >
              Create support ticket
            </Link>

            <hr className="border-[#ebe0c9]" />

            <div className="space-y-2">
              <h3 className="text-[12px] font-semibold text-[#1a1818]">Account control</h3>
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Reason (required)</label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (reasonError) setReasonError(null);
                  }}
                  placeholder="Add a reason"
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px]"
                />
                {reasonError ? (
                  <p className="mt-1 text-[11px] font-medium text-[#dc2626]">{reasonError}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    if (!reason.trim()) {
                      setReasonError("A reason is required and recorded in the audit log.");
                      return;
                    }
                    if (selected.status === "Suspended" || selected.status === "Inactive") {
                      void handleAccountAction("reactivate");
                    } else {
                      void handleAccountAction("inactive");
                    }
                  }}
                  className="w-full cursor-pointer rounded-full border border-[#d6cfc0] bg-white py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:opacity-50"
                >
                  {selected.status === "Suspended" || selected.status === "Inactive"
                    ? "Set active"
                    : "Mark inactive"}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    if (!reason.trim()) {
                      setReasonError("A reason is required and recorded in the audit log.");
                      return;
                    }
                    if (selected.status === "Suspended") {
                      void handleAccountAction("reactivate");
                    } else {
                      setConfirmSuspendOpen(true);
                    }
                  }}
                  className={`w-full cursor-pointer rounded-full border py-1.5 text-[11.5px] font-medium transition disabled:opacity-50 ${
                    selected.status === "Suspended"
                      ? "border-[#414c3c] bg-white text-[#414c3c] hover:bg-[#f8f4ec]"
                      : "border-[#b45309] bg-white text-[#b45309] hover:bg-[#fffbeb]"
                  }`}
                >
                  {selected.status === "Suspended" ? "Reactivate" : "Suspend"}
                </button>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  if (!reason.trim()) {
                    setReasonError("A reason is required and recorded in the audit log.");
                    return;
                  }
                  setConfirmDeleteOpen(true);
                }}
                className="w-full cursor-pointer rounded-full border border-[#dc2626] bg-white py-1.5 text-[12px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2] disabled:opacity-50"
              >
                Delete customer
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* Confirm Suspend */}
      <ConfirmModal
        open={confirmSuspendOpen && Boolean(selected)}
        title={`Suspend ${selected?.name ?? "customer"}?`}
        description="Suspending prevents new checkouts and meal selections. Active orders already locked are unaffected."
        cancelLabel="Cancel"
        confirmLabel={saving ? "Suspending..." : "Suspend account"}
        variant="danger"
        onCancel={() => {
          if (!saving) setConfirmSuspendOpen(false);
        }}
        onConfirm={() => void handleAccountAction("suspend")}
      />

      {/* Confirm Delete */}
      <ConfirmModal
        open={confirmDeleteOpen && Boolean(selected)}
        title={`Delete ${selected?.name ?? "customer"}?`}
        description="Permanently deletes this customer account from Supabase and records the action in audit_logs."
        cancelLabel="Cancel"
        confirmLabel={saving ? "Deleting..." : "Delete customer"}
        variant="danger"
        onCancel={() => {
          if (!saving) setConfirmDeleteOpen(false);
        }}
        onConfirm={() => void handleAccountAction("delete")}
      />

      {/* Customer Orders / Wallet Modal */}
      {activityModal && selected ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActivityModal(null);
          }}
        >
          <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-[20px] border border-[#ebe0c9] bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-semibold text-[#1a1818]">
                  {selected.name} · {activityModal === "orders" ? "Orders" : "Wallet ledger"}
                </h3>
                <p className="mt-0.5 text-[12px] text-[#7b7b7b]">
                  {activityModal === "orders"
                    ? `${customerOrders.length} recent meal orders`
                    : `Current balance: ${formatInr(customerWalletBalance)}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivityModal(null)}
                className="cursor-pointer rounded-full border border-[#d6cfc0] px-3 py-1 text-[11.5px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
              >
                Close
              </button>
            </div>

            <div className="mt-4">
              {activityLoading ? (
                <p className="py-8 text-center text-[12.5px] text-[#7b7b7b]">Loading...</p>
              ) : activityModal === "orders" ? (
                customerOrders.length === 0 ? (
                  <p className="py-8 text-center text-[12.5px] text-[#7b7b7b]">
                    No meal orders found for {selected.name}.
                  </p>
                ) : (
                  <table className="w-full text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                        <th className="pb-2">Date</th>
                        <th className="pb-2">Slot</th>
                        <th className="pb-2">Meal</th>
                        <th className="pb-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebe0c9]/70">
                      {customerOrders.map((o) => (
                        <tr key={o.id}>
                          <td className="py-2 text-[#1a1818] tabular-nums">{o.serviceDate}</td>
                          <td className="py-2 capitalize text-[#5a6554]">{o.mealSlot}</td>
                          <td className="py-2 font-medium text-[#1a1818]">{o.mealName}</td>
                          <td className="py-2 capitalize text-[#5a6554]">
                            {o.status.replace(/_/g, " ")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              ) : customerWalletTx.length === 0 ? (
                <p className="py-8 text-center text-[12.5px] text-[#7b7b7b]">
                  No wallet transactions for {selected.name}.
                </p>
              ) : (
                <table className="w-full text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                      <th className="pb-2">Source</th>
                      <th className="pb-2">Reason</th>
                      <th className="pb-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebe0c9]/70">
                    {customerWalletTx.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2 capitalize text-[#1a1818]">
                          {tx.source.replace(/_/g, " ")}
                        </td>
                        <td className="py-2 text-[#5a6554]">{tx.reason}</td>
                        <td
                          className={`py-2 text-right font-semibold tabular-nums ${
                            tx.direction === "credit" ? "text-[#15803d]" : "text-[#dc2626]"
                          }`}
                        >
                          {tx.direction === "credit" ? "+" : "-"}
                          {formatInr(tx.amount_paise)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <FormModal
        open={addCustomerOpen}
        title="Add customer manually"
        submitLabel={saving ? "Creating..." : "Create customer"}
        onCancel={() => {
          if (!saving) setAddCustomerOpen(false);
        }}
        onSubmit={(e) => {
          e.preventDefault();
          if (saving) return;
          void (async () => {
            setSaving(true);
            try {
              const res = await fetch("/api/customers", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  fullName: newFullName.trim(),
                  phone: newPhone.trim(),
                  email: newEmail.trim() || null,
                  outletId: newOutletId || null,
                  line1: newLine1.trim(),
                  locality: newLocality.trim(),
                  city: newCity.trim(),
                  state: newState.trim(),
                  pinCode: newPinCode.trim(),
                  reason: newReason.trim() || "Manual onboarding by admin",
                }),
              });
              const json = (await res.json()) as {
                ok?: boolean;
                customer?: { id: string; full_name: string };
                error?: string;
              };
              if (!res.ok) throw new Error(json.error ?? "Failed to create customer");

              setAddCustomerOpen(false);
              setNewFullName("");
              setNewPhone("");
              setNewEmail("");
              setNewLine1("");
              setNewLocality("");
              setNewPinCode("");
              showAdminToast(
                "Customer added",
                `${json.customer?.full_name ?? "Customer"} created in Supabase.`,
              );
              await fetchCustomers(selectedOutletId, false);
              if (json.customer?.id) setSelectedId(json.customer.id);
            } catch (err) {
              showAdminToast(
                "Failed to add customer",
                err instanceof Error ? err.message : "Error",
              );
            } finally {
              setSaving(false);
            }
          })();
        }}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Full name *</label>
              <input
                type="text"
                required
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="e.g. Aarav Mehta"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Phone *</label>
              <input
                type="tel"
                required
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Email (optional)</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="e.g. aarav@example.com"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Outlet</label>
              <LuxurySelect
                value={newOutletId}
                onChange={(e) => setNewOutletId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
              >
                <option value="">Auto (from PIN / city)</option>
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </LuxurySelect>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">
                Address line 1 (optional)
              </label>
              <input
                type="text"
                value={newLine1}
                onChange={(e) => setNewLine1(e.target.value)}
                placeholder="Flat / Street"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Area / Locality</label>
              <input
                type="text"
                value={newLocality}
                onChange={(e) => setNewLocality(e.target.value)}
                placeholder="e.g. Koramangala"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">City</label>
              <input
                type="text"
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">State</label>
              <input
                type="text"
                value={newState}
                onChange={(e) => setNewState(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">PIN code</label>
              <input
                type="text"
                maxLength={6}
                value={newPinCode}
                onChange={(e) => setNewPinCode(e.target.value.replace(/\D/g, ""))}
                placeholder="560034"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#1a1818]">
              Reason for audit log *
            </label>
            <input
              type="text"
              required
              value={newReason}
              onChange={(e) => setNewReason(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
            />
          </div>
        </div>
      </FormModal>
    </div>
  );
}
