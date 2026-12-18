"use client";

import React, { useMemo, useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { FormModal } from "@/components/FormModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";

type CouponStatus = "Active" | "Scheduled" | "Expired";
type DiscountType = "Fixed amount" | "Percentage";

interface CouponItem {
  id: string;
  code: string;
  discountType: DiscountType;
  valueNum: number; // paise if Fixed amount, percent integer if Percentage
  maxDiscountPaise: number;
  whoCanUse: string;
  validLabel: string;
  usedCount: number;
  totalUsesLimit: string;
  usesPerCustomer: number;
  minimumOrder: string;
  startDate: string;
  endDate: string;
  customerEligibility: string;
  planEligibility: string;
  status: CouponStatus;
}

const INITIAL_COUPONS: CouponItem[] = [
  {
    id: "CP-1",
    code: "FIRSTMEAL",
    discountType: "Fixed amount",
    valueNum: 20_000,
    maxDiscountPaise: 20_000,
    whoCanUse: "First plan",
    validLabel: "Not set",
    usedCount: 86,
    totalUsesLimit: "No limit",
    usesPerCustomer: 1,
    minimumOrder: "Not set",
    startDate: "Not set",
    endDate: "Not set",
    customerEligibility: "First plan only",
    planEligibility: "All plans",
    status: "Active",
  },
  {
    id: "CP-2",
    code: "WELCOME10",
    discountType: "Percentage",
    valueNum: 10,
    maxDiscountPaise: 50_000,
    whoCanUse: "New customers",
    validLabel: "1 Feb – 28 Feb",
    usedCount: 0,
    totalUsesLimit: "500",
    usesPerCustomer: 1,
    minimumOrder: "15 meals",
    startDate: "1 Feb 2027",
    endDate: "28 Feb 2027",
    customerEligibility: "New customers",
    planEligibility: "All plans",
    status: "Scheduled",
  },
  {
    id: "CP-3",
    code: "FEST500",
    discountType: "Fixed amount",
    valueNum: 50_000,
    maxDiscountPaise: 50_000,
    whoCanUse: "Monthly, Quarterly",
    validLabel: "1 – 7 Jan",
    usedCount: 120,
    totalUsesLimit: "200",
    usesPerCustomer: 1,
    minimumOrder: "30 meals",
    startDate: "1 Jan 2027",
    endDate: "7 Jan 2027",
    customerEligibility: "All customers",
    planEligibility: "Monthly, Quarterly",
    status: "Expired",
  },
];

const CHECKOUT_MESSAGES = [
  { label: "Invalid", text: "This coupon code is not valid." },
  { label: "Expired", text: "This coupon has expired." },
  { label: "Used up", text: "This coupon has reached its usage limit." },
  { label: "Not eligible", text: "This coupon does not apply to your plan." },
  { label: "Minimum order", text: "Add more meals to use this coupon." },
];

function formatInr(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString("en-IN")}`;
}

function formatDiscountSummary(coupon: CouponItem): string {
  if (coupon.discountType === "Fixed amount") {
    return `${formatInr(coupon.valueNum)} off`;
  }
  return `${coupon.valueNum}%, max ${formatInr(coupon.maxDiscountPaise)}`;
}

function couponStatusClass(status: CouponStatus): string {
  switch (status) {
    case "Active":
      return "bg-[#dcfce7] text-[#15803d]";
    case "Scheduled":
      return "bg-[#fef3c7] text-[#b45309]";
    case "Expired":
      return "bg-[#f1ede3] text-[#7b7b7b]";
  }
}

export function CouponsView() {
  const [coupons, setCoupons] = useState<CouponItem[]>(INITIAL_COUPONS);
  const [search, setSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [selectedId, setSelectedId] = useState<string>(INITIAL_COUPONS[0]?.id ?? "");

  const [draft, setDraft] = useState<CouponItem>(INITIAL_COUPONS[0]!);
  const [reason, setReason] = useState<string>("");
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showDeactivateModal, setShowDeactivateModal] = useState<boolean>(false);
  const [showNewCouponModal, setShowNewCouponModal] = useState<boolean>(false);
  const [newCode, setNewCode] = useState("");
  const [newType, setNewType] = useState<"Fixed amount" | "Percentage">("Fixed amount");
  const [newValue, setNewValue] = useState("");
  const [newMinOrder, setNewMinOrder] = useState("");
  const [newMaxDiscount, setNewMaxDiscount] = useState("");
  const [newStartDate, setNewStartDate] = useState("");
  const [newEndDate, setNewEndDate] = useState("");
  const [newTotalUses, setNewTotalUses] = useState("");
  const [newUsesPerCustomer, setNewUsesPerCustomer] = useState("1");
  const [newWhoCanUse, setNewWhoCanUse] = useState("All customers");
  const [newPlans, setNewPlans] = useState("All plans");
  const [newCouponError, setNewCouponError] = useState<string | null>(null);

  const filteredCoupons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return coupons.filter((c) => {
      if (q && !c.code.toLowerCase().includes(q)) return false;
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      return true;
    });
  }, [coupons, search, statusFilter]);

  const handleSelect = (item: CouponItem) => {
    setSelectedId(item.id);
    setDraft({ ...item });
    setReason("");
    setErrorMsg(null);
    setToast(null);
  };

  const handleNewCoupon = () => {
    setNewCouponError(null);
    setShowNewCouponModal(true);
  };

  const handleCreateCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = newCode.trim().toUpperCase();
    const numericVal = Number.parseInt(newValue.replace(/[^\d]/g, ""), 10);
    if (!cleanedCode || Number.isNaN(numericVal) || numericVal <= 0) {
      setNewCouponError("Please enter a coupon code and a valid value.");
      return;
    }
    const newId = `CP-${coupons.length + 1}`;
    const valuePaise = newType === "Fixed amount" ? numericVal * 100 : numericVal;
    const maxDiscNum = Number.parseInt(newMaxDiscount.replace(/[^\d]/g, ""), 10);
    const created: CouponItem = {
      id: newId,
      code: cleanedCode,
      discountType: newType,
      valueNum: valuePaise,
      maxDiscountPaise: !Number.isNaN(maxDiscNum) && maxDiscNum > 0 ? maxDiscNum * 100 : valuePaise,
      whoCanUse: newWhoCanUse,
      validLabel:
        newStartDate && newEndDate ? `${newStartDate} – ${newEndDate}` : "Not set",
      usedCount: 0,
      totalUsesLimit: newTotalUses.trim() || "No limit",
      usesPerCustomer: Number.parseInt(newUsesPerCustomer, 10) || 1,
      minimumOrder: newMinOrder.trim() ? `₹${newMinOrder.trim()}` : "Not set",
      startDate: newStartDate || "Not set",
      endDate: newEndDate || "Not set",
      customerEligibility: newWhoCanUse,
      planEligibility: newPlans,
      status: "Scheduled",
    };
    setCoupons((prev) => [created, ...prev]);
    setSelectedId(created.id);
    setDraft(created);
    setReason("");
    setErrorMsg(null);
    setNewCode("");
    setNewValue("");
    setNewMinOrder("");
    setNewMaxDiscount("");
    setNewStartDate("");
    setNewEndDate("");
    setNewTotalUses("");
    setNewUsesPerCustomer("1");
    setNewCouponError(null);
    setShowNewCouponModal(false);
    showAdminToast("Coupon created", "It works from its start date.");
    setToast(`Created coupon ${created.code} in Scheduled state.`);
  };

  const handleSaveChanges = () => {
    if (!reason.trim()) {
      setErrorMsg("Please add a reason for the audit log before saving.");
      return;
    }
    const normalized: CouponItem = {
      ...draft,
      code: draft.code.trim().toUpperCase() || "COUPON",
      whoCanUse:
        draft.customerEligibility === "First plan only"
          ? "First plan"
          : draft.customerEligibility,
    };
    setCoupons((prev) => prev.map((c) => (c.id === normalized.id ? normalized : c)));
    setDraft(normalized);
    setReason("");
    setErrorMsg(null);
    showAdminToast("Changes saved", "The change is recorded in the audit log.");
    setToast(`Saved changes to ${normalized.code} (logged).`);
  };

  const handleDeactivate = () => {
    const updated: CouponItem = { ...draft, status: "Expired" };
    setCoupons((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    setDraft(updated);
    setErrorMsg(null);
    showAdminToast("Coupon deactivated", `${updated.code} can no longer be applied.`);
    setToast(`Deactivated coupon ${updated.code}.`);
  };

  const previewHeadline =
    draft.discountType === "Fixed amount"
      ? `Get ${formatInr(draft.valueNum)} off on your ${
          draft.customerEligibility.toLowerCase().includes("first") ? "first plan" : "order"
        }`
      : `Get ${draft.valueNum}% off (up to ${formatInr(draft.maxDiscountPaise)})`;

  if (coupons.length === 0 && !showNewCouponModal) {
    return (
      <AdminEmptyState
        title="No coupons yet"
        description="Create a code to offer a discount."
        actionLabel="+ New coupon"
        onAction={handleNewCoupon}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3.5 lg:min-h-[calc(100vh-84px)] lg:flex-row lg:items-stretch">
      {/* Left Column */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
        {/* Filter & Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              aria-label="Search coupon code"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search coupon code"
              className="w-full rounded-xl border border-[#e2ddd0] bg-white px-3.5 py-1.5 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none sm:w-[210px]"
            />

            <div className="relative">
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white py-1.5 pr-7 pl-3.5 text-[11.5px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              >
                <option value="All">Status</option>
                <option value="Active">Active</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Expired">Expired</option>
              </select>
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[9px] text-[#5a6554]">
                ▾
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNewCoupon}
            className="rounded-full bg-[#414c3c] px-4.5 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
          >
            + New coupon
          </button>
        </div>

        {toast ? (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-xl border border-[#c7d3bf] bg-[#f1f5ef] px-4 py-1.5 text-[12px] text-[#414c3c]"
          >
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-[11px] font-medium underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Coupons Table Card */}
        <section
          aria-label="Coupons list"
          className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                  <th className="pb-2 pl-2 font-medium">Code</th>
                  <th className="pb-2 font-medium">Discount</th>
                  <th className="pb-2 font-medium">Who can use</th>
                  <th className="pb-2 font-medium">Valid</th>
                  <th className="pb-2 font-medium">Used</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {filteredCoupons.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[13px] text-[#7b7b7b]">
                      No coupons match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredCoupons.map((c) => {
                    const isSelected = selectedId === c.id;
                    return (
                      <tr
                        key={c.id}
                        onClick={() => handleSelect(c)}
                        className={`cursor-pointer transition ${
                          isSelected ? "bg-[#f4f6f0]" : "hover:bg-[#fcfaf6]"
                        }`}
                      >
                        <td className="py-3 pl-2 font-semibold text-[#1a1818]">{c.code}</td>
                        <td className="py-3 text-[#1a1818] tabular-nums">
                          {formatDiscountSummary(c)}
                        </td>
                        <td className="py-3 text-[#5a6554]">{c.whoCanUse}</td>
                        <td className="py-3 text-[#7b7b7b]">{c.validLabel}</td>
                        <td className="py-3 text-[#1a1818] tabular-nums">
                          {c.usedCount} of {c.totalUsesLimit === "No limit" ? "—" : c.totalUsesLimit}
                        </td>
                        <td className="py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${couponStatusClass(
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

          <div className="mt-2 border-t border-[#ebe0c9]/70 pt-2">
            <p className="text-[11px] text-[#7b7b7b]">
              Showing {filteredCoupons.length} of {coupons.length} coupons
            </p>
          </div>
        </section>

        {/* Messages Customers See at Checkout */}
        <section
          aria-label="Checkout validation messages"
          className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5"
        >
          <h2 className="text-[14px] font-semibold text-[#1a1818]">
            Messages customers see at checkout
          </h2>

          <div className="mt-2 divide-y divide-[#ebe0c9]/70 text-[12px]">
            {CHECKOUT_MESSAGES.map((m) => (
              <div key={m.label} className="grid grid-cols-[120px_1fr] items-center py-2">
                <span className="font-medium text-[#1a1818]">{m.label}</span>
                <span className="text-[#5a6554]">{m.text}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom Rule Banner */}
        <section
          aria-label="Coupon rules"
          className="rounded-[16px] bg-[#f0efe8] px-5 py-3"
        >
          <p className="text-[12px] font-medium text-[#1a1818]">
            One coupon per checkout. Coupons cannot be combined.
          </p>
          <p className="mt-0.5 text-[11px] text-[#7b7b7b]">
            Changes are logged and never alter paid subscriptions.
          </p>
        </section>
      </div>

      {/* Right Column: Edit Coupon Drawer */}
      <aside
        aria-label="Edit coupon"
        className="flex w-full shrink-0 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4 lg:w-[380px] xl:w-[420px]"
      >
        <div className="space-y-2">
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#1a1818]">Edit coupon</h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${couponStatusClass(
                draft.status,
              )}`}
            >
              {draft.status}
            </span>
          </div>

          {/* Code */}
          <div>
            <label htmlFor="cp-code" className="block text-[10.5px] text-[#7b7b7b]">
              Code
            </label>
            <input
              id="cp-code"
              type="text"
              value={draft.code}
              onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })}
              className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] font-medium text-[#1a1818] uppercase focus:border-[#414c3c] focus:outline-none"
            />
          </div>

          {/* Discount Type Toggle */}
          <div>
            <p className="text-[10.5px] text-[#7b7b7b]">Discount type</p>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {(["Fixed amount", "Percentage"] as const).map((type) => {
                const active = draft.discountType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setDraft({ ...draft, discountType: type })}
                    className={`rounded-full py-1.5 text-[11px] font-medium transition ${
                      active
                        ? "bg-[#414c3c] text-white"
                        : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Value + Maximum discount */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="cp-val" className="block text-[10.5px] text-[#7b7b7b]">
                Value
              </label>
              <input
                id="cp-val"
                type="text"
                inputMode="numeric"
                value={
                  draft.discountType === "Fixed amount"
                    ? `₹${Math.round(draft.valueNum / 100)}`
                    : `${draft.valueNum}%`
                }
                onChange={(e) => {
                  const num = Number.parseInt(e.target.value.replace(/[^0-9]/g, ""), 10) || 0;
                  setDraft({
                    ...draft,
                    valueNum: draft.discountType === "Fixed amount" ? num * 100 : Math.min(100, num),
                  });
                }}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cp-max" className="block text-[10.5px] text-[#7b7b7b]">
                Maximum discount
              </label>
              <input
                id="cp-max"
                type="text"
                inputMode="numeric"
                value={`₹${Math.round(draft.maxDiscountPaise / 100)}`}
                onChange={(e) => {
                  const num = Number.parseInt(e.target.value.replace(/[^0-9]/g, ""), 10) || 0;
                  setDraft({ ...draft, maxDiscountPaise: num * 100 });
                }}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
              />
            </div>
          </div>

          {/* Minimum order */}
          <div>
            <label htmlFor="cp-min" className="block text-[10.5px] text-[#7b7b7b]">
              Minimum order
            </label>
            <input
              id="cp-min"
              type="text"
              value={draft.minimumOrder}
              onChange={(e) => setDraft({ ...draft, minimumOrder: e.target.value })}
              className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>

          {/* Start date + End date */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="cp-start" className="block text-[10.5px] text-[#7b7b7b]">
                Start date
              </label>
              <input
                id="cp-start"
                type="text"
                value={draft.startDate}
                onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cp-end" className="block text-[10.5px] text-[#7b7b7b]">
                End date
              </label>
              <input
                id="cp-end"
                type="text"
                value={draft.endDate}
                onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
              />
            </div>
          </div>

          {/* Total uses + Uses per customer */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="cp-tot" className="block text-[10.5px] text-[#7b7b7b]">
                Total uses
              </label>
              <input
                id="cp-tot"
                type="text"
                value={draft.totalUsesLimit}
                onChange={(e) => setDraft({ ...draft, totalUsesLimit: e.target.value })}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cp-per" className="block text-[10.5px] text-[#7b7b7b]">
                Uses per customer
              </label>
              <input
                id="cp-per"
                type="number"
                value={draft.usesPerCustomer}
                onChange={(e) =>
                  setDraft({ ...draft, usesPerCustomer: Number(e.target.value) || 1 })
                }
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
              />
            </div>
          </div>

          {/* Customer eligibility */}
          <div>
            <label htmlFor="cp-cust" className="block text-[10.5px] text-[#7b7b7b]">
              Customer eligibility
            </label>
            <input
              id="cp-cust"
              type="text"
              value={draft.customerEligibility}
              onChange={(e) => setDraft({ ...draft, customerEligibility: e.target.value })}
              className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            />
          </div>

          {/* Plan eligibility */}
          <div>
            <label htmlFor="cp-plan" className="block text-[10.5px] text-[#7b7b7b]">
              Plan eligibility
            </label>
            <input
              id="cp-plan"
              type="text"
              value={draft.planEligibility}
              onChange={(e) => setDraft({ ...draft, planEligibility: e.target.value })}
              className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            />
          </div>

          {/* Preview Card */}
          <div>
            <p className="text-[10.5px] text-[#7b7b7b]">Preview</p>
            <div className="mt-1 rounded-xl bg-[#e2e573] px-3.5 py-2">
              <p className="text-[12px] font-semibold text-[#1a1818]">{draft.code}</p>
              <p className="text-[11px] text-[#1a1818]/90">{previewHeadline}</p>
            </div>
          </div>

          {/* Reason for change */}
          <div>
            <label htmlFor="cp-reason" className="block text-[10.5px] text-[#7b7b7b]">
              Reason for change
            </label>
            <input
              id="cp-reason"
              type="text"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Add a reason for the audit log"
              className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
            {errorMsg ? (
              <p role="alert" className="mt-1 text-[10.5px] font-medium text-[#dc2626]">
                {errorMsg}
              </p>
            ) : null}
          </div>
        </div>

        {/* Bottom Action Buttons */}
        <div className="mt-2.5 space-y-1.5">
          <button
            type="button"
            onClick={handleSaveChanges}
            className="w-full rounded-full bg-[#414c3c] py-2 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
          >
            Save changes
          </button>
          <button
            type="button"
            onClick={() => setShowDeactivateModal(true)}
            className="w-full rounded-full border border-[#dc2626] bg-white py-2 text-[12px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2]"
          >
            Deactivate coupon
          </button>
        </div>
      </aside>

      {/* Popup - Deactivate coupon */}
      <ConfirmModal
        open={showDeactivateModal}
        title={`Deactivate ${draft.code}?`}
        description="Customers can no longer apply it. Orders already paid are not affected."
        cancelLabel="Cancel"
        confirmLabel="Deactivate"
        variant="danger"
        onCancel={() => setShowDeactivateModal(false)}
        onConfirm={() => {
          handleDeactivate();
          setShowDeactivateModal(false);
        }}
      />

      {/* Popup - New coupon */}
      <FormModal
        open={showNewCouponModal}
        title="New coupon"
        cancelLabel="Cancel"
        submitLabel="Create coupon"
        onCancel={() => {
          setShowNewCouponModal(false);
          setNewCouponError(null);
        }}
        onSubmit={handleCreateCouponSubmit}
      >
        <div>
          <label htmlFor="nc-code" className="block text-[11px] text-[#7b7b7b]">
            Code *
          </label>
          <input
            id="nc-code"
            type="text"
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="For example, NEWYEAR"
            className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="nc-type" className="block text-[11px] text-[#7b7b7b]">
              Discount type *
            </label>
            <select
              id="nc-type"
              value={newType}
              onChange={(e) =>
                setNewType(e.target.value === "Percentage" ? "Percentage" : "Fixed amount")
              }
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] bg-white px-3 py-2 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="Fixed amount">Fixed amount</option>
              <option value="Percentage">Percentage</option>
            </select>
          </div>
          <div>
            <label htmlFor="nc-val" className="block text-[11px] text-[#7b7b7b]">
              Value *
            </label>
            <input
              id="nc-val"
              type="text"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              placeholder={newType === "Fixed amount" ? "₹" : "%"}
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="nc-min" className="block text-[11px] text-[#7b7b7b]">
              Minimum order
            </label>
            <input
              id="nc-min"
              type="text"
              value={newMinOrder}
              onChange={(e) => setNewMinOrder(e.target.value)}
              placeholder="₹"
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="nc-max" className="block text-[11px] text-[#7b7b7b]">
              Maximum discount
            </label>
            <input
              id="nc-max"
              type="text"
              value={newMaxDiscount}
              onChange={(e) => setNewMaxDiscount(e.target.value)}
              placeholder="₹"
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="nc-start" className="block text-[11px] text-[#7b7b7b]">
              Start date *
            </label>
            <input
              id="nc-start"
              type="text"
              value={newStartDate}
              onChange={(e) => setNewStartDate(e.target.value)}
              placeholder="Select"
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="nc-end" className="block text-[11px] text-[#7b7b7b]">
              End date *
            </label>
            <input
              id="nc-end"
              type="text"
              value={newEndDate}
              onChange={(e) => setNewEndDate(e.target.value)}
              placeholder="Select"
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="nc-total" className="block text-[11px] text-[#7b7b7b]">
              Total uses
            </label>
            <input
              id="nc-total"
              type="text"
              value={newTotalUses}
              onChange={(e) => setNewTotalUses(e.target.value)}
              placeholder="No limit"
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="nc-per-cust" className="block text-[11px] text-[#7b7b7b]">
              Uses per customer
            </label>
            <input
              id="nc-per-cust"
              type="text"
              value={newUsesPerCustomer}
              onChange={(e) => setNewUsesPerCustomer(e.target.value)}
              placeholder="1"
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="nc-who" className="block text-[11px] text-[#7b7b7b]">
              Who can use it
            </label>
            <select
              id="nc-who"
              value={newWhoCanUse}
              onChange={(e) => setNewWhoCanUse(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] bg-white px-3 py-2 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="All customers">All customers</option>
              <option value="New customers only">New customers only</option>
              <option value="Renewals only">Renewals only</option>
            </select>
          </div>
          <div>
            <label htmlFor="nc-plans" className="block text-[11px] text-[#7b7b7b]">
              Plans
            </label>
            <select
              id="nc-plans"
              value={newPlans}
              onChange={(e) => setNewPlans(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] bg-white px-3 py-2 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="All plans">All plans</option>
              <option value="Monthly and Quarterly">Monthly and Quarterly</option>
              <option value="Monthly only">Monthly only</option>
            </select>
          </div>
        </div>

        {newCouponError ? (
          <p className="text-[11px] font-medium text-[#dc2626]">{newCouponError}</p>
        ) : null}
      </FormModal>
    </div>
  );
}
