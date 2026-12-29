"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { FormModal } from "@/components/FormModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useAdminShell } from "@/components/AdminOutletContext";
import type { CouponItemDto, CouponUiStatus } from "@/services/coupons.service";

const CHECKOUT_MESSAGES = [
  { label: "Invalid", text: "This coupon code is not valid." },
  { label: "Expired", text: "This coupon has expired." },
  { label: "Used up", text: "This coupon has reached its usage limit." },
  { label: "Not eligible", text: "This coupon does not apply to your subscription." },
  { label: "Minimum order", text: "Order value is below this coupon's minimum." },
];

function formatInr(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString("en-IN")}`;
}

function statusPillClass(status: CouponUiStatus): string {
  switch (status) {
    case "Active":
      return "bg-[#dcfce7] text-[#15803d]";
    case "Scheduled":
      return "bg-[#fef3c7] text-[#b45309]";
    case "Expired":
      return "bg-[#edeae1] text-[#6d685f]";
  }
}

interface CouponsViewProps {
  initialCoupons: CouponItemDto[];
}

export function CouponsView({ initialCoupons }: CouponsViewProps) {
  const { selectedOutletId, outlets } = useAdminShell();
  const [coupons, setCoupons] = useState<CouponItemDto[]>(initialCoupons);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialCoupons[0]?.id ?? null,
  );
  const [draft, setDraft] = useState<CouponItemDto | null>(() => initialCoupons[0] ?? null);
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [showNewModal, setShowNewModal] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newOutletId, setNewOutletId] = useState("");
  const [newType, setNewType] = useState<"fixed" | "percentage">("fixed");
  const [newValue, setNewValue] = useState("200");
  const [newMaxDiscount, setNewMaxDiscount] = useState("");
  const [newMinOrder, setNewMinOrder] = useState("0");
  const [newValidFrom, setNewValidFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [newValidTo, setNewValidTo] = useState("");
  const [newTotalLimit, setNewTotalLimit] = useState("");
  const [newPerCustomer, setNewPerCustomer] = useState("1");
  const [newReason, setNewReason] = useState("");

  const [showDeactivateModal, setShowDeactivateModal] = useState(false);

  const refreshCoupons = useCallback(async (outletOverride?: string) => {
    try {
      const targetOutlet = outletOverride ?? selectedOutletId;
      const params = new URLSearchParams();
      if (targetOutlet && targetOutlet !== "all") params.set("outletId", targetOutlet);
      const qs = params.toString();
      const res = await fetch(`/api/coupons${qs ? `?${qs}` : ""}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { coupons: CouponItemDto[] };
      setCoupons(json.coupons);
      setDraft((prev) => {
        if (!prev) return json.coupons[0] ?? null;
        return json.coupons.find((c) => c.id === prev.id) ?? json.coupons[0] ?? null;
      });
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
        const res = await fetch(`/api/coupons${qs ? `?${qs}` : ""}`, { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { coupons: CouponItemDto[] };
        if (cancelled) return;
        setCoupons(json.coupons);
        setDraft((prev) => {
          if (!prev) return json.coupons[0] ?? null;
          return json.coupons.find((c) => c.id === prev.id) ?? json.coupons[0] ?? null;
        });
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
      channel = supabase
        .channel("admin-coupons-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "coupons" }, () => {
          void refreshCoupons();
        })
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
  }, [refreshCoupons]);

  const filteredCoupons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return coupons.filter((c) => {
      if (q && !c.code.toLowerCase().includes(q)) return false;
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      return true;
    });
  }, [coupons, search, statusFilter]);

  const handleSelectCoupon = (c: CouponItemDto) => {
    setSelectedId(c.id);
    setDraft(c);
    setReason("");
    setErrorMsg(null);
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleanCode = newCode.trim().toUpperCase();
    const valNum = Number.parseInt(newValue, 10) || 0;
    const discountValue = newType === "fixed" ? valNum * 100 : valNum;

    if (!cleanCode || discountValue < 1 || !newReason.trim()) {
      showAdminToast("Missing fields", "Enter a code, discount value, and audit reason.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: cleanCode,
          outletId: newOutletId || null,
          discountType: newType,
          discountValue,
          minOrderPaise: Math.max(0, Number.parseInt(newMinOrder, 10) || 0) * 100,
          maxDiscountPaise: newMaxDiscount.trim()
            ? Math.max(0, Number.parseInt(newMaxDiscount, 10) || 0) * 100
            : null,
          validFromDate: newValidFrom,
          validToDate: newValidTo.trim() || null,
          totalUsageLimit: newTotalLimit.trim()
            ? Math.max(1, Number.parseInt(newTotalLimit, 10) || 1)
            : null,
          perCustomerLimit: Math.max(1, Number.parseInt(newPerCustomer, 10) || 1),
          reason: newReason.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to create coupon");

      setShowNewModal(false);
      setNewCode("");
      setNewReason("");
      showAdminToast("Coupon created", `${cleanCode} is now live in Supabase.`);
      await refreshCoupons();
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Failed to create coupon", "error");
    } finally {
      setSaving(false);
    }
  };

  const persistDraft = async (isActiveOverride?: boolean, overrideReason?: string) => {
    if (!draft || saving) return;
    const finalReason = (overrideReason ?? reason).trim();
    if (!finalReason) {
      setErrorMsg("Please add a reason for the audit log.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/coupons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: draft.id,
          code: draft.code.trim().toUpperCase(),
          outletId: draft.outletId ?? null,
          discountType: draft.discountType === "Fixed amount" ? "fixed" : "percentage",
          discountValue: draft.valueNum,
          minOrderPaise: draft.minOrderPaise,
          maxDiscountPaise: draft.maxDiscountPaise,
          validFromDate: draft.validFromDate,
          validToDate: draft.validToDate.trim() || null,
          totalUsageLimit: draft.totalUsageLimit,
          perCustomerLimit: draft.perCustomerLimit,
          isActive: isActiveOverride ?? draft.isActive,
          reason: finalReason,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to update coupon");

      setReason("");
      setErrorMsg(null);
      setShowDeactivateModal(false);
      showAdminToast("Coupon updated", `${draft.code} saved to Supabase.`);
      await refreshCoupons();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update coupon";
      setErrorMsg(msg);
      showAdminToast(msg, "error");
    } finally {
      setSaving(false);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("All");
  };

  return (
    <div className="grid w-full grid-cols-1 gap-3.5 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_440px]">
      {/* Left Column */}
      <div className="space-y-3.5">
        {/* Coupons List Card */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                aria-label="Search coupon code"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search coupon code"
                className="h-9 w-[195px] rounded-xl border border-[#e2ddd0] bg-[#fcfaf6] px-3 text-[12.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:bg-white focus:outline-none"
              />
              <div className="relative">
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white pr-7 pl-3.5 text-[12px] font-medium text-[#1a1818]"
                >
                  <option value="All">Status</option>
                  <option value="Active">Active</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Expired">Expired</option>
                </select>
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[9px] text-[#5a6554]">
                  ▾
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setNewOutletId(selectedOutletId !== "all" ? selectedOutletId : "");
                setShowNewModal(true);
              }}
              className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
            >
              + New coupon
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            {filteredCoupons.length === 0 ? (
              <AdminEmptyState
                title="No coupons found"
                description="Create a new coupon or clear your search filter."
                actionLabel={coupons.length > 0 ? "Clear filters" : undefined}
                onAction={coupons.length > 0 ? clearFilters : undefined}
              />
            ) : (
              <table className="w-full min-w-[580px] text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#ebe0c9] text-[11px] font-medium text-[#8d887e]">
                    <th className="pb-2.5 font-medium">Code</th>
                    <th className="pb-2.5 font-medium">Outlet</th>
                    <th className="pb-2.5 font-medium">Discount</th>
                    <th className="pb-2.5 font-medium">Min order</th>
                    <th className="pb-2.5 font-medium">Valid</th>
                    <th className="pb-2.5 font-medium">Used</th>
                    <th className="pb-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebe0c9]/70">
                  {filteredCoupons.map((c) => {
                    const isSelected = (draft?.id ?? selectedId) === c.id;
                    return (
                      <tr
                        key={c.id}
                        onClick={() => handleSelectCoupon(c)}
                        className={`cursor-pointer transition ${
                          isSelected ? "bg-[#f8f4ec]" : "hover:bg-[#fcfaf6]"
                        }`}
                      >
                        <td className="py-3 font-semibold text-[#1a1818]">{c.code}</td>
                        <td className="py-3 text-[#5a6554]">{c.outletName}</td>
                        <td className="py-3 text-[#1a1818]">{c.discountSummary}</td>
                        <td className="py-3 text-[#5a6554]">
                          {c.minOrderPaise > 0 ? formatInr(c.minOrderPaise) : "None"}
                        </td>
                        <td className="py-3 text-[#7b7b7b]">{c.validLabel}</td>
                        <td className="py-3 text-[#1a1818] tabular-nums">
                          {c.usedCount} of {c.totalUsageLimit ?? "—"}
                        </td>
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
                  })}
                </tbody>
              </table>
            )}
          </div>

          <p className="mt-3 border-t border-[#ebe0c9]/70 pt-2.5 text-[11.5px] text-[#7b7b7b]">
            Showing {filteredCoupons.length} of {coupons.length} coupons
          </p>
        </section>

        {/* Messages customers see at checkout */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <h2 className="text-[14.5px] font-semibold text-[#1a1818]">
            Messages customers see at checkout
          </h2>
          <dl className="mt-2.5 divide-y divide-[#ebe0c9]/60 text-[12px]">
            {CHECKOUT_MESSAGES.map((m) => (
              <div key={m.label} className="grid grid-cols-[120px_1fr] gap-2 py-2">
                <dt className="font-medium text-[#1a1818]">{m.label}</dt>
                <dd className="text-[#5a6554]">{m.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-[16px] border border-[#ebe0c9] bg-white px-5 py-3">
          <p className="text-[12px] font-semibold text-[#1a1818]">
            One coupon per checkout. Coupons cannot be combined.
          </p>
          <p className="mt-0.5 text-[11px] text-[#7b7b7b]">
            Changes are logged and never alter paid subscriptions.
          </p>
        </section>
      </div>

      {/* Right Column: Edit Coupon */}
      <aside
        aria-label="Edit coupon"
        className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-4"
      >
        {!draft ? (
          <p className="py-12 text-center text-[12.5px] text-[#7b7b7b]">
            Select a coupon from the list to edit or create a new coupon.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Edit coupon</h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${statusPillClass(
                  draft.status,
                )}`}
              >
                {draft.status}
              </span>
            </div>

            <div>
              <label className="block text-[10.5px] text-[#7b7b7b]">Code</label>
              <input
                type="text"
                value={draft.code}
                onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] font-semibold text-[#1a1818]"
              />
            </div>

            <div>
              <label className="block text-[10.5px] text-[#7b7b7b]">Outlet</label>
              <select
                value={draft.outletId ?? ""}
                onChange={(e) => {
                  const val = e.target.value || null;
                  const matched = outlets.find((o) => o.id === val);
                  setDraft({
                    ...draft,
                    outletId: val,
                    outletName: matched?.name ?? "All outlets",
                  });
                }}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[12px] text-[#1a1818]"
              >
                <option value="">All outlets</option>
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="text-[10.5px] text-[#7b7b7b]">Discount type</p>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                {(["Fixed amount", "Percentage"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        discountType: t,
                        valueNum: t === "Fixed amount" ? 20000 : 10,
                      })
                    }
                    className={`cursor-pointer rounded-full py-1.5 text-[11px] font-medium transition ${
                      draft.discountType === t
                        ? "bg-[#414c3c] text-white"
                        : "border border-[#d6cfc0] bg-white text-[#1a1818]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">
                  {draft.discountType === "Fixed amount" ? "Value (₹)" : "Percentage (%)"}
                </label>
                <input
                  type="number"
                  min={1}
                  value={
                    draft.discountType === "Fixed amount"
                      ? Math.round(draft.valueNum / 100)
                      : draft.valueNum
                  }
                  onChange={(e) => {
                    const v = Math.max(1, Number.parseInt(e.target.value, 10) || 1);
                    setDraft({
                      ...draft,
                      valueNum: draft.discountType === "Fixed amount" ? v * 100 : Math.min(100, v),
                    });
                  }}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Max discount (₹)</label>
                <input
                  type="number"
                  min={0}
                  placeholder="No cap"
                  value={draft.maxDiscountPaise ? Math.round(draft.maxDiscountPaise / 100) : ""}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      maxDiscountPaise: e.target.value
                        ? Math.max(0, Number.parseInt(e.target.value, 10) || 0) * 100
                        : null,
                    })
                  }
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10.5px] text-[#7b7b7b]">Minimum order (₹)</label>
              <input
                type="number"
                min={0}
                value={Math.round(draft.minOrderPaise / 100)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    minOrderPaise: Math.max(0, Number.parseInt(e.target.value, 10) || 0) * 100,
                  })
                }
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Start date</label>
                <input
                  type="date"
                  value={draft.validFromDate}
                  onChange={(e) => setDraft({ ...draft, validFromDate: e.target.value })}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2 py-1 text-[11px]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">End date</label>
                <input
                  type="date"
                  value={draft.validToDate}
                  onChange={(e) => setDraft({ ...draft, validToDate: e.target.value })}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2 py-1 text-[11px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Total uses</label>
                <input
                  type="number"
                  min={1}
                  placeholder="No limit"
                  value={draft.totalUsageLimit ?? ""}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      totalUsageLimit: e.target.value
                        ? Math.max(1, Number.parseInt(e.target.value, 10) || 1)
                        : null,
                    })
                  }
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Uses per customer</label>
                <input
                  type="number"
                  min={1}
                  value={draft.perCustomerLimit}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      perCustomerLimit: Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                    })
                  }
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px]"
                />
              </div>
            </div>

            {/* Preview */}
            <div>
              <p className="text-[10.5px] text-[#7b7b7b]">Preview</p>
              <div className="mt-1 rounded-xl bg-[#e2e573] px-3.5 py-2.5">
                <p className="text-[12px] font-bold text-[#1a1818]">{draft.code || "COUPON"}</p>
                <p className="text-[11px] text-[#414c3c]">
                  {draft.discountType === "Fixed amount"
                    ? `Get ${formatInr(draft.valueNum)} off your plan`
                    : `Get ${draft.valueNum}% off${
                        draft.maxDiscountPaise
                          ? ` (up to ${formatInr(draft.maxDiscountPaise)})`
                          : ""
                      }`}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-[10.5px] text-[#7b7b7b]">Reason for change</label>
              <input
                type="text"
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Add a reason for the audit log"
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px]"
              />
              {errorMsg ? (
                <p className="mt-1 text-[11px] font-medium text-[#dc2626]">{errorMsg}</p>
              ) : null}
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => void persistDraft()}
              className="w-full cursor-pointer rounded-full bg-[#414c3c] py-2 text-[12px] font-medium text-white transition hover:bg-[#343d30] disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save changes"}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => {
                if (!draft.isActive) {
                  void persistDraft(true, reason.trim() || "Reactivated coupon");
                } else {
                  setShowDeactivateModal(true);
                }
              }}
              className="w-full cursor-pointer rounded-full border border-[#dc2626] bg-white py-2 text-[12px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2] disabled:opacity-50"
            >
              {draft.isActive ? "Deactivate coupon" : "Reactivate coupon"}
            </button>
          </div>
        )}
      </aside>

      {/* New Coupon Modal */}
      <FormModal
        open={showNewModal}
        title="Create new coupon"
        submitLabel={saving ? "Creating..." : "Create coupon"}
        onCancel={() => setShowNewModal(false)}
        onSubmit={(e) => void handleCreateCoupon(e)}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Code *</label>
              <input
                type="text"
                required
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                placeholder="e.g. WELCOME200"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Discount type</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as "fixed" | "percentage")}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
              >
                <option value="fixed">Fixed amount (₹)</option>
                <option value="percentage">Percentage (%)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#1a1818]">Outlet</label>
            <select
              value={newOutletId}
              onChange={(e) => setNewOutletId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
            >
              <option value="">All outlets</option>
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">
                {newType === "fixed" ? "Value (₹) *" : "Percent (%) *"}
              </label>
              <input
                type="number"
                required
                min={1}
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Max cap (₹)</label>
              <input
                type="number"
                min={0}
                value={newMaxDiscount}
                onChange={(e) => setNewMaxDiscount(e.target.value)}
                placeholder="Optional"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Min order (₹)</label>
              <input
                type="number"
                min={0}
                value={newMinOrder}
                onChange={(e) => setNewMinOrder(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Valid from *</label>
              <input
                type="date"
                required
                value={newValidFrom}
                onChange={(e) => setNewValidFrom(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Valid to</label>
              <input
                type="date"
                value={newValidTo}
                onChange={(e) => setNewValidTo(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Total limit</label>
              <input
                type="number"
                min={1}
                value={newTotalLimit}
                onChange={(e) => setNewTotalLimit(e.target.value)}
                placeholder="No limit"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Per customer</label>
              <input
                type="number"
                min={1}
                value={newPerCustomer}
                onChange={(e) => setNewPerCustomer(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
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
              placeholder="e.g. Launch promo code"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
            />
          </div>
        </div>
      </FormModal>

      {/* Confirm Deactivate */}
      <ConfirmModal
        open={showDeactivateModal && Boolean(draft)}
        title={`Deactivate coupon ${draft?.code ?? ""}?`}
        description="Customers will no longer be able to apply this coupon at checkout."
        cancelLabel="Cancel"
        confirmLabel={saving ? "Deactivating..." : "Deactivate coupon"}
        variant="danger"
        onCancel={() => {
          if (!saving) setShowDeactivateModal(false);
        }}
        onConfirm={() => void persistDraft(false, reason.trim() || "Deactivated by admin")}
      />
    </div>
  );
}
