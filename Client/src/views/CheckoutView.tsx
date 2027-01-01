"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useState } from "react";
import Link from "next/link";
import { formatPaiseInr } from "@/lib/money";
import { downloadInvoicePdf, formatInrForPdf } from "@/lib/invoicePdf";

interface CashfreeCheckoutInstance {
  checkout: (options: {
    paymentSessionId: string;
    redirectTarget?: "_self" | "_blank" | "_modal";
  }) => Promise<{ error?: { message?: string }; redirect?: boolean }>;
}

declare global {
  interface Window {
    Cashfree?: (options: { mode: "sandbox" | "production" }) => CashfreeCheckoutInstance;
  }
}

async function loadCashfreeSdk(mode: "sandbox" | "production"): Promise<CashfreeCheckoutInstance | null> {
  if (typeof window === "undefined") return null;
  if (!window.Cashfree) {
    await new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-cashfree-sdk="v3"]');
      if (existing) {
        if (window.Cashfree) {
          resolve();
          return;
        }
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("Failed to load Cashfree SDK")), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
      script.async = true;
      script.dataset.cashfreeSdk = "v3";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Failed to load Cashfree SDK"));
      document.head.appendChild(script);
    });
  }
  return window.Cashfree ? window.Cashfree({ mode }) : null;
}
import { BlockedState, ErrorState } from "@/components/StateBlocks";
import { StateBottomSheet } from "@/components/StateBottomSheet";

interface CheckoutViewProps {
  addresses: Array<{ id: string; label: string; line1: string; pinCode: string }>;
  walletBalancePaise: number;
  defaultStartDate: string;
}

function PaymentMethodIcon({ id }: { id: "upi" | "card" | "netbanking" }) {
  if (id === "upi") {
    return (
      <svg className="h-5 w-5 text-[#414c3c]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <path d="M14 14h3v3h-3zM17 17h4v4h-4zM14 20h3" />
      </svg>
    );
  }
  if (id === "card") {
    return (
      <svg className="h-5 w-5 text-[#414c3c]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <line x1="2" y1="10" x2="22" y2="10" />
      </svg>
    );
  }
  return (
    <svg className="h-5 w-5 text-[#414c3c]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3" />
    </svg>
  );
}

const PAYMENT_METHODS = [
  { id: "upi" as const, title: "UPI", subtitle: "Pay with any UPI app" },
  { id: "card" as const, title: "Credit / Debit Card", subtitle: "Visa, Mastercard, RuPay" },
  { id: "netbanking" as const, title: "Net Banking", subtitle: "All major banks" },
];

function formatDisplayDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function formatInrClean(paise: number): string {
  const formatted = formatPaiseInr(paise);
  return formatted.endsWith(".00") ? formatted.slice(0, -3) : formatted;
}

function durationLabelFromDays(days: number): string {
  if (days <= 5) return "Weekly";
  if (days <= 25) return "Monthly";
  if (days <= 70) return "Quarterly";
  return "Yearly";
}

function estimateBandRatePaise(totalMeals: number, isTrial: boolean): number {
  if (isTrial) return 9900;
  if (totalMeals >= 90) return 20000;
  if (totalMeals >= 60) return 22000;
  if (totalMeals >= 30) return 23000;
  if (totalMeals >= 15) return 24000;
  return 26000;
}

