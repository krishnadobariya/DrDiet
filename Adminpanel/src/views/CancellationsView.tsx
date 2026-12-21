"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import { AdminErrorState } from "@/components/AdminErrorState";
import { useAdminShell } from "@/components/AdminOutletContext";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { CancellationRequestDto, RequestStatus } from "@/services/cancellations.service";

function formatInr(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${new Intl.NumberFormat("en-IN").format(rupees)}`;
}

function getBaseEligiblePaise(req: CancellationRequestDto): number {
  return req.eligibleUnusedValuePaise;
}

function getNetCreditPaise(
  eligiblePaise: number,
  feePaise: number,
  feeWaived: boolean,
): number {
  const fee = feeWaived ? 0 : feePaise;
  return Math.max(0, eligiblePaise - fee);
}

interface CancellationsViewProps {
  initialRequests: CancellationRequestDto[];
}

export function CancellationsView({ initialRequests }: CancellationsViewProps) {
  const { selectedOutletId, refreshShellMeta } = useAdminShell();
  const [requests, setRequests] = useState<CancellationRequestDto[]>(initialRequests);
  const [activeTab, setActiveTab] = useState<RequestStatus>("pending");
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialRequests.find((r) => r.status === "pending")?.id ?? initialRequests[0]?.id ?? null,
  );
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [waiveFee, setWaiveFee] = useState(false);
  const [adjustValue, setAdjustValue] = useState(false);
  const [adjustedInput, setAdjustedInput] = useState("");
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<"approve" | "reject" | null>(null);
  const isFirstRender = useRef(true);

  const fetchRequests = useCallback(async (outletId: string, showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const query =
        outletId && outletId !== "all" ? `?outletId=${encodeURIComponent(outletId)}` : "";
      const res = await fetch(`/api/cancellations${query}`, { cache: "no-store" });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error ?? "Failed to load cancellation requests");
      }
      const json = (await res.json()) as { requests: CancellationRequestDto[] };
      setRequests(json.requests);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load cancellation requests");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      if (selectedOutletId === "all") return;
    }
    void fetchRequests(selectedOutletId, true);
  }, [selectedOutletId, fetchRequests]);

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null = null;
    try {
      const supabase = createSupabaseBrowserClient();
      const handleRealtime = () => {
        void fetchRequests(selectedOutletId, false);
        void refreshShellMeta();
      };
      channel = supabase
        .channel("admin-cancellations-live")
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
  }, [selectedOutletId, fetchRequests, refreshShellMeta]);

  const counts = useMemo(() => {
    return {
      pending: requests.filter((r) => r.status === "pending").length,
      approved: requests.filter((r) => r.status === "approved").length,
      rejected: requests.filter((r) => r.status === "rejected").length,
    };
  }, [requests]);

  const filteredRequests = useMemo(
    () => requests.filter((r) => r.status === activeTab),
    [requests, activeTab],
  );

  const selectedRequest = useMemo(() => {
    if (filteredRequests.length === 0) return null;
    return filteredRequests.find((r) => r.id === selectedId) ?? filteredRequests[0] ?? null;
  }, [filteredRequests, selectedId]);

  const resetDecisionForm = (req: CancellationRequestDto | null) => {
    setWaiveFee(false);
    setAdjustValue(false);
    setAdjustedInput(req ? String(Math.round(getBaseEligiblePaise(req) / 100)) : "");
    setReason("");
    setErrorMsg(null);
    setModalError(null);
  };

  const handleSelectTab = (tab: RequestStatus) => {
    setActiveTab(tab);
    const firstInTab = requests.find((r) => r.status === tab) ?? null;
    setSelectedId(firstInTab?.id ?? null);
    resetDecisionForm(firstInTab);
  };

  const handleSelectRequest = (req: CancellationRequestDto) => {
    setSelectedId(req.id);
    resetDecisionForm(req);
  };

  const baseEligiblePaise = selectedRequest ? getBaseEligiblePaise(selectedRequest) : 0;
  const parsedAdjustedRupees = Number(adjustedInput.replace(/[^0-9]/g, ""));
  const effectiveEligiblePaise =
    adjustValue && !Number.isNaN(parsedAdjustedRupees) && adjustedInput.trim() !== ""
      ? parsedAdjustedRupees * 100
      : baseEligiblePaise;
  const effectiveCreditPaise = selectedRequest
    ? getNetCreditPaise(effectiveEligiblePaise, selectedRequest.cancellationFeePaise, waiveFee)
    : 0;

  const openApproveModal = () => {
    if (!selectedRequest) return;
    if ((waiveFee || adjustValue) && reason.trim().length === 0) {
      setErrorMsg("Please add a reason when waiving the fee or adjusting the eligible value.");
      return;
    }
    setErrorMsg(null);
    setConfirmModal("approve");
  };

  const openRejectModal = () => {
    if (!selectedRequest) return;
    setErrorMsg(null);
    setModalError(null);
    setConfirmModal("reject");
  };

  const executeApprove = async () => {
    if (!selectedRequest || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/cancellations/${selectedRequest.id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approve",
          waiveFee,
          adjustedEligiblePaise: adjustValue ? effectiveEligiblePaise : null,
          reason: reason.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error ?? "Failed to approve cancellation");
      }

      setConfirmModal(null);
      resetDecisionForm(null);
      showAdminToast(
        `Approved · Credited ${formatInr(effectiveCreditPaise)} to ${selectedRequest.customerName}'s wallet.`,
        "success",
      );
      await Promise.all([fetchRequests(selectedOutletId, false), refreshShellMeta()]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to approve cancellation";
      setErrorMsg(msg);
      showAdminToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const executeReject = async () => {
    if (!selectedRequest || submitting) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setModalError("Please provide a reason for rejecting this request.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/cancellations/${selectedRequest.id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reject",
          waiveFee: false,
          adjustedEligiblePaise: null,
          reason: trimmed,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error ?? "Failed to reject cancellation");
      }

      setConfirmModal(null);
      setModalError(null);
      resetDecisionForm(null);
      showAdminToast(
        `Rejected ${selectedRequest.displayCode} · ${selectedRequest.customerName}'s subscription remains active.`,
        "info",
      );
      await Promise.all([fetchRequests(selectedOutletId, false), refreshShellMeta()]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to reject cancellation";
      setModalError(msg);
      showAdminToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loadError && requests.length === 0) {
    return (
      <AdminErrorState
        title="Unable to load cancellation approvals"
        description={loadError}
        onRetry={() => void fetchRequests(selectedOutletId, true)}
      />
    );
  }

  return (
    <div className="w-full space-y-3">
      {loadError ? (
        <div className="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-2 text-[12px] text-[#b91c1c]">
          {loadError}
        </div>
      ) : null}

      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-start">
        {/* Left Column: Tabs + Request Queue */}
        <section aria-label="Cancellation queue" className="w-full shrink-0 space-y-2.5 lg:w-[270px]">
          <div className="inline-flex w-full rounded-full border border-[#ebe0c9] bg-white p-1">
            {(
              [
                { key: "pending", label: `Pending ${counts.pending}` },
                { key: "approved", label: `Approved ${counts.approved}` },
                { key: "rejected", label: `Rejected ${counts.rejected}` },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleSelectTab(tab.key)}
                  className={`flex-1 cursor-pointer rounded-full px-2.5 py-1.5 text-[11.5px] font-medium transition ${
                    active
                      ? "bg-[#414c3c] text-white"
                      : "text-[#5a6554] hover:bg-[#f8f4ec] hover:text-[#1a1818]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className={`space-y-2 transition-opacity ${loading ? "opacity-60" : "opacity-100"}`}>
            {filteredRequests.length === 0 ? (
              <AdminEmptyState
                title={
                  activeTab === "pending"
                    ? "No pending cancellation requests"
                    : activeTab === "approved"
                      ? "No approved cancellations"
                      : "No rejected cancellations"
                }
                description={
                  activeTab === "pending"
                    ? "All customer cancellation requests have been reviewed."
                    : "Decisions you make will appear here."
                }
              />
            ) : (
              filteredRequests.map((req) => {
                const isSelected = selectedRequest?.id === req.id;
                const previewPaise =
                  req.status === "pending"
                    ? getNetCreditPaise(getBaseEligiblePaise(req), req.cancellationFeePaise, false)
                    : (req.decision?.creditedPaise ?? 0);

                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => handleSelectRequest(req)}
                    className={`w-full cursor-pointer rounded-[16px] border px-4 py-3 text-left transition ${
                      isSelected
                        ? "border-[#1a1818] bg-white shadow-xs"
                        : "border-[#ebe0c9] bg-white/85 hover:border-[#414c3c]/50 hover:bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[13.5px] font-semibold text-[#1a1818]">
                        {req.customerName}
                      </span>
                      <span className="text-[13.5px] font-semibold text-[#1a1818] tabular-nums">
                        {formatInr(previewPaise)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11.5px] text-[#5a6554]">
                      {req.planName} · {req.meals.eligibleUnused} meal
                      {req.meals.eligibleUnused === 1 ? "" : "s"} unused
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-[#8d887e]">
                      Requested {req.requestedAt}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right Column: Detail & Decision Workspace */}
        <section
          aria-label="Cancellation request details"
          className="min-w-0 flex-1 space-y-3.5"
        >
          {!selectedRequest ? (
            <div className="rounded-[18px] border border-[#ebe0c9] bg-white p-8 text-center text-[13px] text-[#7b7b7b]">
              Select a cancellation request from the queue to inspect meal eligibility and issue a
              decision.
            </div>
          ) : (
            <>
              {/* Customer & Request Header Card */}
              <div className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[19px] leading-[24px] font-semibold text-[#1a1818]">
                      {selectedRequest.customerName}
                    </h2>
                    <p className="mt-0.5 text-[12px] text-[#7b7b7b]">
                      {selectedRequest.phone} · {selectedRequest.email} · Request{" "}
                      {selectedRequest.displayCode}
                    </p>
                    <p className="mt-1 text-[12px] font-medium text-[#1a1818]">
                      {selectedRequest.planName} Plan · {selectedRequest.goal} ·{" "}
                      {selectedRequest.dateRange} ·{" "}
                      {formatInr(selectedRequest.ratePerMealPaise)} per meal
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#5a6554]">
                      Customer reason: {selectedRequest.customerReason}
                    </p>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      selectedRequest.status === "pending"
                        ? "bg-[#fef3c7] text-[#b45309]"
                        : selectedRequest.status === "approved"
                          ? "bg-[#dcfce7] text-[#166534]"
                          : "bg-[#fee2e2] text-[#b91c1c]"
                    }`}
                  >
                    {selectedRequest.status === "pending"
                      ? "Pending Admin Approval"
                      : selectedRequest.status === "approved"
                        ? "Approved"
                        : "Rejected"}
                  </span>
                </div>
              </div>

              {/* Meal State Breakdown */}
              <div className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
                <h3 className="text-[14.5px] font-semibold text-[#1a1818]">
                  Meal state breakdown
                </h3>
                <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {(
                    [
                      { label: "Consumed", value: selectedRequest.meals.consumed, highlight: false },
                      {
                        label: "Locked or prepared",
                        value: selectedRequest.meals.lockedOrPrepared,
                        highlight: false,
                      },
                      {
                        label: "Dispatched",
                        value: selectedRequest.meals.dispatched,
                        highlight: false,
                      },
                      {
                        label: "Eligible unused",
                        value: selectedRequest.meals.eligibleUnused,
                        highlight: true,
                      },
                      {
                        label: "Purchased",
                        value: selectedRequest.meals.purchased,
                        highlight: false,
                      },
                    ] as const
                  ).map((metric) => (
                    <div
                      key={metric.label}
                      className={`rounded-xl px-3.5 py-2.5 ${
                        metric.highlight ? "bg-[#f1f5ef]" : "bg-[#f8f4ec]"
                      }`}
                    >
                      <p className="text-[11px] font-medium text-[#7b7b7b]">{metric.label}</p>
                      <p className="mt-1 text-[20px] leading-[24px] font-semibold text-[#1a1818] tabular-nums">
                        {metric.value}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-[#7b7b7b]">{selectedRequest.cutoffNote}</p>
              </div>

              {/* Wallet Credit & History Row */}
              <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
                {/* Wallet Credit Card */}
                <div className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
                  <h3 className="text-[14.5px] font-semibold text-[#1a1818]">Wallet credit</h3>
                  <div className="mt-3 space-y-2 text-[12.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#5a6554]">
                        {adjustValue
                          ? "Adjusted eligible value"
                          : `Eligible value (${selectedRequest.meals.eligibleUnused} × ${Math.round(
                              selectedRequest.ratePerMealPaise / 100,
                            )})`}
                      </span>
                      <span className="font-medium text-[#1a1818] tabular-nums">
                        {selectedRequest.status === "pending"
                          ? formatInr(effectiveEligiblePaise)
                          : formatInr(baseEligiblePaise)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#5a6554]">Cancellation fee</span>
                      <span
                        className={`font-medium tabular-nums ${
                          (selectedRequest.status === "pending"
                            ? waiveFee
                            : selectedRequest.decision?.feeWaived)
                            ? "text-[#5a6554]"
                            : "text-[#dc2626]"
                        }`}
                      >
                        {(
                          selectedRequest.status === "pending"
                            ? waiveFee
                            : selectedRequest.decision?.feeWaived
                        )
                          ? "₹0 (waived)"
                          : `- ${formatInr(selectedRequest.cancellationFeePaise)}`}
                      </span>
                    </div>

                    <hr className="my-2 border-[#ebe0c9]" />

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[#1a1818]">
                        Credit to wallet
                      </span>
                      <span className="text-[17px] font-semibold text-[#1a1818] tabular-nums">
                        {selectedRequest.status === "pending"
                          ? formatInr(effectiveCreditPaise)
                          : formatInr(selectedRequest.decision?.creditedPaise ?? 0)}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[10.5px] text-[#8d887e]">
                    Never below ₹0. Credit only, no cash refund.
                  </p>
                </div>

                {/* History Card */}
                <div className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
                  <h3 className="text-[14.5px] font-semibold text-[#1a1818]">History</h3>
                  <div className="mt-3 space-y-2.5 text-[12.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#7b7b7b]">
                        {selectedRequest.history.paymentLabel}
                      </span>
                      <span className="font-medium text-[#1a1818]">
                        {selectedRequest.history.paymentValue}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#7b7b7b]">Auto-renewal</span>
                      <span className="font-medium text-[#1a1818]">
                        {selectedRequest.history.autoRenewal}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#7b7b7b]">Pauses and skips</span>
                      <span className="font-medium text-[#1a1818]">
                        {selectedRequest.history.pausesAndSkips}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#7b7b7b]">Earlier cancellations</span>
                      <span className="font-medium text-[#1a1818]">
                        {selectedRequest.history.earlierCancellations}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Decision Card */}
              <div className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
                <h3 className="text-[14.5px] font-semibold text-[#1a1818]">Decision</h3>

                {selectedRequest.status !== "pending" && selectedRequest.decision ? (
                  <div className="mt-2.5 space-y-1.5 rounded-xl border border-[#ebe0c9] bg-[#fcfaf6] p-3 text-[12px]">
                    <p className="font-medium text-[#1a1818]">
                      {selectedRequest.decision.action === "approved"
                        ? `Approved · Credited ${formatInr(selectedRequest.decision.creditedPaise)} to wallet`
                        : "Rejected · Subscription kept active"}
                    </p>
                    <p className="text-[#5a6554]">
                      Audit note: {selectedRequest.decision.reason}
                    </p>
                    <p className="text-[11px] text-[#8d887e]">
                      Recorded {selectedRequest.decision.decidedAt}
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 space-y-3">
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                      <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#1a1818]">
                        <input
                          type="checkbox"
                          checked={waiveFee}
                          onChange={(e) => {
                            setWaiveFee(e.target.checked);
                            setErrorMsg(null);
                          }}
                          className="h-4 w-4 rounded border-[#c8bfae] accent-[#414c3c]"
                        />
                        <span>
                          Waive the {formatInr(selectedRequest.cancellationFeePaise)} fee
                        </span>
                      </label>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#1a1818]">
                          <input
                            type="checkbox"
                            checked={adjustValue}
                            onChange={(e) => {
                              setAdjustValue(e.target.checked);
                              setErrorMsg(null);
                            }}
                            className="h-4 w-4 rounded border-[#c8bfae] accent-[#414c3c]"
                          />
                          <span>Adjust the eligible value</span>
                        </label>

                        <div className="relative">
                          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[12px] text-[#7b7b7b]">
                            ₹
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label="Adjusted eligible value in INR"
                            disabled={!adjustValue}
                            value={adjustedInput}
                            onChange={(e) => setAdjustedInput(e.target.value)}
                            className={`w-[110px] rounded-lg border py-1 pr-2.5 pl-6 text-[12px] tabular-nums focus:outline-none ${
                              adjustValue
                                ? "border-[#414c3c] bg-white text-[#1a1818]"
                                : "border-[#e2ddd0] bg-[#fcfaf6] text-[#8d887e]"
                            }`}
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="decision-reason"
                        className="block text-[11.5px] font-medium text-[#1a1818]"
                      >
                        Reason (required to reject, waive or adjust)
                      </label>
                      <textarea
                        id="decision-reason"
                        rows={3}
                        value={reason}
                        onChange={(e) => {
                          setReason(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder="Add a note for the audit log"
                        className="mt-1.5 w-full rounded-xl border border-[#d6cfc0] bg-white px-3 py-2.5 text-[12.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
                      />
                      {errorMsg ? (
                        <p role="alert" className="mt-1 text-[11.5px] font-medium text-[#dc2626]">
                          {errorMsg}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
                      <div className="space-y-0.5 text-[10.5px] leading-[14px] text-[#7b7b7b]">
                        <p>
                          Approving stops future deliveries and auto-renewal, posts one wallet
                          credit and notifies the customer.
                        </p>
                        <p>
                          Rejecting keeps the subscription as it is, records the reason and
                          notifies the customer.
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={openRejectModal}
                          className="cursor-pointer rounded-full border border-[#dc2626] bg-white px-4 py-2 text-[12px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2] disabled:opacity-50"
                        >
                          Reject request
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={openApproveModal}
                          className="cursor-pointer rounded-full bg-[#414c3c] px-5 py-2 text-[12px] font-medium text-white transition hover:bg-[#343d30] disabled:opacity-50"
                        >
                          {submitting
                            ? "Processing..."
                            : `Approve and credit ${formatInr(effectiveCreditPaise)}`}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Popup - Approve cancellation */}
      <ConfirmModal
        open={confirmModal === "approve" && Boolean(selectedRequest)}
        title="Approve this cancellation?"
        description={
          selectedRequest
            ? `${formatInr(effectiveCreditPaise)} will be added to ${selectedRequest.customerName}'s wallet (${
                waiveFee
                  ? "₹0 fee waived"
                  : `${formatInr(selectedRequest.cancellationFeePaise)} fee applied on ${formatInr(effectiveEligiblePaise)}`
              }). ${selectedRequest.meals.eligibleUnused} unused meals are cancelled. Meals already locked are still delivered. Auto-renewal turns off.`
            : ""
        }
        cancelLabel="Cancel"
        confirmLabel={submitting ? "Approving..." : "Approve and credit"}
        variant="primary"
        onCancel={() => {
          if (!submitting) setConfirmModal(null);
        }}
        onConfirm={() => void executeApprove()}
      />

      {/* Popup - Reject cancellation */}
      <ConfirmModal
        open={confirmModal === "reject" && Boolean(selectedRequest)}
        title={
          selectedRequest ? `Reject request ${selectedRequest.displayCode}?` : "Reject request?"
        }
        description={
          selectedRequest
            ? `${selectedRequest.customerName}'s plan stays active and nothing is credited. The customer sees your reason.`
            : ""
        }
        requireReason
        reasonLabel="Reason (required)"
        reasonPlaceholder="Tell the customer why"
        reasonValue={reason}
        onReasonChange={(val) => {
          setReason(val);
          if (modalError) setModalError(null);
        }}
        errorMessage={modalError}
        cancelLabel="Cancel"
        confirmLabel={submitting ? "Rejecting..." : "Reject request"}
        variant="danger"
        onCancel={() => {
          if (!submitting) {
            setConfirmModal(null);
            setModalError(null);
          }
        }}
        onConfirm={() => void executeReject()}
      />
    </div>
  );
}
