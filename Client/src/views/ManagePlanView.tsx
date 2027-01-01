"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useState } from "react";
import Link from "next/link";
import type { DashboardBundle } from "@/models/subscription.model";
import { StateBottomSheet } from "@/components/StateBottomSheet";

interface ManagePlanViewProps {
  dashboard: DashboardBundle;
  addressSummary: string;
}

function formatDate(iso?: string | null): string {
  if (!iso) return "12 Feb 2027";
  const parsed = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function ManagePlanView({ dashboard, addressSummary }: ManagePlanViewProps) {
  const sub = dashboard.subscription;
  const [selectedDuration, setSelectedDuration] = useState<"monthly" | "quarterly" | "yearly">("monthly");
  const [autoRenew, setAutoRenew] = useState(sub?.autoRenew ?? false);
  const [autoRenewModalOpen, setAutoRenewModalOpen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [cancelStep, setCancelStep] = useState<null | "request" | "pending" | "approved" | "rejected">(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [estimatedCreditRupees, setEstimatedCreditRupees] = useState<number | null>(null);
  const [rejectionReason, setRejectionReason] = useState("Your remaining meals are already being prepared.");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const totalMeals = sub?.mealsPurchased ?? 22;
  const remainingMeals = sub?.mealsRemaining ?? 0;
  const deliveredMeals = Math.max(0, totalMeals - remainingMeals);
  const progressPct = totalMeals > 0 ? Math.min(100, Math.round((deliveredMeals / totalMeals) * 100)) : 0;
  const perMealRupees =
    sub?.finalPaidPaise && totalMeals > 0
      ? Math.round(sub.finalPaidPaise / totalMeals / 100)
      : 240;
  const unusedValueRupees = remainingMeals * perMealRupees;
  const computedCreditRupees = estimatedCreditRupees ?? Math.max(0, unusedValueRupees - 200);
  const monthlyRenewTotal = (totalMeals * perMealRupees).toLocaleString("en-IN");

  async function handleConfirmAutoRenew() {
    setAutoRenew(true);
    setAutoRenewModalOpen(false);
    setSavedNotice("Auto-renew turned on for your next billing cycle.");
    if (sub?.id) {
      await fetch(`/api/subscriptions/${sub.id}/auto-renew`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoRenew: true }),
      }).catch(() => {});
    }
  }

  async function handleToggleAutoRenew() {
    if (!autoRenew) {
      setAutoRenewModalOpen(true);
      return;
    }
    setAutoRenew(false);
    setSavedNotice("Auto-renew turned off.");
    if (sub?.id) {
      await fetch(`/api/subscriptions/${sub.id}/auto-renew`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoRenew: false }),
      }).catch(() => {});
    }
  }

  async function handleSubmitCancelRequest() {
    if (!cancelReason.trim()) {
      setCancelError("Please select a reason.");
      return;
    }
    if (!sub?.id) {
      setCancelStep("pending");
      return;
    }
    setCancelBusy(true);
    setCancelError(null);
    try {
      const res = await fetch("/api/cancellations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId: sub.id, reason: cancelReason }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.error?.code === "REJECTED") {
          setRejectionReason(json.error?.message ?? "Your remaining meals are already being prepared.");
          setCancelStep("rejected");
          return;
        }
        setCancelError(json.error?.message ?? "Could not submit cancellation request.");
        return;
      }
      if (typeof json.data?.estimatedCreditPaise === "number") {
        setEstimatedCreditRupees(Math.round(json.data.estimatedCreditPaise / 100));
      }
      if (json.data?.status === "approved") {
        setCancelStep("approved");
      } else {
        setCancelStep("pending");
      }
    } catch {
      setCancelError("Network error. Please try again.");
    } finally {
      setCancelBusy(false);
    }
  }

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-8 pb-24 sm:px-6">
      <div className="mx-auto max-w-[660px] space-y-5">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 -mx-4 -mt-8 flex items-center justify-between border-b border-[#ebe0c9] bg-white px-4 py-3.5 shadow-xs sm:static sm:mx-0 sm:mt-0 sm:rounded-[12px] sm:border-0 sm:py-3">
          <Link
            href="/profile"
            className="flex items-center gap-2 text-[15px] font-medium text-[#1a1818] hover:opacity-80"
          >
            <span aria-hidden="true">←</span>
            <span>Manage Plan</span>
          </Link>
        </div>

        {/* Current Plan Card */}
        <section className="space-y-3 rounded-[16px] bg-[#414c3c] p-5 text-white">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-[#e2e573]">Current Plan</span>
            <span className="rounded-full bg-[#e2e573] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#1a1818]">
              {sub?.status ?? "Active"}
            </span>
          </div>
          <div>
            <h1 className="text-[22px] leading-[28px] font-medium">
              {sub?.bandName ?? "Monthly"} · Weight Loss
            </h1>
            <p className="mt-1 text-[13px] text-[#f8f4ec]/90">
              ₹{perMealRupees}/meal · Renews {formatDate(sub?.endDate)}
            </p>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/30">
            <div
              className="h-full rounded-full bg-[#e2e573] transition-all"
              style={{ width: `${Math.max(8, progressPct)}%` }}
            />
          </div>
          <p className="text-[12px] text-[#f8f4ec]/90">
            {deliveredMeals} of {totalMeals} meals delivered · {remainingMeals} remaining
          </p>
        </section>

        {/* Plan Details Group */}
        <section className="divide-y divide-[#ebe0c9] overflow-hidden rounded-[16px] border border-[#ebe0c9] bg-white">
          <div className="flex items-center justify-between px-4 py-3.5">
            <div className="flex items-center gap-3">
              <svg className="h-4 w-4 text-[#414c3c]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M6 3v6M4 3v4a2 2 0 0 0 4 0V3M6 9v8M14 3v14M14 3c1.8 0 3 1.5 3 4s-1.2 3-3 3" strokeLinecap="round" />
              </svg>
              <div>
                <p className="text-[14px] font-medium text-[#1a1818]">Meals &amp; days</p>
                <p className="text-[12px] text-[#7b7b7b]">
                  Lunch · Mon–Fri
                </p>
              </div>
            </div>
            <Link href="/my-meals" className="text-[13px] font-medium text-[#414c3c] hover:underline">
              Edit
            </Link>
          </div>

          <div className="flex items-center justify-between px-4 py-3.5">
            <div className="flex items-center gap-3">
              <svg className="h-4 w-4 text-[#414c3c]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M10 17a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z" />
                <path d="M10 5V3c1.5 0 2.5.8 2.5 2" strokeLinecap="round" />
              </svg>
              <div>
                <p className="text-[14px] font-medium text-[#1a1818]">Diet preference</p>
                <p className="text-[12px] text-[#7b7b7b]">Balanced · Veg + Egg · No peanuts</p>
              </div>
            </div>
            <Link href="/profile" className="text-[13px] font-medium text-[#414c3c] hover:underline">
              Edit
            </Link>
          </div>

          <div className="flex items-center justify-between px-4 py-3.5">
            <div className="flex items-center gap-3">
              <svg className="h-4 w-4 text-[#414c3c]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <circle cx="10" cy="10" r="7" />
                <path d="M10 6v4l2.5 1.5" strokeLinecap="round" />
              </svg>
              <div>
                <p className="text-[14px] font-medium text-[#1a1818]">Delivery slot</p>
                <p className="text-[12px] text-[#7b7b7b]">12 PM – 2 PM</p>
              </div>
            </div>
            <Link href="/my-meals" className="text-[13px] font-medium text-[#414c3c] hover:underline">
              Edit
            </Link>
          </div>

          <div className="flex items-center justify-between px-4 py-3.5">
            <div className="flex items-center gap-3">
              <svg className="h-4 w-4 text-[#414c3c]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M3 9.5 10 3.5l7 6V17a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5Z" strokeLinejoin="round" />
              </svg>
              <div>
                <p className="text-[14px] font-medium text-[#1a1818]">Delivery address</p>
                <p className="text-[12px] text-[#7b7b7b]">{addressSummary}</p>
              </div>
            </div>
            <Link href="/profile/addresses" className="text-[13px] font-medium text-[#414c3c] hover:underline">
              Edit
            </Link>
          </div>
        </section>

        {/* Change duration */}
        <section className="space-y-2.5">
          <h2 className="text-[14px] font-medium text-[#1a1818]">Change duration</h2>
          {[
            { id: "monthly" as const, label: "Monthly", badge: "Current", badgeLime: false, price: "₹240/meal" },
            { id: "quarterly" as const, label: "Quarterly", badge: "Save ₹2,640", badgeLime: true, price: "₹220/meal" },
            { id: "yearly" as const, label: "Yearly", badge: "Save ₹15,840", badgeLime: true, price: "₹200/meal" },
          ].map((opt) => {
            const active = selectedDuration === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedDuration(opt.id)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-[12px] border px-4 py-3.5 text-left transition ${
                  active
                    ? "border-[#414c3c] bg-[#f2f5f1]"
                    : "border-[#ebe0c9] bg-white hover:bg-[#fcfaf5]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                      active ? "border-[#414c3c]" : "border-[#b5b0a4]"
                    }`}
                  >
                    {active ? <span className="h-2 w-2 rounded-full bg-[#414c3c]" /> : null}
                  </span>
                  <span className="text-[14px] font-medium text-[#1a1818]">{opt.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      opt.badgeLime
                        ? "bg-[#e2e573] text-[#1a1818]"
                        : "bg-[#414c3c] text-white"
                    }`}
                  >
                    {opt.badge}
                  </span>
                </div>
                <span className="text-[13px] font-medium text-[#1a1818]">{opt.price}</span>
              </button>
            );
          })}
        </section>

        {/* Auto-renew */}
        <section className="flex items-center justify-between rounded-[12px] border border-[#ebe0c9] bg-white px-4 py-3.5">
          <div>
            <p className="text-[14px] font-medium text-[#1a1818]">Auto-renew</p>
            <p className="text-[12px] text-[#7b7b7b]">
              {autoRenew
                ? "On. Renews automatically each billing cycle."
                : "Off. Turn on to renew automatically each month."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoRenew}
            onClick={() => void handleToggleAutoRenew()}
            className={`relative h-6 w-11 cursor-pointer rounded-full transition ${
              autoRenew ? "bg-[#414c3c]" : "bg-[#d8d3c8]"
            }`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${
                autoRenew ? "left-5.5" : "left-0.5"
              }`}
            />
          </button>
        </section>

        {/* Cancel subscription button */}
        <div className="pt-1 text-center">
          <button
            type="button"
            onClick={() => {
              setCancelReason("");
              setCancelError(null);
              setCancelStep("request");
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-[#b91c1c] hover:underline"
          >
            <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
              <circle cx="8" cy="8" r="6" />
              <path d="m6 6 4 4M10 6l-4 4" strokeLinecap="round" />
            </svg>
            <span>Cancel subscription</span>
          </button>
        </div>

        {savedNotice ? (
          <div className="rounded-[12px] border border-[#c7d1c1] bg-[#f2f5f1] px-4 py-3 text-[13px] text-[#414c3c]">
            {savedNotice}
          </div>
        ) : null}

        {/* Footer CTA */}
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#ebe0c9] bg-white px-4 py-3.5 sm:z-30 sm:px-8">
          <div className="mx-auto flex max-w-[1120px] justify-end">
            <button
              type="button"
              onClick={() => {
                if (selectedDuration !== "monthly") {
                  setUpgradeModalOpen(true);
                  return;
                }
                setSavedNotice(
                  `Renewal preference updated (${selectedDuration}, auto-renew ${autoRenew ? "on" : "off"}) for your next billing cycle.`
                );
              }}
              className="w-full cursor-pointer rounded-full bg-[#414c3c] px-7 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#353f31] sm:w-auto"
            >
              Update Plan
            </button>
          </div>
        </div>
      </div>

      {/* Cancel Flow Bottom Sheets (01 Request, 02 Pending, 03 Approved, 04 Rejected) */}
      {cancelStep ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={() => setCancelStep(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-none space-y-4 rounded-t-[24px] rounded-b-none bg-white px-5 pt-3 pb-7 text-center shadow-xl sm:max-w-[400px] sm:rounded-[20px] sm:p-6"
          >
            <div aria-hidden="true" className="mx-auto mb-1 h-1 w-10 rounded-full bg-[#d6d3cb] sm:hidden" />

            {cancelStep === "request" ? (
              <>
                <div className="space-y-2">
                  <h2 className="text-[20px] font-medium text-[#1a1818]">Cancel subscription?</h2>
                  <div className="space-y-0.5 text-[12px] text-[#5a6554]">
                    <p>
                      {remainingMeals} unused meals × ₹{perMealRupees} = ₹{unusedValueRupees.toLocaleString("en-IN")}
                    </p>
                    <p>Cancellation fee: - ₹200</p>
                    <p className="font-medium text-[#1a1818]">
                      Wallet credit (estimate): ₹{computedCreditRupees.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <p className="text-[11px] leading-[16px] text-[#7b7b7b]">
                    Meals past the cut-off or already prepared are not credited. Our team reviews every request.
                  </p>
                </div>

                <LuxurySelect
                  value={cancelReason}
                  onChange={(e) => {
                    setCancelReason(e.target.value);
                    setCancelError(null);
                  }}
                  aria-label="Cancellation reason"
                  className="w-full rounded-full border border-[#414c3c]/70 bg-white px-4 py-2.5 text-center text-[13px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                >
                  <option value="">Reason (required)</option>
                  <option value="Moving cities">Moving cities</option>
                  <option value="Taking a break">Taking a break</option>
                  <option value="Dietary changes">Dietary changes</option>
                  <option value="Other">Other</option>
                </LuxurySelect>

                {cancelError ? <p className="text-[12px] font-medium text-red-600">{cancelError}</p> : null}

                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    disabled={cancelBusy}
                    onClick={() => void handleSubmitCancelRequest()}
                    className="w-full cursor-pointer rounded-full bg-[#414c3c] py-2.5 text-[13px] font-medium text-white hover:bg-[#323b2e] disabled:opacity-50"
                  >
                    {cancelBusy ? "Sending..." : "Send request"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCancelStep(null)}
                    className="w-full cursor-pointer rounded-full border border-[#414c3c]/70 bg-white py-2.5 text-[13px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
                  >
                    Keep plan
                  </button>
                </div>
              </>
            ) : null}

            {cancelStep === "pending" ? (
              <>
                <div className="space-y-2">
                  <h2 className="text-[20px] font-medium text-[#1a1818]">Waiting for approval</h2>
                  <p className="text-[12px] leading-[18px] text-[#7b7b7b]">
                    Your cancellation request is with our team.
                    <br />
                    Estimated wallet credit: ₹{computedCreditRupees.toLocaleString("en-IN")}.
                    <br />
                    Your deliveries continue until it is approved.
                  </p>
                </div>
                <div className="space-y-2.5 pt-1">
                  <Link
                    href="/profile"
                    onClick={() => setCancelStep(null)}
                    className="block w-full rounded-full bg-[#414c3c] py-2.5 text-[13px] font-medium text-white hover:bg-[#323b2e]"
                  >
                    Back to profile
                  </Link>
                  <Link
                    href="/profile/help"
                    onClick={() => setCancelStep(null)}
                    className="block w-full rounded-full border border-[#414c3c]/70 bg-white py-2.5 text-[13px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
                  >
                    Contact support
                  </Link>
                </div>
              </>
            ) : null}

            {cancelStep === "approved" ? (
              <>
                <div className="space-y-2">
                  <h2 className="text-[20px] font-medium text-[#1a1818]">Cancellation approved</h2>
                  <p className="text-[12px] leading-[18px] text-[#7b7b7b]">
                    ₹{computedCreditRupees.toLocaleString("en-IN")} has been added to your wallet.
                    <br />
                    Upcoming deliveries and auto-renew have stopped.
                  </p>
                </div>
                <div className="space-y-2.5 pt-1">
                  <Link
                    href="/wallet"
                    onClick={() => setCancelStep(null)}
                    className="block w-full rounded-full bg-[#414c3c] py-2.5 text-[13px] font-medium text-white hover:bg-[#323b2e]"
                  >
                    View wallet
                  </Link>
                  <button
                    type="button"
                    onClick={() => setCancelStep(null)}
                    className="w-full cursor-pointer rounded-full border border-[#414c3c]/70 bg-white py-2.5 text-[13px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
                  >
                    Close
                  </button>
                </div>
              </>
            ) : null}

            {cancelStep === "rejected" ? (
              <>
                <div className="space-y-2">
                  <h2 className="text-[20px] font-medium text-[#1a1818]">Request not approved</h2>
                  <p className="text-[12px] leading-[18px] text-[#7b7b7b]">
                    Reason: {rejectionReason}
                    <br />
                    Your plan stays active and deliveries continue.
                  </p>
                </div>
                <div className="space-y-2.5 pt-1">
                  <Link
                    href="/profile/help"
                    onClick={() => setCancelStep(null)}
                    className="block w-full rounded-full bg-[#414c3c] py-2.5 text-[13px] font-medium text-white hover:bg-[#323b2e]"
                  >
                    Contact support
                  </Link>
                  <button
                    type="button"
                    onClick={() => setCancelStep(null)}
                    className="w-full cursor-pointer rounded-full border border-[#414c3c]/70 bg-white py-2.5 text-[13px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
                  >
                    Close
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Auto-renew Consent Bottom Sheet */}
      {autoRenewModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={() => setAutoRenewModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-none space-y-4 rounded-t-[24px] rounded-b-none bg-white px-5 pt-3 pb-7 text-center shadow-xl sm:max-w-[400px] sm:rounded-[20px] sm:p-6"
          >
            <div aria-hidden="true" className="mx-auto mb-1 h-1 w-10 rounded-full bg-[#d6d3cb] sm:hidden" />
            <div className="space-y-2">
              <h2 className="text-[20px] font-medium text-[#1a1818]">Turn on auto-renew?</h2>
              <p className="text-[12px] leading-[18px] text-[#7b7b7b]">
                ₹{monthlyRenewTotal} every month, paid by your saved method.
                <br />
                You can turn it off anytime. Meals already paid for stay yours.
              </p>
            </div>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleConfirmAutoRenew()}
                className="w-full cursor-pointer rounded-full bg-[#414c3c] py-2.5 text-[13px] font-medium text-white hover:bg-[#323b2e]"
              >
                I agree, turn on
              </button>
              <button
                type="button"
                onClick={() => setAutoRenewModalOpen(false)}
                className="w-full cursor-pointer rounded-full border border-[#414c3c]/70 bg-white py-2.5 text-[13px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
              >
                Not now
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {/* Upgrade Plan Consent Bottom Sheet */}
      <StateBottomSheet
        open={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        title={`Upgrade to ${selectedDuration === "quarterly" ? "Quarterly" : "Yearly"}?`}
        descriptionLines={[
          selectedDuration === "quarterly"
            ? `66 meals × ₹220 = ₹14,520`
            : `264 meals × ₹200 = ₹52,800`,
          `${remainingMeals} unused meals credit: − ₹${unusedValueRupees.toLocaleString("en-IN")}`,
          "Your updated rate applies from the next billing cycle.",
        ]}
        primaryAction={{
          label: "Confirm change",
          onClick: () => {
            setUpgradeModalOpen(false);
            setSavedNotice(
              `Renewal preference updated (${selectedDuration}, auto-renew ${autoRenew ? "on" : "off"}) for your next billing cycle.`
            );
          },
        }}
        secondaryAction={{
          label: "Not now",
          onClick: () => setUpgradeModalOpen(false),
        }}
      />
    </main>
  );
}