export function CheckoutView({ addresses, walletBalancePaise, defaultStartDate }: CheckoutViewProps) {
  const [addressList, setAddressList] = useState(addresses);
  const [addressId, setAddressId] = useState(addresses[0]?.id ?? "");
  const [showNewAddressForm, setShowNewAddressForm] = useState(false);
  const [newLabel, setNewLabel] = useState("Home");
  const [newPhone, setNewPhone] = useState("");
  const [newLine1, setNewLine1] = useState("");
  const [newCity, setNewCity] = useState("Bangalore");
  const [newPinCode, setNewPinCode] = useState("");
  const [savingAddress, setSavingAddress] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [isTrial, setIsTrial] = useState(false);
  const [deliveryDaysCount, setDeliveryDaysCount] = useState(22);
  const [mealsPerDay, setMealsPerDay] = useState(1);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [couponDiscountPaise, setCouponDiscountPaise] = useState(0);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [couponSheet, setCouponSheet] = useState<"applied" | "invalid" | "expired" | "min_order" | null>(null);
  const [paymentPendingOpen, setPaymentPendingOpen] = useState(false);
  const [useWallet, setUseWallet] = useState(walletBalancePaise > 0);
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "card" | "netbanking">("upi");
  const [checkoutStage, setCheckoutStage] = useState<
    "payment" | "processing" | "confirmed" | "failed"
  >("payment");
  const [failedOutcome, setFailedOutcome] = useState<string | null>(null);

  const [pendingAttempt, setPendingAttempt] = useState<{
    paymentAttemptId: string;
    finalPayablePaise: number;
    totalMeals: number;
    bandName: string;
    provider?: "mock" | "razorpay" | "cashfree";
    paymentSessionId?: string | null;
    cashfreeEnv?: "sandbox" | "production" | null;
    demoMode?: boolean;
  } | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [activatedSubId, setActivatedSubId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const selectedMethodLabel =
    PAYMENT_METHODS.find((m) => m.id === paymentMethod)?.title ?? "UPI";

  const totalMeals = isTrial ? 1 : Math.max(1, deliveryDaysCount) * Math.max(1, mealsPerDay);
  const ratePaise = estimateBandRatePaise(totalMeals, isTrial);
  const estimatedSubTotalPaise = isTrial ? 9900 : totalMeals * ratePaise;
  const activeCouponDiscountPaise = appliedCoupon ? couponDiscountPaise : 0;
  const afterCouponPaise = Math.max(0, estimatedSubTotalPaise - activeCouponDiscountPaise);
  const walletAppliedPaise = useWallet ? Math.min(walletBalancePaise, afterCouponPaise) : 0;
  const estimatedToPayPaise = Math.max(0, afterCouponPaise - walletAppliedPaise);
  const displayToPayPaise = pendingAttempt ? pendingAttempt.finalPayablePaise : estimatedToPayPaise;

  async function handleApplyCoupon(rawCode: string) {
    const code = rawCode.trim().toUpperCase();
    if (!code || code.length < 2) {
      setAppliedCoupon("");
      setCouponDiscountPaise(0);
      setCouponSheet("invalid");
      return;
    }

    const activeAddr = addressList.find((a) => a.id === addressId) ?? addressList[0];
    const pin = activeAddr?.pinCode || newPinCode.trim() || "560034";

    setApplyingCoupon(true);
    try {
      const res = await fetch("/api/plans/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate: defaultStartDate,
          deliveryDaysCount: isTrial ? 1 : Math.max(1, deliveryDaysCount),
          mealsPerDay: isTrial ? 1 : Math.max(1, mealsPerDay),
          weekdays: [1, 2, 3, 4, 5],
          pinCode: /^\d{6}$/.test(pin) ? pin : "560034",
          couponCode: code,
          deliveryPreference: "separate",
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        data?: { couponCode?: string | null; couponDiscountPaise?: number };
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        const msg = (json.error?.message ?? "").toLowerCase();
        setAppliedCoupon("");
        setCouponDiscountPaise(0);
        if (msg.includes("expired")) {
          setCouponSheet("expired");
        } else if (msg.includes("minimum")) {
          setCouponSheet("min_order");
        } else {
          setCouponSheet("invalid");
        }
        return;
      }

      setCouponInput(json.data?.couponCode ?? code);
      setAppliedCoupon(json.data?.couponCode ?? code);
      setCouponDiscountPaise(json.data?.couponDiscountPaise ?? 0);
      setPendingAttempt(null);
      setCouponSheet("applied");
    } catch {
      setCouponSheet("invalid");
    } finally {
      setApplyingCoupon(false);
    }
  }

  async function handleSaveInlineAddress(): Promise<string | null> {
    setSavingAddress(true);
    setError(null);
    try {
      const res = await fetch("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: newLabel,
          recipientName: `${newLabel} Recipient`,
          phone: newPhone.trim(),
          line1: newLine1.trim(),
          locality: newCity.trim(),
          city: newCity.trim(),
          state: newCity.trim() === "Bangalore" ? "Karnataka" : newCity.trim(),
          pinCode: newPinCode.trim(),
          isDefault: addressList.length === 0,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Could not save delivery address.");
        return null;
      }
      const created = {
        id: (json.data as { id: string }).id,
        label: newLabel,
        line1: newLine1.trim(),
        pinCode: newPinCode.trim(),
      };
      setAddressList((prev) => [created, ...prev]);
      setAddressId(created.id);
      setShowNewAddressForm(false);
      return created.id;
    } catch {
      setError("Network error while saving address.");
      return null;
    } finally {
      setSavingAddress(false);
    }
  }

  async function handleStartCheckout(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);
    setResultMsg(null);

    try {
      let resolvedAddressId = addressId;
      if (!resolvedAddressId) {
        if (!newPhone.trim() || !newLine1.trim() || newPinCode.trim().length !== 6) {
          setShowDetails(true);
          setShowNewAddressForm(true);
          setError("Please add a delivery address in Details before paying.");
          setLoading(false);
          return;
        }
        const savedId = await handleSaveInlineAddress();
        if (!savedId) {
          setLoading(false);
          return;
        }
        resolvedAddressId = savedId;
      }

      const idempotencyKey = `chk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          addressId: resolvedAddressId,
          isTrial,
          startDate: defaultStartDate,
          deliveryDaysCount,
          mealsPerDay,
          weekdays: [1, 2, 3, 4, 5],
          deliveryPreference: "separate",
          couponCode: appliedCoupon.trim() || undefined,
          walletRedeemPaise: walletAppliedPaise,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Could not start checkout.");
        return;
      }
      setPendingAttempt(json.data);
      setCheckoutStage("processing");
      setFailedOutcome(null);

      if (json.data?.provider === "cashfree" && json.data?.paymentSessionId) {
        await launchCashfreeCheckout({
          paymentAttemptId: json.data.paymentAttemptId,
          paymentSessionId: json.data.paymentSessionId,
          cashfreeEnv: json.data.cashfreeEnv,
        });
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyCashfreeAttempt(attemptId: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/checkout/${attemptId}/verify`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Could not verify payment status.");
        return;
      }

      if (json.data.activated) {
        setActivatedSubId(json.data.subscriptionId);
        setResultMsg("Payment verified! Your subscription is now active.");
        setCheckoutStage("confirmed");
      } else {
        setActivatedSubId(null);
        setResultMsg("Payment is not completed yet. If you completed payment, click Verify Payment Status.");
      }
    } catch {
      setError("Network error while verifying payment.");
    } finally {
      setLoading(false);
    }
  }

  async function launchCashfreeCheckout(params: {
    paymentAttemptId: string;
    paymentSessionId: string;
    cashfreeEnv?: "sandbox" | "production" | null;
  }) {
    try {
      const cashfree = await loadCashfreeSdk(
        params.cashfreeEnv === "production" ? "production" : "sandbox"
      );
      if (!cashfree) {
        setError("Failed to load Cashfree Checkout SDK.");
        return;
      }
      const result = await cashfree.checkout({
        paymentSessionId: params.paymentSessionId,
        redirectTarget: "_modal",
      });
      if (result?.error) {
        setError(result.error.message ?? "Payment was cancelled or failed.");
        return;
      }
      await verifyCashfreeAttempt(params.paymentAttemptId);
    } catch {
      setError("Unable to open Cashfree Checkout. Please try again.");
    }
  }

  async function handleSimulate(
    outcome: "succeeded" | "failed" | "pending" | "timed_out" | "duplicate"
  ) {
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
        setCheckoutStage("confirmed");
      } else {
        setActivatedSubId(null);
        setResultMsg(`Payment status is "${outcome}". Your subscription is NOT active yet.`);
        if (outcome === "pending") {
          setPaymentPendingOpen(true);
        } else if (outcome === "failed" || outcome === "timed_out") {
          setFailedOutcome(outcome);
          setCheckoutStage("failed");
        }
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleDownloadInvoice() {
    const orderId = activatedSubId ? `#${activatedSubId.slice(0, 8).toUpperCase()}` : "#DRDIET";
    const resolvedMeals = pendingAttempt?.totalMeals ?? totalMeals;
    const planLabel = isTrial ? "Trial Meal" : "Balanced Meal";
    const duration = isTrial ? "1 Day Trial" : durationLabelFromDays(deliveryDaysCount);
    const activeAddr = addressList.find((a) => a.id === addressId);
    const issueDate = new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    downloadInvoicePdf(
      {
        invoiceNumber: orderId,
        issueDate,
        statusLabel: "PAID",
        planName: planLabel,
        durationLabel: duration,
        startDate: formatDisplayDate(defaultStartDate),
        paymentMethod: selectedMethodLabel,
        deliveryAddress: activeAddr ? `${activeAddr.label} - ${activeAddr.line1}, ${activeAddr.pinCode}` : undefined,
        items: [
          {
            description: `${planLabel} Subscription (${duration})`,
            subDescription: `${isTrial ? 1 : mealsPerDay} meal/day, Mon-Fri, starts ${formatDisplayDate(defaultStartDate)}`,
            quantityLabel: `${resolvedMeals} meals`,
            unitRateLabel: formatInrForPdf(ratePaise),
            amountLabel: formatInrForPdf(estimatedSubTotalPaise),
          },
        ],
        subtotalLabel: formatInrForPdf(estimatedSubTotalPaise),
        couponCode: appliedCoupon || undefined,
        couponDiscountLabel: activeCouponDiscountPaise > 0 ? formatInrForPdf(activeCouponDiscountPaise) : undefined,
        walletRedeemedLabel: walletAppliedPaise > 0 ? formatInrForPdf(walletAppliedPaise) : undefined,
        deliveryFeeLabel: "Rs. 0",
        taxLabel: "Rs. 0",
        totalPaidLabel: formatInrForPdf(displayToPayPaise),
      },
      `drdiet-invoice-${orderId.replace("#", "")}.pdf`
    );
  }

  // SCREEN 02: Checkout / 02 Processing (Figma 1696:156780)
  if (checkoutStage === "processing" && pendingAttempt) {
    return (
      <main className="flex min-h-[calc(100vh-108px)] flex-col items-center justify-center bg-[#f8f4ec] px-4 py-12">
        <div className="mx-auto flex w-full max-w-[520px] flex-col items-center text-center">
          <div
            aria-hidden="true"
            className="mb-6 h-12 w-12 animate-spin rounded-full border-4 border-[#ebe0c9] border-t-[#414c3c]"
          />
          <h1 className="text-[24px] leading-[32px] font-medium text-[#414c3c]">
            Processing your payment
          </h1>
          <p className="mt-2 max-w-[280px] text-[14px] leading-[20px] text-[#7b7b7b]">
            Please don&apos;t close this window or press back. This may take up to a minute.
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#f2f5f1] px-4 py-2 text-[14px] font-medium text-[#414c3c]">
            <PaymentMethodIcon id={paymentMethod} />
            <span>
              {formatInrClean(pendingAttempt.finalPayablePaise)} via {selectedMethodLabel}
            </span>
          </div>

          {error ? <div className="mt-4 w-full text-left"><ErrorState message={error} /></div> : null}
          {resultMsg && !activatedSubId ? (
            <p className="mt-4 rounded-lg bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900">
              {resultMsg}
            </p>
          ) : null}

          {pendingAttempt.demoMode === false ? (
            <section className="mt-8 w-full space-y-3 rounded-[16px] border border-[#dce3d9] bg-white p-5 text-left">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#414c3c]">
                  Cashfree Checkout
                </h2>
                <button
                  type="button"
                  onClick={() => setCheckoutStage("payment")}
                  className="cursor-pointer text-xs font-medium text-[#414c3c] underline"
                >
                  Back to Payment
                </button>
              </div>
              <p className="text-xs text-[#7b7b7b]">
                Complete payment in the Cashfree window, then verify your status below if it doesn&apos;t update automatically.
              </p>
              <div className="flex flex-wrap gap-2">
                {pendingAttempt.paymentSessionId ? (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      void launchCashfreeCheckout({
                        paymentAttemptId: pendingAttempt.paymentAttemptId,
                        paymentSessionId: pendingAttempt.paymentSessionId as string,
                        cashfreeEnv: pendingAttempt.cashfreeEnv,
                      })
                    }
                    className="cursor-pointer rounded-lg bg-[#414c3c] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    Open Cashfree Checkout
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void verifyCashfreeAttempt(pendingAttempt.paymentAttemptId)}
                  className="cursor-pointer rounded-lg border border-[#414c3c] px-4 py-2 text-xs font-semibold text-[#414c3c] disabled:opacity-60"
                >
                  Verify Payment Status
                </button>
              </div>
            </section>
          ) : (
            <section className="mt-8 w-full space-y-3 rounded-[16px] border border-amber-300 bg-[var(--status-warn-bg)] p-5 text-left">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--status-warn-text)]">
                DEMO Payment Simulator
              </h2>
              <button
                type="button"
                onClick={() => setCheckoutStage("payment")}
                className="cursor-pointer text-xs font-medium text-[#414c3c] underline"
              >
                Back to Payment
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleSimulate("succeeded")}
                className="cursor-pointer rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                Simulate Success
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleSimulate("pending")}
                className="cursor-pointer rounded-lg bg-amber-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                Simulate Pending
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleSimulate("failed")}
                className="cursor-pointer rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                Simulate Failure
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleSimulate("timed_out")}
                className="cursor-pointer rounded-lg bg-slate-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                Simulate Timeout
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleSimulate("duplicate")}
                className="cursor-pointer rounded-lg border border-slate-400 bg-white px-3 py-2 text-xs font-semibold text-slate-800 disabled:opacity-60"
              >
                Test Duplicate Webhook
              </button>
            </div>
          </section>
          )}
        </div>
        <StateBottomSheet
        open={couponSheet === "expired"}
        onClose={() => setCouponSheet(null)}
        title="Coupon expired"
        descriptionLines={[
          "This code is no longer active.",
          "Try a different code.",
          "Your total has not changed.",
        ]}
        primaryAction={{
          label: "Try another code",
          onClick: () => setCouponSheet(null),
        }}
        secondaryAction={{
          label: "Continue without it",
          onClick: () => {
            setCouponInput("");
            setCouponSheet(null);
          },
        }}
      />
      <StateBottomSheet
        open={couponSheet === "min_order"}
        onClose={() => setCouponSheet(null)}
        title="Order too small"
        descriptionLines={[
          "This coupon needs a larger order.",
          `Your order: ${formatInrClean(displayToPayPaise)}.`,
        ]}
        primaryAction={{
          label: "Try another code",
          onClick: () => setCouponSheet(null),
        }}
        secondaryAction={{
          label: "Continue without it",
          onClick: () => {
            setCouponInput("");
            setCouponSheet(null);
          },
        }}
      />
      <StateBottomSheet
        open={paymentPendingOpen}
        onClose={() => setPaymentPendingOpen(false)}
        title="Payment pending"
        descriptionLines={[
          `We are confirming ${formatInrClean(displayToPayPaise)} with your bank.`,
          "Please don't pay again.",
          "This can take up to 20 minutes.",
        ]}
        primaryAction={{
          label: "Check status",
          onClick: () => setPaymentPendingOpen(false),
        }}
        secondaryAction={{
          label: "Contact support",
          href: "/profile/help",
        }}
      />
    </main>
    );
  }

  // SCREEN 03: Checkout / 03 Confirmed (Figma 1696:156809)
  if (checkoutStage === "confirmed" && activatedSubId) {
    return (
      <main className="min-h-[calc(100vh-108px)] bg-[#f8f4ec] px-4 py-10 sm:px-6 sm:py-12">
        <div className="mx-auto flex max-w-[540px] flex-col items-center space-y-[16px]">
          <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-[#e2e573]">
            <div className="flex h-[46px] w-[46px] items-center justify-center rounded-full bg-[#414c3c] text-white">
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
          </div>

          <div className="text-center">
            <h1 className="text-[26px] leading-[34px] font-medium text-[#414c3c]">
              Subscription Confirmed!
            </h1>
            <p className="mt-1 text-[14px] leading-[20px] text-[#7b7b7b]">
              Your first meal arrives on {formatDisplayDate(defaultStartDate)},
              <br />
              between 12 PM – 2 PM.
            </p>
          </div>

          <section className="w-full space-y-2.5 rounded-[16px] border border-[#ebe0c9] bg-white p-[18px] text-[14px]">
            <h2 className="text-[16px] font-medium text-[#1a1818]">Plan Details</h2>
            <div className="flex justify-between">
              <span className="text-[#7b7b7b]">Plan</span>
              <span className="font-medium text-[#1a1818]">
                {isTrial ? "Trial Meal" : "Balanced Meal"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7b7b7b]">Duration</span>
              <span className="font-medium text-[#1a1818]">
                {isTrial ? "1 Day" : durationLabelFromDays(deliveryDaysCount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7b7b7b]">Meals</span>
              <span className="font-medium text-[#1a1818]">
                {pendingAttempt?.totalMeals ?? totalMeals} meals · Mon–Fri
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7b7b7b]">Start Date</span>
              <span className="font-medium text-[#1a1818]">
                {formatDisplayDate(defaultStartDate)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7b7b7b]">Order ID</span>
              <span className="font-mono font-medium text-[#1a1818]">
                #{activatedSubId.slice(0, 8).toUpperCase()}
              </span>
            </div>
            <div className="h-px bg-[#ebe0c9]" />
            <div className="flex justify-between pt-0.5 text-[16px] font-medium text-[#1a1818]">
              <span>Amount Paid</span>
              <span>{formatInrClean(displayToPayPaise)}</span>
            </div>
          </section>

          <section className="w-full space-y-2.5 rounded-[16px] border border-[#ebe0c9] bg-white p-[18px] text-[14px] text-[#414c3c]">
            <h2 className="text-[16px] font-medium text-[#1a1818]">What&apos;s next</h2>
            <p>✏️ Swap or edit meals up to 6 hours before dispatch</p>
            <p>⏸️ Pause or skip meals anytime from your profile</p>
            <p>🔔 We&apos;ll notify you when your meal is out for delivery</p>
          </section>

          <div className="w-full space-y-2.5 pt-1">
            <Link
              href="/dashboard"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#414c3c] py-3 text-[15px] font-medium text-white hover:bg-[#323b2e]"
            >
              <span>Go to Dashboard</span>
              <span aria-hidden="true">→</span>
            </Link>
            <button
              type="button"
              onClick={handleDownloadInvoice}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#414c3c] bg-white py-3 text-[15px] font-medium text-[#414c3c] hover:bg-[#f2f5f1]"
            >
              <span>Download Invoice</span>
              <span aria-hidden="true">↓</span>
            </button>
          </div>
        </div>
        <StateBottomSheet
        open={couponSheet === "expired"}
        onClose={() => setCouponSheet(null)}
        title="Coupon expired"
        descriptionLines={[
          "This code is no longer active.",
          "Try a different code.",
          "Your total has not changed.",
        ]}
        primaryAction={{
          label: "Try another code",
          onClick: () => setCouponSheet(null),
        }}
        secondaryAction={{
          label: "Continue without it",
          onClick: () => {
            setCouponInput("");
            setCouponSheet(null);
          },
        }}
      />
      <StateBottomSheet
        open={couponSheet === "min_order"}
        onClose={() => setCouponSheet(null)}
        title="Order too small"
        descriptionLines={[
          "This coupon needs a larger order.",
          `Your order: ${formatInrClean(displayToPayPaise)}.`,
        ]}
        primaryAction={{
          label: "Try another code",
          onClick: () => setCouponSheet(null),
        }}
        secondaryAction={{
          label: "Continue without it",
          onClick: () => {
            setCouponInput("");
            setCouponSheet(null);
          },
        }}
      />
      <StateBottomSheet
        open={paymentPendingOpen}
        onClose={() => setPaymentPendingOpen(false)}
        title="Payment pending"
        descriptionLines={[
          `We are confirming ${formatInrClean(displayToPayPaise)} with your bank.`,
          "Please don't pay again.",
          "This can take up to 20 minutes.",
        ]}
        primaryAction={{
          label: "Check status",
          onClick: () => setPaymentPendingOpen(false),
        }}
        secondaryAction={{
          label: "Contact support",
          href: "/profile/help",
        }}
      />
    </main>
    );
  }

  // SCREEN 04: Checkout / 04 Payment Failed (Figma 1696:156875)
  if (checkoutStage === "failed") {
    const txnId = pendingAttempt
      ? `TXN${pendingAttempt.paymentAttemptId.replace(/-/g, "").slice(0, 10).toUpperCase()}`
      : "TXN_FAILED";
    return (
      <main className="min-h-[calc(100vh-108px)] bg-[#f8f4ec] px-4 py-10 sm:px-6 sm:py-12">
        <div className="mx-auto flex max-w-[540px] flex-col items-center space-y-[16px]">
          <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-red-100">
            <div className="flex h-[46px] w-[46px] items-center justify-center rounded-full bg-[#c62828] text-white">
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </div>
          </div>

          <div className="text-center">
            <h1 className="text-[26px] leading-[34px] font-medium text-[#c62828]">
              Payment Failed
            </h1>
            <p className="mt-1 max-w-[340px] text-[14px] leading-[20px] text-[#7b7b7b]">
              We couldn&apos;t process your payment{failedOutcome === "timed_out" ? " (timed out)" : ""}.
              If any amount was deducted, it will be refunded within 5–7 working days.
            </p>
          </div>

          <section className="w-full space-y-2.5 rounded-[16px] border border-[#ebe0c9] bg-white p-[18px] text-[14px]">
            <h2 className="text-[16px] font-medium text-[#1a1818]">Transaction Details</h2>
            <div className="flex justify-between">
              <span className="text-[#7b7b7b]">Amount</span>
              <span className="font-medium text-[#1a1818]">
                {formatInrClean(displayToPayPaise)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7b7b7b]">Payment Method</span>
              <span className="font-medium text-[#1a1818]">{selectedMethodLabel}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7b7b7b]">Transaction ID</span>
              <span className="font-mono font-medium text-[#1a1818]">{txnId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7b7b7b]">Date &amp; Time</span>
              <span className="font-medium text-[#1a1818]">
                {new Date().toLocaleString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </div>
          </section>

          <div className="w-full rounded-[12px] bg-[#e2e573] px-4 py-3 text-[13px] font-medium text-[#414c3c]">
            ⓘ Your plan selection is saved. Retry within 30 minutes to keep your{" "}
            {formatDisplayDate(defaultStartDate)} start date.
          </div>

          <div className="flex w-full flex-col items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleStartCheckout()}
              className="flex w-[240px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#414c3c] py-3 text-[15px] font-medium text-white hover:bg-[#323b2e] disabled:opacity-60"
            >
              <span>{loading ? "Retrying..." : "Retry Payment"}</span>
              <span aria-hidden="true">↻</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCheckoutStage("payment");
                setPendingAttempt(null);
              }}
              className="flex w-[240px] cursor-pointer items-center justify-center rounded-full border border-[#414c3c] bg-white py-3 text-[15px] font-medium text-[#414c3c] hover:bg-[#f2f5f1]"
            >
              Change Payment Method
            </button>
            <Link
              href="/profile"
              className="pt-1 text-[13px] font-medium text-[#414c3c] hover:underline"
            >
              Need help? Contact Support
            </Link>
          </div>
        </div>
        <StateBottomSheet
        open={couponSheet === "expired"}
        onClose={() => setCouponSheet(null)}
        title="Coupon expired"
        descriptionLines={[
          "This code is no longer active.",
          "Try a different code.",
          "Your total has not changed.",
        ]}
        primaryAction={{
          label: "Try another code",
          onClick: () => setCouponSheet(null),
        }}
        secondaryAction={{
          label: "Continue without it",
          onClick: () => {
            setCouponInput("");
            setCouponSheet(null);
          },
        }}
      />
      <StateBottomSheet
        open={couponSheet === "min_order"}
        onClose={() => setCouponSheet(null)}
        title="Order too small"
        descriptionLines={[
          "This coupon needs a larger order.",
          `Your order: ${formatInrClean(displayToPayPaise)}.`,
        ]}
        primaryAction={{
          label: "Try another code",
          onClick: () => setCouponSheet(null),
        }}
        secondaryAction={{
          label: "Continue without it",
          onClick: () => {
            setCouponInput("");
            setCouponSheet(null);
          },
        }}
      />
      <StateBottomSheet
        open={paymentPendingOpen}
        onClose={() => setPaymentPendingOpen(false)}
        title="Payment pending"
        descriptionLines={[
          `We are confirming ${formatInrClean(displayToPayPaise)} with your bank.`,
          "Please don't pay again.",
          "This can take up to 20 minutes.",
        ]}
        primaryAction={{
          label: "Check status",
          onClick: () => setPaymentPendingOpen(false),
        }}
        secondaryAction={{
          label: "Contact support",
          href: "/profile/help",
        }}
      />
    </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-108px)] bg-[#f8f4ec] px-4 pt-6 pb-48 sm:px-6 sm:pt-10">
      <div className="mx-auto max-w-[660px] space-y-[16px]">
        <div className="flex items-center justify-between">
          <h1 className="text-[24px] leading-[32px] font-medium text-[#414c3c] sm:text-[28px] sm:leading-[36px]">
            Payment
          </h1>
        </div>

        {error ? <ErrorState message={error} /> : null}

        {/* Plan Summary Card (matches Figma 1696:156676) */}
        <section className="space-y-3 rounded-[16px] border border-[#ebe0c9] bg-white p-[16px]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-medium text-[#1a1818]">
                {isTrial
                  ? "Trial Meal"
                  : `Balanced Meal · ${durationLabelFromDays(deliveryDaysCount)}`}
              </h2>
              <p className="mt-0.5 text-[14px] text-[#7b7b7b]">
                {mealsPerDay} {mealsPerDay === 1 ? "Meal" : "Meals"}/day, 400–500 Kcal · Starts{" "}
                {formatDisplayDate(defaultStartDate)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              className="cursor-pointer text-[14px] font-medium text-[#414c3c] hover:underline"
            >
              {showDetails ? "Hide" : "Details"}
            </button>
          </div>

          {showDetails ? (
            <div className="space-y-3 border-t border-[#ebe0c9] pt-3 text-sm">
              {addressList.length > 0 && !showNewAddressForm ? (
                <div>
                  <label className="block text-xs font-medium text-[#414c3c]">
                    Delivery address
                  </label>
                  <LuxurySelect
                    value={addressId}
                    onChange={(e) => setAddressId(e.target.value)}
                    className="mt-1 w-full rounded-[12px] border border-[#ebe0c9] bg-white px-3 py-2 text-sm text-[#414c3c]"
                  >
                    {addressList.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label} — {a.line1} (PIN: {a.pinCode})
                      </option>
                    ))}
                  </LuxurySelect>
                  <button
                    type="button"
                    onClick={() => setShowNewAddressForm(true)}
                    className="mt-1.5 cursor-pointer text-xs font-medium text-[#414c3c] underline"
                  >
                    + Add another address
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5 rounded-[12px] bg-[#f8f4ec] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#414c3c]">
                      New Delivery Address
                    </span>
                    {addressList.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setShowNewAddressForm(false)}
                        className="cursor-pointer text-xs font-medium text-[#414c3c] underline"
                      >
                        Cancel
                      </button>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {["Home", "Work", "Other"].map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setNewLabel(lbl)}
                        className={`cursor-pointer rounded-[10px] border bg-white py-1.5 text-xs font-medium ${
                          newLabel === lbl
                            ? "border-[#414c3c] bg-[#f2f5f1] text-[#414c3c]"
                            : "border-[#ebe0c9] text-[#5a6554]"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="Mobile number (10 digits)"
                      className="rounded-[10px] border border-[#ebe0c9] bg-white px-3 py-2 text-xs text-[#414c3c]"
                    />
                    <input
                      value={newPinCode}
                      onChange={(e) => setNewPinCode(e.target.value)}
                      placeholder="6-digit PIN (e.g. 560034)"
                      maxLength={6}
                      className="rounded-[10px] border border-[#ebe0c9] bg-white px-3 py-2 text-xs text-[#414c3c]"
                    />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      value={newLine1}
                      onChange={(e) => setNewLine1(e.target.value)}
                      placeholder="Full address"
                      className="rounded-[10px] border border-[#ebe0c9] bg-white px-3 py-2 text-xs text-[#414c3c] sm:col-span-2"
                    />
                    <input
                      value={newCity}
                      onChange={(e) => setNewCity(e.target.value)}
                      placeholder="City"
                      className="rounded-[10px] border border-[#ebe0c9] bg-white px-3 py-2 text-xs text-[#414c3c]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={savingAddress}
                    onClick={() => void handleSaveInlineAddress()}
                    className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-1.5 text-xs font-medium text-white disabled:opacity-60"
                  >
                    {savingAddress ? "Saving..." : "Save Address"}
                  </button>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-medium text-[#414c3c]">
                <input
                  type="checkbox"
                  checked={isTrial}
                  onChange={(e) => {
                    setIsTrial(e.target.checked);
                    setPendingAttempt(null);
                  }}
                />
                One-time ₹99.00 trial meal (1 meal)
              </label>

              {!isTrial ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#414c3c]">
                      Delivery days
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={deliveryDaysCount}
                      onChange={(e) => {
                        setDeliveryDaysCount(Number(e.target.value));
                        setPendingAttempt(null);
                      }}
                      className="mt-1 w-full rounded-[12px] border border-[#ebe0c9] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#414c3c]">
                      Meals per day
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={4}
                      value={mealsPerDay}
                      onChange={(e) => {
                        setMealsPerDay(Number(e.target.value));
                        setPendingAttempt(null);
                      }}
                      className="mt-1 w-full rounded-[12px] border border-[#ebe0c9] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Apply Coupon Card */}
        <section className="space-y-[12px] rounded-[16px] border border-[#ebe0c9] bg-white p-[16px]">
          <h2 className="text-[18px] leading-[26px] font-medium text-[#1a1818]">Apply Coupon</h2>
          <div className="flex h-[48px] items-center gap-2 rounded-full border border-[#414c3c] bg-white pr-[6px] pl-[16px]">
            <svg className="h-5 w-5 shrink-0 text-[#7b7b7b]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <line x1="7" y1="7" x2="7.01" y2="7" />
            </svg>
            <input
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              placeholder="Enter coupon code"
              className="flex-1 bg-transparent text-[15px] text-[#414c3c] placeholder:text-[#a4a8a2] focus:outline-none"
            />
            <button
              type="button"
              disabled={applyingCoupon}
              onClick={() => void handleApplyCoupon(couponInput)}
              className="cursor-pointer rounded-full bg-[#414c3c] px-[16px] py-[8px] text-[14px] font-medium text-white hover:bg-[#323b2e] disabled:opacity-60"
            >
              {applyingCoupon
                ? "Checking..."
                : appliedCoupon && appliedCoupon === couponInput.trim().toUpperCase()
                  ? "Applied"
                  : "Apply"}
            </button>
          </div>
          <button
            type="button"
            disabled={applyingCoupon}
            onClick={() => {
              setCouponInput("FIRSTMEAL");
              void handleApplyCoupon("FIRSTMEAL");
            }}
            className="flex w-full cursor-pointer items-center gap-[8px] rounded-[12px] bg-[#f2f5f1] px-[12px] py-[8px] text-left text-[14px] text-[#414c3c] transition hover:brightness-98 disabled:opacity-60"
          >
            <span className="font-semibold">%</span>
            <span>FIRSTMEAL – Get ₹200 off on your first plan</span>
          </button>
        </section>

        {/* Use Wallet Balance Card */}
        <section className="flex items-center justify-between gap-3 rounded-[16px] border border-[#ebe0c9] bg-white p-[16px]">
          <div className="flex items-center gap-[12px]">
            <svg className="h-6 w-6 shrink-0 text-[#414c3c]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
              <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
              <path d="M18 12a2 2 0 0 0 0 4h4v-4z" />
            </svg>
            <div>
              <p className="text-[16px] leading-[24px] font-medium text-[#1a1818]">
                Use Wallet Balance
              </p>
              <p className="text-[14px] leading-[20px] text-[#7b7b7b]">
                Available: {formatPaiseInr(walletBalancePaise)}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={useWallet}
            disabled={walletBalancePaise <= 0}
            onClick={() => {
              setUseWallet((v) => !v);
              setPendingAttempt(null);
            }}
            className={`relative inline-flex h-[24px] w-[42px] shrink-0 cursor-pointer items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${
              useWallet ? "bg-[#414c3c]" : "bg-[#d8d3c8]"
            }`}
          >
            <span
              className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white transition ${
                useWallet ? "translate-x-[20px]" : "translate-x-[3px]"
              }`}
            />
          </button>
        </section>

        {/* Pay Using Card */}
        <section className="rounded-[16px] border border-[#ebe0c9] bg-white px-[16px] pt-[16px] pb-[4px]">
          <h2 className="text-[18px] leading-[26px] font-medium text-[#1a1818]">Pay Using</h2>
          <div className="divide-y divide-[#ebe0c9]">
            {PAYMENT_METHODS.map((m) => {
              const selected = paymentMethod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id)}
                  className="flex w-full cursor-pointer items-center gap-[12px] py-[14px] text-left"
                >
                  <span className="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[10px] bg-[#f2f5f1]">
                    <PaymentMethodIcon id={m.id} />
                  </span>
                  <span className="flex-1">
                    <span className="block text-[16px] leading-[24px] font-medium text-[#1a1818]">
                      {m.title}
                    </span>
                    <span className="block text-[14px] leading-[20px] text-[#7b7b7b]">
                      {m.subtitle}
                    </span>
                  </span>
                  <span
                    className={`inline-flex h-[20px] w-[20px] items-center justify-center rounded-full border-2 ${
                      selected ? "border-[#414c3c]" : "border-[#d8d3c8]"
                    }`}
                  >
                    {selected ? <span className="h-[10px] w-[10px] rounded-full bg-[#414c3c]" /> : null}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Bill Details Card */}
        <section className="space-y-[10px] rounded-[16px] border border-[#ebe0c9] bg-white p-[16px] text-[16px]">
          <h2 className="text-[18px] leading-[26px] font-medium text-[#1a1818]">Bill Details</h2>
          <div className="flex items-center justify-between">
            <span className="text-[#7b7b7b]">Sub Total</span>
            <span className="font-medium text-[#1a1818]">
              {formatInrClean(estimatedSubTotalPaise)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#7b7b7b]">GST</span>
            <span className="font-medium text-[#1a1818]">₹0</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#7b7b7b]">Delivery fee</span>
            <span className="font-medium text-[#414c3c]">FREE</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#7b7b7b]">Wallet</span>
            <span className="font-medium text-[#414c3c]">
              – {formatInrClean(walletAppliedPaise)}
            </span>
          </div>
          {appliedCoupon ? (
            <div className="flex items-center justify-between text-[#414c3c]">
              <span>Coupon ({appliedCoupon})</span>
              <span className="font-medium text-[#15803d]">
                – {formatInrClean(activeCouponDiscountPaise)}
              </span>
            </div>
          ) : null}
          <div className="h-px bg-[#ebe0c9]" />
          <div className="flex items-center justify-between text-[18px] leading-[26px] font-medium text-[#1a1818]">
            <span>To Pay</span>
            <span>{formatInrClean(displayToPayPaise)}</span>
          </div>
        </section>

        <p className="flex items-center justify-center gap-1.5 text-[14px] text-[#7b7b7b]">
          <svg className="h-4 w-4 text-[#7b7b7b]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <span>100% secure payments · Encrypted &amp; PCI compliant</span>
        </p>

        {/* DEMO Payment Simulator (opens after server creates payment attempt) */}
        {pendingAttempt ? (
          <section className="space-y-4 rounded-[16px] border border-amber-300 bg-[var(--status-warn-bg)] p-6">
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
                className="cursor-pointer rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white"
              >
                Simulate Success
              </button>
              <button
                type="button"
                onClick={() => handleSimulate("pending")}
                className="cursor-pointer rounded-lg bg-amber-700 px-3 py-2 text-xs font-semibold text-white"
              >
                Simulate Pending
              </button>
              <button
                type="button"
                onClick={() => handleSimulate("failed")}
                className="cursor-pointer rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white"
              >
                Simulate Failure
              </button>
              <button
                type="button"
                onClick={() => handleSimulate("timed_out")}
                className="cursor-pointer rounded-lg bg-slate-700 px-3 py-2 text-xs font-semibold text-white"
              >
                Simulate Timeout
              </button>
              <button
                type="button"
                onClick={() => handleSimulate("duplicate")}
                className="cursor-pointer rounded-lg border border-slate-400 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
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

      {/* Sticky To Pay + Pay Footer (Figma 1696:156764) */}
      <div className="fixed right-0 bottom-0 left-0 z-40 shadow-[0_-2px_8px_rgba(0,0,0,0.08)] sm:z-20">
        <div className="bg-[#414c3c] px-4 py-2 text-[#f8f4ec]">
          <div className="mx-auto flex max-w-[660px] items-center justify-between text-[16px]">
            <span>To Pay</span>
            <span className="text-[18px] font-semibold text-[#e2e573]">
              {formatInrClean(displayToPayPaise)}
            </span>
          </div>
        </div>
        <div className="border-t border-[#ebe0c9] bg-white px-4 py-3">
          <div className="mx-auto flex max-w-[660px] items-center justify-end">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleStartCheckout()}
              className="w-full cursor-pointer rounded-full bg-[#414c3c] px-[24px] py-[10px] text-[16px] font-medium text-white hover:bg-[#323b2e] disabled:opacity-60 sm:w-auto sm:min-w-[200px]"
            >
              {loading ? "Processing..." : `Pay ${formatInrClean(displayToPayPaise)}`}
            </button>
          </div>
        </div>
      </div>

      {/* Coupon State Bottom Sheets */}
      <StateBottomSheet
        open={couponSheet === "applied"}
        onClose={() => setCouponSheet(null)}
        title="Coupon applied"
        descriptionLines={[
          `${appliedCoupon || "FIRSTMEAL"} takes ${formatInrClean(activeCouponDiscountPaise)} off this order.`,
          `New total: ${formatInrClean(displayToPayPaise)}.`,
          "One coupon can be used per order.",
        ]}
        primaryAction={{
          label: "Continue to payment",
          onClick: () => setCouponSheet(null),
        }}
        secondaryAction={{
          label: "Remove coupon",
          onClick: () => {
            setAppliedCoupon("");
            setCouponDiscountPaise(0);
            setCouponInput("");
            setCouponSheet(null);
          },
        }}
      />
      <StateBottomSheet
        open={couponSheet === "invalid"}
        onClose={() => setCouponSheet(null)}
        title="Coupon not valid"
        descriptionLines={[
          "We couldn't find that code.",
          "Check the spelling and try again.",
          "Your total has not changed.",
        ]}
        primaryAction={{
          label: "Try another code",
          onClick: () => setCouponSheet(null),
        }}
        secondaryAction={{
          label: "Continue without it",
          onClick: () => {
            setCouponInput("");
            setCouponSheet(null);
          },
        }}
      />
      <StateBottomSheet
        open={couponSheet === "expired"}
        onClose={() => setCouponSheet(null)}
        title="Coupon expired"
        descriptionLines={[
          "This code is no longer active.",
          "Try a different code.",
          "Your total has not changed.",
        ]}
        primaryAction={{
          label: "Try another code",
          onClick: () => setCouponSheet(null),
        }}
        secondaryAction={{
          label: "Continue without it",
          onClick: () => {
            setCouponInput("");
            setCouponSheet(null);
          },
        }}
      />
      <StateBottomSheet
        open={couponSheet === "min_order"}
        onClose={() => setCouponSheet(null)}
        title="Order too small"
        descriptionLines={[
          "This coupon needs a larger order.",
          `Your order: ${formatInrClean(displayToPayPaise)}.`,
        ]}
        primaryAction={{
          label: "Try another code",
          onClick: () => setCouponSheet(null),
        }}
        secondaryAction={{
          label: "Continue without it",
          onClick: () => {
            setCouponInput("");
            setCouponSheet(null);
          },
        }}
      />
      <StateBottomSheet
        open={paymentPendingOpen}
        onClose={() => setPaymentPendingOpen(false)}
        title="Payment pending"
        descriptionLines={[
          `We are confirming ${formatInrClean(displayToPayPaise)} with your bank.`,
          "Please don't pay again.",
          "This can take up to 20 minutes.",
        ]}
        primaryAction={{
          label: "Check status",
          onClick: () => setPaymentPendingOpen(false),
        }}
        secondaryAction={{
          label: "Contact support",
          href: "/profile/help",
        }}
      />
    </main>
  );
}
