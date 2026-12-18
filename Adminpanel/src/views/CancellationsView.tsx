"use client";

import React, { useMemo, useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";

type RequestStatus = "pending" | "approved" | "rejected";

interface CancellationRequest {
  id: string;
  customerName: string;
  phone: string;
  email: string;
  planName: string;
  goal: string;
  dateRange: string;
  ratePerMealPaise: number;
  requestedAt: string;
  customerReason: string;
  status: RequestStatus;
  meals: {
    consumed: number;
    lockedOrPrepared: number;
    dispatched: number;
    eligibleUnused: number;
    purchased: number;
  };
  cutoffNote: string;
  history: {
    paymentLabel: string;
    paymentValue: string;
    autoRenewal: string;
    pausesAndSkips: string;
    earlierCancellations: string;
  };
  decision?: {
    action: "approved" | "rejected";
    creditedPaise: number;
    feeWaived: boolean;
    adjustedEligiblePaise?: number;
    reason: string;
    decidedAt: string;
  };
}

const CANCELLATION_FEE_PAISE = 20_000; // ₹200

const INITIAL_REQUESTS: CancellationRequest[] = [
  {
    id: "CR-1042",
    customerName: "Ashish Sharma",
    phone: "+91 98765 43210",
    email: "ashish@drdiet.fit",
    planName: "Monthly",
    goal: "Weight Loss",
    dateRange: "12 Jan – 10 Feb 2027",
    ratePerMealPaise: 24_000,
    requestedAt: "Today, 8:40 AM",
    customerReason: "Moving out of Bangalore",
    status: "pending",
    meals: {
      consumed: 11,
      lockedOrPrepared: 1,
      dispatched: 0,
      eligibleUnused: 10,
      purchased: 22,
    },
    cutoffNote: "Today's lunch is past the 6-hour cut-off, so it is not credited.",
    history: {
      paymentLabel: "Payment 12 Jan",
      paymentValue: "₹5,544 · Paid",
      autoRenewal: "On · next ₹5,344",
      pausesAndSkips: "None",
      earlierCancellations: "None",
    },
  },
  {
    id: "CR-1041",
    customerName: "Neha Rao",
    phone: "+91 98450 21984",
    email: "neha.rao@drdiet.fit",
    planName: "Weekly",
    goal: "Balanced Wellness",
    dateRange: "20 Jan – 27 Jan 2027",
    ratePerMealPaise: 26_000,
    requestedAt: "Yesterday, 7:15 PM",
    customerReason: "Travelling for work for two weeks",
    status: "pending",
    meals: {
      consumed: 7,
      lockedOrPrepared: 1,
      dispatched: 0,
      eligibleUnused: 6,
      purchased: 14,
    },
    cutoffNote: "Tomorrow's breakfast is inside the 6-hour cut-off, so it is not credited.",
    history: {
      paymentLabel: "Payment 20 Jan",
      paymentValue: "₹3,640 · Paid",
      autoRenewal: "Off",
      pausesAndSkips: "1 skip (22 Jan)",
      earlierCancellations: "None",
    },
  },
  {
    id: "CR-1040",
    customerName: "Rahul Menon",
    phone: "+91 99001 77432",
    email: "rahul.m@drdiet.fit",
    planName: "Monthly",
    goal: "High Protein",
    dateRange: "10 Jan – 08 Feb 2027",
    ratePerMealPaise: 23_000,
    requestedAt: "26 Jan, 11:02 AM",
    customerReason: "Doctor advised temporary home-cooked diet",
    status: "pending",
    meals: {
      consumed: 10,
      lockedOrPrepared: 2,
      dispatched: 0,
      eligibleUnused: 18,
      purchased: 30,
    },
    cutoffNote: "Today's lunch and dinner are already prepared, so they are excluded.",
    history: {
      paymentLabel: "Payment 10 Jan",
      paymentValue: "₹6,900 · Paid",
      autoRenewal: "On · next ₹6,900",
      pausesAndSkips: "2 pauses",
      earlierCancellations: "None",
    },
  },
  {
    id: "CR-1039",
    customerName: "Sana Khan",
    phone: "+91 97412 88321",
    email: "sana.khan@drdiet.fit",
    planName: "Weekly",
    goal: "Weight Loss",
    dateRange: "22 Jan – 28 Jan 2027",
    ratePerMealPaise: 26_000,
    requestedAt: "25 Jan, 6:30 PM",
    customerReason: "Switching to a different meal plan",
    status: "pending",
    meals: {
      consumed: 6,
      lockedOrPrepared: 0,
      dispatched: 0,
      eligibleUnused: 1,
      purchased: 7,
    },
    cutoffNote: "All remaining eligible meals are outside the 6-hour cut-off.",
    history: {
      paymentLabel: "Payment 22 Jan",
      paymentValue: "₹1,820 · Paid",
      autoRenewal: "Off",
      pausesAndSkips: "None",
      earlierCancellations: "None",
    },
  },
];

function formatInr(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString("en-IN")}`;
}

function parseRupeesToPaise(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, "");
  if (!cleaned) return 0;
  return Number.parseInt(cleaned, 10) * 100;
}

function computeCreditPaise(eligiblePaise: number, waiveFee: boolean): number {
  const fee = waiveFee ? 0 : CANCELLATION_FEE_PAISE;
  return Math.max(0, eligiblePaise - fee);
}

export function CancellationsView() {
  const [requests, setRequests] = useState<CancellationRequest[]>(INITIAL_REQUESTS);
  const [activeTab, setActiveTab] = useState<RequestStatus>("pending");
  const [selectedId, setSelectedId] = useState<string>(INITIAL_REQUESTS[0]?.id ?? "");

  // Decision form state
  const [waiveFee, setWaiveFee] = useState<boolean>(false);
  const [adjustValue, setAdjustValue] = useState<boolean>(false);
  const [adjustedInput, setAdjustedInput] = useState<string>("2,400");
  const [reason, setReason] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<"approve" | "reject" | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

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
    const match = filteredRequests.find((r) => r.id === selectedId);
    return match ?? filteredRequests[0] ?? null;
  }, [filteredRequests, selectedId]);

  const resetDecisionForm = (req: CancellationRequest | null) => {
    setWaiveFee(false);
    setAdjustValue(false);
    const baseRupees = req
      ? Math.round((req.meals.eligibleUnused * req.ratePerMealPaise) / 100)
      : 0;
    setAdjustedInput(baseRupees.toLocaleString("en-IN"));
    setReason("");
    setErrorMsg(null);
  };

  const handleSelectRequest = (req: CancellationRequest) => {
    setSelectedId(req.id);
    setBannerMsg(null);
    resetDecisionForm(req);
  };

  const handleSwitchTab = (tab: RequestStatus) => {
    setActiveTab(tab);
    setBannerMsg(null);
    const firstInTab = requests.find((r) => r.status === tab) ?? null;
    if (firstInTab) {
      setSelectedId(firstInTab.id);
    }
    resetDecisionForm(firstInTab);
  };

  const baseEligiblePaise = selectedRequest
    ? selectedRequest.meals.eligibleUnused * selectedRequest.ratePerMealPaise
    : 0;

  const effectiveEligiblePaise = adjustValue
    ? parseRupeesToPaise(adjustedInput)
    : baseEligiblePaise;

  const effectiveCreditPaise = computeCreditPaise(effectiveEligiblePaise, waiveFee);

  const openApproveModal = () => {
    if (!selectedRequest) return;
    if ((waiveFee || adjustValue) && reason.trim().length === 0) {
      setErrorMsg("Please add a reason for waiving the fee or adjusting the eligible value.");
      return;
    }
    setModalError(null);
    setConfirmModal("approve");
  };

  const openRejectModal = () => {
    if (!selectedRequest) return;
    setModalError(null);
    setConfirmModal("reject");
  };

  const executeApprove = () => {
    if (!selectedRequest) return;
    const decidedCredit = effectiveCreditPaise;
    const nextPending = requests.find(
      (r) => r.status === "pending" && r.id !== selectedRequest.id,
    );

    setRequests((prev) =>
      prev.map((r) =>
        r.id === selectedRequest.id
          ? {
              ...r,
              status: "approved",
              decision: {
                action: "approved",
                creditedPaise: decidedCredit,
                feeWaived: waiveFee,
                adjustedEligiblePaise: adjustValue ? effectiveEligiblePaise : undefined,
                reason: reason.trim() || "Standard cancellation approved",
                decidedAt: "Just now",
              },
            }
          : r,
      ),
    );

    setConfirmModal(null);
    showAdminToast(
      "Cancellation approved",
      `${formatInr(decidedCredit)} added to ${selectedRequest.customerName}'s wallet.`,
    );
    setBannerMsg(
      `Approved ${selectedRequest.id} (${selectedRequest.customerName}) and credited ${formatInr(decidedCredit)} to wallet.`,
    );
    setErrorMsg(null);
    if (nextPending) {
      setSelectedId(nextPending.id);
      resetDecisionForm(nextPending);
    } else {
      resetDecisionForm(null);
    }
  };

  const executeReject = () => {
    if (!selectedRequest) return;
    if (reason.trim().length === 0) {
      setModalError("A reason is required to reject a cancellation request.");
      return;
    }

    const nextPending = requests.find(
      (r) => r.status === "pending" && r.id !== selectedRequest.id,
    );

    setRequests((prev) =>
      prev.map((r) =>
        r.id === selectedRequest.id
          ? {
              ...r,
              status: "rejected",
              decision: {
                action: "rejected",
                creditedPaise: 0,
                feeWaived: false,
                reason: reason.trim(),
                decidedAt: "Just now",
              },
            }
          : r,
      ),
    );

    setConfirmModal(null);
    setModalError(null);
    showAdminToast(
      "Request rejected",
      "The plan stays active. The customer is told why.",
    );
    setBannerMsg(
      `Rejected ${selectedRequest.id} (${selectedRequest.customerName}). Subscription remains active.`,
    );
    setErrorMsg(null);
    if (nextPending) {
      setSelectedId(nextPending.id);
      resetDecisionForm(nextPending);
    } else {
      resetDecisionForm(null);
    }
  };

  if (requests.length === 0) {
    return (
      <AdminEmptyState
        title="No requests waiting"
        description="New cancellation requests appear here."
      />
    );
  }

  return (
    <div className="space-y-2.5">
      {bannerMsg ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#c7d3bf] bg-[#f1f5ef] px-4 py-2 text-[12.5px] text-[#414c3c]"
        >
          <span>{bannerMsg}</span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="text-[11.5px] font-medium underline hover:opacity-80"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
        {/* Left Column: Queue & Filter Tabs */}
        <section
          aria-label="Cancellation requests queue"
          className="w-full shrink-0 rounded-[18px] border border-[#ebe0c9] bg-white p-4 lg:w-[330px] xl:w-[350px]"
        >
          {/* Filter Pills */}
          <div role="tablist" aria-label="Request status filter" className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "pending", label: `Pending ${counts.pending}` },
                {
                  key: "approved",
                  label: counts.approved > 0 ? `Approved ${counts.approved}` : "Approved",
                },
                {
                  key: "rejected",
                  label: counts.rejected > 0 ? `Rejected ${counts.rejected}` : "Rejected",
                },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSwitchTab(tab.key)}
                  className={`rounded-full px-3 py-1 text-[11.5px] font-medium transition ${
                    active
                      ? "bg-[#414c3c] text-white"
                      : "bg-[#f6f1e6] text-[#414c3c] hover:bg-[#ede5d4]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Request List */}
          <div className="mt-3.5 space-y-2.5">
            {filteredRequests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#d6cfc0] bg-[#fcfaf6] p-5 text-center text-[12.5px] text-[#7b7b7b]">
                No {activeTab} cancellation requests.
              </div>
            ) : (
              filteredRequests.map((req) => {
                const isSelected = selectedRequest?.id === req.id;
                const defaultCredit = computeCreditPaise(
                  req.meals.eligibleUnused * req.ratePerMealPaise,
                  false,
                );
                const displayAmount =
                  req.status === "approved" && req.decision
                    ? formatInr(req.decision.creditedPaise)
                    : req.status === "rejected"
                      ? "₹0"
                      : formatInr(defaultCredit);

                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => handleSelectRequest(req)}
                    className={`w-full rounded-xl border px-3.5 py-3 text-left transition ${
                      isSelected
                        ? "border-[#414c3c] bg-[#f4f6f0]"
                        : "border-[#ebe0c9] bg-white hover:border-[#c8bfae]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[13.5px] font-medium text-[#1a1818]">
                        {req.customerName}
                      </span>
                      <span className="text-[13.5px] font-semibold text-[#1a1818] tabular-nums">
                        {displayAmount}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-[#7b7b7b]">
                      {req.planName} · {req.meals.eligibleUnused}{" "}
                      {req.meals.eligibleUnused === 1 ? "meal" : "meals"} unused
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
                      {selectedRequest.id}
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
                          : formatInr(
                              selectedRequest.decision?.adjustedEligiblePaise ?? baseEligiblePaise,
                            )}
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
                          : "- ₹200"}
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
                        <span>Waive the ₹200 fee</span>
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
                          onClick={openRejectModal}
                          className="rounded-full border border-[#dc2626] bg-white px-4 py-2 text-[12px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2]"
                        >
                          Reject request
                        </button>
                        <button
                          type="button"
                          onClick={openApproveModal}
                          className="rounded-full bg-[#414c3c] px-5 py-2 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
                        >
                          Approve and credit {formatInr(effectiveCreditPaise)}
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
                waiveFee ? "₹0 fee waived" : `₹200 becomes ${formatInr(effectiveEligiblePaise)}`
              }). ${selectedRequest.meals.eligibleUnused} unused meals are cancelled. Meals already locked are still delivered. Auto-renewal turns off.`
            : ""
        }
        cancelLabel="Cancel"
        confirmLabel="Approve and credit"
        variant="primary"
        onCancel={() => setConfirmModal(null)}
        onConfirm={executeApprove}
      />

      {/* Popup - Reject cancellation */}
      <ConfirmModal
        open={confirmModal === "reject" && Boolean(selectedRequest)}
        title={selectedRequest ? `Reject request ${selectedRequest.id}?` : "Reject request?"}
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
        confirmLabel="Reject request"
        variant="danger"
        onCancel={() => {
          setConfirmModal(null);
          setModalError(null);
        }}
        onConfirm={executeReject}
      />
    </div>
  );
}
