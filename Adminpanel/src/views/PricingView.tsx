"use client";

import React, { useMemo, useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { FormModal } from "@/components/FormModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";

interface PricingBand {
  id: string;
  label: string;
  minMeals: number;
  maxMeals: number | null;
  ratePerMealPaise: number;
}

const INITIAL_BANDS: PricingBand[] = [
  { id: "b1", label: "1–14 meals", minMeals: 1, maxMeals: 14, ratePerMealPaise: 26_000 },
  { id: "b2", label: "15–29 meals", minMeals: 15, maxMeals: 29, ratePerMealPaise: 24_000 },
  { id: "b3", label: "30–59 meals", minMeals: 30, maxMeals: 59, ratePerMealPaise: 23_000 },
  { id: "b4", label: "60–89 meals", minMeals: 60, maxMeals: 89, ratePerMealPaise: 22_000 },
  { id: "b5", label: "90+ meals", minMeals: 90, maxMeals: null, ratePerMealPaise: 20_000 },
];

const LEGACY_PACKAGES = [
  { meals: "15 meals", pricePaise: 349_900 },
  { meals: "30 meals", pricePaise: 599_900 },
  { meals: "60 meals", pricePaise: 1_249_900 },
  { meals: "90 meals", pricePaise: 1_755_000 },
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

export function PricingView() {
  const [bands, setBands] = useState<PricingBand[]>(INITIAL_BANDS);
  const [effectiveFrom, setEffectiveFrom] = useState<string>("");
  const [trialMealInput, setTrialMealInput] = useState<string>("99");
  const [gstPercentInput, setGstPercentInput] = useState<string>("5");

  const [previewMealsInput, setPreviewMealsInput] = useState<string>("22");
  const [approvedBy, setApprovedBy] = useState<string>("");
  const [reason, setReason] = useState<string>("");
  const [changeHistory, setChangeHistory] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [publishBlockers, setPublishBlockers] = useState<string[] | null>(null);

  const gstPercent = useMemo(() => {
    const parsed = Number.parseInt(gstPercentInput.replace(/[^0-9]/g, ""), 10);
    return Number.isNaN(parsed) ? 0 : Math.min(28, parsed);
  }, [gstPercentInput]);

  const previewMeals = useMemo(() => {
    const parsed = Number.parseInt(previewMealsInput.replace(/[^0-9]/g, ""), 10);
    return Number.isNaN(parsed) || parsed < 1 ? 1 : parsed;
  }, [previewMealsInput]);

  const previewCalc = useMemo(() => {
    const matchedBand =
      bands.find(
        (b) => previewMeals >= b.minMeals && (b.maxMeals === null || previewMeals <= b.maxMeals),
      ) ?? bands[bands.length - 1]!;

    const basePaise = previewMeals * matchedBand.ratePerMealPaise;
    const gstPaise = Math.round((basePaise * gstPercent) / 100);
    const totalPaise = basePaise + gstPaise;

    return {
      bandLabel: matchedBand.label,
      ratePerMealPaise: matchedBand.ratePerMealPaise,
      basePaise,
      gstPaise,
      totalPaise,
    };
  }, [bands, previewMeals, gstPercent]);

  const canPublish =
    approvedBy.trim().length > 0 && effectiveFrom.trim().length > 0 && reason.trim().length > 0;

  const handleRateChange = (id: string, value: string) => {
    const nextPaise = parseRupeesToPaise(value);
    setBands((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ratePerMealPaise: nextPaise } : b)),
    );
  };

  const [showAddBandModal, setShowAddBandModal] = useState(false);
  const [bandFrom, setBandFrom] = useState("");
  const [bandTo, setBandTo] = useState("");
  const [bandRate, setBandRate] = useState("");
  const [bandEffectiveFrom, setBandEffectiveFrom] = useState("");
  const [bandReason, setBandReason] = useState("");
  const [bandModalError, setBandModalError] = useState<string | null>(null);

  const handleAddBand = () => {
    setBandModalError(null);
    setShowAddBandModal(true);
  };

  const handleAddBandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const minMeals = Number.parseInt(bandFrom.trim(), 10);
    const maxMeals = bandTo.trim() ? Number.parseInt(bandTo.trim(), 10) : null;
    const rateRupees = Number.parseInt(bandRate.replace(/[^\d]/g, ""), 10);
    if (
      Number.isNaN(minMeals) ||
      minMeals <= 0 ||
      Number.isNaN(rateRupees) ||
      rateRupees <= 0 ||
      !bandEffectiveFrom.trim() ||
      !bandReason.trim()
    ) {
      setBandModalError("Please fill in from meals, rate per meal, effective date, and reason.");
      return;
    }
    const label = maxMeals !== null ? `${minMeals}–${maxMeals} meals` : `${minMeals}+ meals`;
    const newBand: PricingBand = {
      id: `b-${Date.now()}`,
      label,
      minMeals,
      maxMeals,
      ratePerMealPaise: rateRupees * 100,
    };
    setBands((prev) => [...prev, newBand].sort((a, b) => a.minMeals - b.minMeals));
    showAdminToast("Band saved as draft", "Publish the rate card after approval.");
    setToast(`Saved draft band ${label} at ₹${rateRupees}/meal (${bandReason.trim()}).`);
    setBandFrom("");
    setBandTo("");
    setBandRate("");
    setBandEffectiveFrom("");
    setBandReason("");
    setBandModalError(null);
    setShowAddBandModal(false);
  };

  const handleSaveDraft = () => {
    setToast(
      `Saved rate card draft (Trial meal ₹${trialMealInput || "0"}, GST ${gstPercent}%).`,
    );
  };

  const handlePublish = () => {
    const blockers: string[] = [];
    if (!approvedBy.trim()) {
      blockers.push("Commercial approval is not recorded.");
    }
    if (!effectiveFrom.trim()) {
      blockers.push("No effective date is set.");
    }
    if (!reason.trim()) {
      blockers.push("Reason for change is not recorded.");
    }
    if (blockers.length > 0) {
      setPublishBlockers(blockers);
      return;
    }
    const entry = `Published by ${approvedBy.trim()} · effective ${effectiveFrom.trim()} (${reason.trim()})`;
    setChangeHistory((prev) => [entry, ...prev]);
    setReason("");
    setToast("Rate card published. Existing paid subscriptions remain unchanged.");
  };

  if (bands.length === 0 && !showAddBandModal) {
    return (
      <AdminEmptyState
        title="No price bands yet"
        description="Customers cannot buy a plan until a rate is set."
        actionLabel="+ Add band"
        onAction={handleAddBand}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3.5 lg:min-h-[calc(100vh-84px)] lg:flex-row lg:items-stretch">
      {/* Left Column */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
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

        {/* Volume Rate Card */}
        <section
          aria-label="Volume rate card"
          className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Volume rate card</h2>
              <span className="rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[10.5px] font-medium text-[#b45309]">
                Proposed
              </span>
              <span className="text-[11px] text-[#7b7b7b]">Awaiting commercial approval</span>
            </div>

            <button
              type="button"
              onClick={handleAddBand}
              className="rounded-full border border-[#414c3c]/60 bg-white px-3.5 py-1 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
            >
              + Add band
            </button>
          </div>

          <div className="mt-2.5 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                  <th className="pb-1.5 font-medium">Total meals</th>
                  <th className="pb-1.5 font-medium">Rate per meal</th>
                  <th className="pb-1.5 font-medium">Base price range</th>
                  <th className="pb-1.5 font-medium">Applies</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {bands.map((band) => {
                  const minTotal = band.minMeals * band.ratePerMealPaise;
                  const rangeText =
                    band.maxMeals !== null
                      ? `${formatInr(minTotal)} – ${formatInr(band.maxMeals * band.ratePerMealPaise)}`
                      : `${formatInr(minTotal)} and above`;

                  return (
                    <tr key={band.id}>
                      <td className="py-1.5 font-medium text-[#1a1818]">{band.label}</td>
                      <td className="py-1.5">
                        <div className="relative w-[84px]">
                          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[11.5px] text-[#7b7b7b]">
                            ₹
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label={`Rate per meal for ${band.label}`}
                            value={String(Math.round(band.ratePerMealPaise / 100))}
                            onChange={(e) => handleRateChange(band.id, e.target.value)}
                            className="w-full rounded-lg border border-[#d6cfc0] py-1 pr-2 pl-6 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                          />
                        </div>
                      </td>
                      <td className="py-1.5 text-[#1a1818] tabular-nums">{rangeText}</td>
                      <td className="py-1.5 text-[#7b7b7b]">All meals in order</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Bottom 3 Inputs */}
          <div className="mt-2.5 grid grid-cols-1 gap-3 border-t border-[#ebe0c9]/70 pt-2.5 sm:grid-cols-3">
            <div>
              <label htmlFor="eff-from" className="block text-[10.5px] text-[#7b7b7b]">
                Effective from
              </label>
              <input
                id="eff-from"
                type="text"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                placeholder="Not set"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="trial-meal" className="block text-[10.5px] text-[#7b7b7b]">
                Trial meal (one-time)
              </label>
              <div className="relative mt-1">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[12px] text-[#7b7b7b]">
                  ₹
                </span>
                <input
                  id="trial-meal"
                  type="text"
                  inputMode="numeric"
                  value={trialMealInput}
                  onChange={(e) => setTrialMealInput(e.target.value.replace(/[^0-9]/g, ""))}
                  className="w-full rounded-lg border border-[#d6cfc0] py-1.5 pr-2.5 pl-6 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label htmlFor="gst-pct" className="block text-[10.5px] text-[#7b7b7b]">
                GST
              </label>
              <div className="relative mt-1">
                <input
                  id="gst-pct"
                  type="text"
                  inputMode="numeric"
                  value={gstPercentInput}
                  onChange={(e) => setGstPercentInput(e.target.value.replace(/[^0-9]/g, ""))}
                  className="w-full rounded-lg border border-[#d6cfc0] py-1.5 pr-7 pl-2.5 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                />
                <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[12px] text-[#7b7b7b]">
                  %
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Callout Banner */}
        <section
          aria-label="Volume pricing rule explanation"
          className="rounded-[16px] border border-[#f2dfb3] bg-[#fdf5df] px-5 py-3"
        >
          <p className="text-[12.5px] font-semibold text-[#b45309]">
            A larger order can cost less
          </p>
          <p className="mt-1 text-[11.5px] leading-[17px] text-[#1a1818]">
            14 meals = ₹3,640 but 15 meals = ₹3,600. The same happens at 30, 60 and 90 meals:
            <br />
            29 = ₹6,960 vs 30 = ₹6,900 · 59 = ₹13,570 vs 60 = ₹13,200 · 89 = ₹19,580 vs 90 =
            ₹18,000
          </p>
          <p className="mt-1 text-[10.5px] text-[#7b7b7b]">
            This follows the PRD rule that one rate applies to every meal.
          </p>
        </section>

        {/* Legacy Packages */}
        <section
          aria-label="Legacy packages"
          className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5"
        >
          <h2 className="text-[14px] font-semibold text-[#1a1818]">Legacy packages</h2>
          <p className="mt-0.5 text-[10.5px] text-[#7b7b7b]">
            Existing paid subscribers keep these until their entitlement ends. Not sold to new
            customers.
          </p>

          <div className="mt-2 divide-y divide-[#ebe0c9]/70 text-[12px]">
            {LEGACY_PACKAGES.map((pkg) => (
              <div
                key={pkg.meals}
                className="grid grid-cols-[120px_120px_1fr] items-center py-1.5"
              >
                <span className="font-medium text-[#1a1818]">{pkg.meals}</span>
                <span className="text-[#1a1818] tabular-nums">{formatInr(pkg.pricePaise)}</span>
                <div>
                  <span className="inline-flex rounded-full bg-[#f1ede3] px-2.5 py-0.5 text-[10px] font-medium text-[#7b7b7b]">
                    Inactive
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Right Column */}
      <aside
        aria-label="Price preview and publish controls"
        className="flex w-full shrink-0 flex-col gap-3.5 lg:w-[310px] xl:w-[330px]"
      >
        {/* Price Preview Card */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
          <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Price preview</h2>

          <div className="mt-2">
            <label htmlFor="preview-meals" className="block text-[10.5px] text-[#7b7b7b]">
              Total meals
            </label>
            <input
              id="preview-meals"
              type="text"
              inputMode="numeric"
              value={previewMealsInput}
              onChange={(e) => setPreviewMealsInput(e.target.value.replace(/[^0-9]/g, ""))}
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
            />
          </div>

          <dl className="mt-3 space-y-1.5 text-[12px]">
            <div className="flex items-center justify-between">
              <dt className="text-[#7b7b7b]">Applied band</dt>
              <dd className="font-medium text-[#1a1818]">{previewCalc.bandLabel}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#7b7b7b]">Rate per meal</dt>
              <dd className="font-medium text-[#1a1818] tabular-nums">
                {formatInr(previewCalc.ratePerMealPaise)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#7b7b7b]">Base price</dt>
              <dd className="font-medium text-[#1a1818] tabular-nums">
                {formatInr(previewCalc.basePaise)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#7b7b7b]">Coupon discount</dt>
              <dd className="text-[#5a6554] tabular-nums">- ₹0</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#7b7b7b]">Wallet redemption</dt>
              <dd className="text-[#5a6554] tabular-nums">- ₹0</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#7b7b7b]">GST {gstPercent}%</dt>
              <dd className="font-medium text-[#1a1818] tabular-nums">
                {formatInr(previewCalc.gstPaise)}
              </dd>
            </div>
          </dl>

          <hr className="my-2.5 border-[#ebe0c9]" />

          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#1a1818]">Customer pays</span>
            <span className="text-[19px] font-semibold text-[#1a1818] tabular-nums">
              {formatInr(previewCalc.totalPaise)}
            </span>
          </div>

          <p className="mt-1.5 text-[10.5px] text-[#8d887e]">
            Checkout calculates the final price on the server.
          </p>
        </section>

        {/* Publish Changes Card */}
        <section className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
          <div className="space-y-2.5">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Publish changes</h2>
              <p className="mt-0.5 text-[11px] text-[#7b7b7b]">
                Changes never alter paid subscriptions.
              </p>
            </div>

            <div>
              <label htmlFor="approved-by" className="block text-[10.5px] text-[#7b7b7b]">
                Approved by
              </label>
              <input
                id="approved-by"
                type="text"
                value={approvedBy}
                onChange={(e) => setApprovedBy(e.target.value)}
                placeholder="Not yet approved"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="price-reason" className="block text-[10.5px] text-[#7b7b7b]">
                Reason for change
              </label>
              <input
                id="price-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Add a reason for the audit log"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleSaveDraft}
                className="w-full rounded-full border border-[#414c3c]/60 bg-white py-2 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
              >
                Save draft
              </button>
              <button
                type="button"
                onClick={handlePublish}
                className={`w-full rounded-full py-2 text-[12px] font-medium transition ${
                  canPublish
                    ? "bg-[#414c3c] text-white hover:bg-[#343d30]"
                    : "bg-[#f3efe6] text-[#7b7b7b] hover:bg-[#ebe5d6]"
                }`}
              >
                Publish rate card
              </button>
            </div>

            <p className="text-[10.5px] text-[#8d887e]">
              Publishing needs commercial approval and a date.
            </p>
          </div>

          <div className="mt-3 border-t border-[#ebe0c9]/70 pt-2.5">
            <p className="text-[11.5px] font-semibold text-[#1a1818]">Change history</p>
            {changeHistory.length === 0 ? (
              <p className="mt-0.5 text-[10.5px] text-[#8d887e]">No published changes yet</p>
            ) : (
              <ul className="mt-1 space-y-0.5 text-[10.5px] text-[#5a6554]">
                {changeHistory.slice(0, 2).map((item, idx) => (
                  <li key={`${item}-${idx}`} className="truncate" title={item}>
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </aside>

      {/* Popup - Rate card cannot be published */}
      <ConfirmModal
        open={Boolean(publishBlockers)}
        title="The rate card can't be published yet"
        description="Paid subscriptions are never changed by a new rate card."
        warningItems={publishBlockers ?? []}
        cancelLabel="Close"
        confirmLabel="Close"
        hideConfirm
        onCancel={() => setPublishBlockers(null)}
        onConfirm={() => setPublishBlockers(null)}
      />

      {/* Popup - Add price band */}
      <FormModal
        open={showAddBandModal}
        title="Add a price band"
        cancelLabel="Cancel"
        submitLabel="Save as draft"
        onCancel={() => {
          setShowAddBandModal(false);
          setBandModalError(null);
        }}
        onSubmit={handleAddBandSubmit}
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ab-from" className="block text-[11px] text-[#7b7b7b]">
              From meals *
            </label>
            <input
              id="ab-from"
              type="text"
              inputMode="numeric"
              value={bandFrom}
              onChange={(e) => setBandFrom(e.target.value)}
              placeholder="For example, 120"
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="ab-to" className="block text-[11px] text-[#7b7b7b]">
              To meals
            </label>
            <input
              id="ab-to"
              type="text"
              inputMode="numeric"
              value={bandTo}
              onChange={(e) => setBandTo(e.target.value)}
              placeholder="No upper limit"
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ab-rate" className="block text-[11px] text-[#7b7b7b]">
              Rate per meal *
            </label>
            <input
              id="ab-rate"
              type="text"
              inputMode="numeric"
              value={bandRate}
              onChange={(e) => setBandRate(e.target.value)}
              placeholder="₹"
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="ab-eff" className="block text-[11px] text-[#7b7b7b]">
              Effective from *
            </label>
            <input
              id="ab-eff"
              type="text"
              value={bandEffectiveFrom}
              onChange={(e) => setBandEffectiveFrom(e.target.value)}
              placeholder="Select date"
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="ab-reason" className="block text-[11px] text-[#7b7b7b]">
            Reason for change *
          </label>
          <input
            id="ab-reason"
            type="text"
            value={bandReason}
            onChange={(e) => setBandReason(e.target.value)}
            placeholder="Add a reason for the audit log"
            className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
          />
        </div>

        <p className="text-[11px] text-[#8d887e]">
          Bands cannot overlap. Paid plans keep their rate.
        </p>

        {bandModalError ? (
          <p className="text-[11px] font-medium text-[#dc2626]">{bandModalError}</p>
        ) : null}
      </FormModal>
    </div>
  );
}
