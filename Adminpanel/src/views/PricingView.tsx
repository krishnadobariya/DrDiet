"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { FormModal } from "@/components/FormModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { PricingBandDto, PricingPageDataDto } from "@/services/pricing.service";

function formatInr(paise: number): string {
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString("en-IN")}`;
}

function parseRupeesToPaise(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, "");
  if (!cleaned) return 0;
  return Number.parseInt(cleaned, 10) * 100;
}

interface PricingViewProps {
  initialData: PricingPageDataDto;
}

export function PricingView({ initialData }: PricingViewProps) {
  const [bands, setBands] = useState<PricingBandDto[]>(initialData.bands);
  const [isProposed, setIsProposed] = useState<boolean>(initialData.isProposed);
  const [effectiveFrom, setEffectiveFrom] = useState<string>(initialData.effectiveFrom);
  const [trialMealInput, setTrialMealInput] = useState<string>(
    String(Math.round(initialData.trialMealPaise / 100)),
  );
  const [gstPercentInput, setGstPercentInput] = useState<string>(String(initialData.gstPercent));
  const [legacyPackages, setLegacyPackages] = useState(initialData.legacyPackages);
  const [changeHistory, setChangeHistory] = useState<string[]>(initialData.changeHistory);

  const [previewMealsInput, setPreviewMealsInput] = useState<string>("22");
  const [approvedBy, setApprovedBy] = useState<string>(initialData.approvedBy);
  const [reason, setReason] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [publishBlockers, setPublishBlockers] = useState<string[] | null>(null);
  const [showPublishModal, setShowPublishModal] = useState(false);

  const [showAddBandModal, setShowAddBandModal] = useState(false);
  const [bandFrom, setBandFrom] = useState("");
  const [bandTo, setBandTo] = useState("");
  const [bandRate, setBandRate] = useState("");
  const [bandEffectiveFrom, setBandEffectiveFrom] = useState("");
  const [bandReason, setBandReason] = useState("");
  const [bandModalError, setBandModalError] = useState<string | null>(null);

  const refreshPricing = useCallback(async () => {
    try {
      const res = await fetch("/api/pricing", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as PricingPageDataDto;
      setBands(json.bands);
      setIsProposed(json.isProposed);
      setEffectiveFrom(json.effectiveFrom);
      setTrialMealInput(String(Math.round(json.trialMealPaise / 100)));
      setGstPercentInput(String(json.gstPercent));
      setApprovedBy(json.approvedBy);
      setLegacyPackages(json.legacyPackages);
      setChangeHistory(json.changeHistory);
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null =
      null;
    try {
      const supabase = createSupabaseBrowserClient();
      channel = supabase
        .channel("admin-pricing-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "pricing_bands" }, () => {
          void refreshPricing();
        })
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "subscription_plans" },
          () => {
            void refreshPricing();
          },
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
  }, [refreshPricing]);

  const gstPercent = useMemo(() => {
    const parsed = Number.parseInt(gstPercentInput.replace(/[^0-9]/g, ""), 10);
    return Number.isNaN(parsed) ? 0 : Math.min(28, parsed);
  }, [gstPercentInput]);

  const previewMeals = useMemo(() => {
    const parsed = Number.parseInt(previewMealsInput.replace(/[^0-9]/g, ""), 10);
    return Number.isNaN(parsed) || parsed < 1 ? 1 : parsed;
  }, [previewMealsInput]);

  const previewCalc = useMemo(() => {
    if (bands.length === 0) {
      return {
        bandLabel: "—",
        ratePerMealPaise: 0,
        basePaise: 0,
        gstPaise: 0,
        totalPaise: 0,
      };
    }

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

  const handleAddBandSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const minMeals = Number.parseInt(bandFrom.trim(), 10);
    const maxMeals = bandTo.trim() ? Number.parseInt(bandTo.trim(), 10) : null;
    const ratePaise = parseRupeesToPaise(bandRate);

    if (Number.isNaN(minMeals) || minMeals < 1) {
      setBandModalError("Enter a valid minimum meal count (at least 1).");
      return;
    }
    if (maxMeals !== null && (Number.isNaN(maxMeals) || maxMeals < minMeals)) {
      setBandModalError("Max meals must be greater than or equal to min meals.");
      return;
    }
    if (ratePaise <= 0) {
      setBandModalError("Enter a valid rate per meal in ₹.");
      return;
    }
    if (!bandReason.trim()) {
      setBandModalError("Reason is required for the audit log.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          minMeals,
          maxMeals,
          ratePerMealPaise: ratePaise,
          effectiveFrom: bandEffectiveFrom.trim() || null,
          reason: bandReason.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to add band");

      setShowAddBandModal(false);
      setBandFrom("");
      setBandTo("");
      setBandRate("");
      setBandEffectiveFrom("");
      setBandReason("");
      setBandModalError(null);
      showAdminToast("Band added", "Saved to Supabase pricing_bands.");
      await refreshPricing();
    } catch (err) {
      setBandModalError(err instanceof Error ? err.message : "Failed to add band");
    } finally {
      setSaving(false);
    }
  };

  const saveOrPublish = async (mode: "draft" | "publish") => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          bands: bands.map((b) => ({ id: b.id, ratePerMealPaise: b.ratePerMealPaise })),
          trialMealPaise: parseRupeesToPaise(trialMealInput),
          gstPercent,
          effectiveFrom: effectiveFrom.trim(),
          approvedBy: approvedBy.trim(),
          reason: reason.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to save pricing");

      setShowPublishModal(false);
      setPublishBlockers(null);
      setReason("");
      showAdminToast(
        mode === "publish" ? "Rate card published" : "Draft saved",
        mode === "publish"
          ? "Active pricing bands updated for Client checkout."
          : "Saved draft pricing to Supabase.",
      );
      await refreshPricing();
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Failed to save pricing", "error");
    } finally {
      setSaving(false);
    }
  };

  const handlePublishClick = () => {
    const missing: string[] = [];
    if (!approvedBy.trim()) missing.push("Enter who gave commercial approval.");
    if (!effectiveFrom.trim()) missing.push("Choose an Effective from date.");
    if (!reason.trim()) missing.push("Add a reason for the audit log.");
    if (missing.length > 0) {
      setPublishBlockers(missing);
      return;
    }
    setPublishBlockers(null);
    setShowPublishModal(true);
  };

  return (
    <div className="grid w-full grid-cols-1 gap-3.5 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_440px]">
      {/* Left Column */}
      <div className="space-y-3.5">
        {/* Volume Rate Card */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-semibold text-[#1a1818]">Volume rate card</h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${
                  isProposed
                    ? "bg-[#fef3c7] text-[#b45309]"
                    : "bg-[#dcfce7] text-[#15803d]"
                }`}
              >
                {isProposed ? "Proposed" : "Approved"}
              </span>
              <span className="text-[11.5px] text-[#7b7b7b]">
                {isProposed ? "Awaiting commercial approval" : "Live on Client checkout"}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setBandModalError(null);
                setShowAddBandModal(true);
              }}
              className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
            >
              + Add band
            </button>
          </div>

          <div className="mt-3 overflow-x-auto">
            {bands.length === 0 ? (
              <AdminEmptyState
                title="No pricing bands configured"
                description="Add a volume pricing band to configure meal rates."
              />
            ) : (
              <table className="w-full min-w-[520px] text-left text-[12px]">
                <thead>
                  <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                    <th className="pb-2 font-medium">Total meals</th>
                    <th className="pb-2 font-medium">Rate per meal</th>
                    <th className="pb-2 font-medium">Base price range</th>
                    <th className="pb-2 font-medium">Applies</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebe0c9]/70">
                  {bands.map((band) => {
                    const minTotal = band.minMeals * band.ratePerMealPaise;
                    const maxTotal = band.maxMeals ? band.maxMeals * band.ratePerMealPaise : null;
                    const rangeText = maxTotal
                      ? `${formatInr(minTotal)} – ${formatInr(maxTotal)}`
                      : `${formatInr(minTotal)} and above`;
                    return (
                      <tr key={band.id}>
                        <td className="py-2.5 font-medium text-[#1a1818]">{band.label}</td>
                        <td className="py-2.5">
                          <div className="relative inline-flex items-center">
                            <span className="pointer-events-none absolute left-2.5 text-[11.5px] text-[#7b7b7b]">
                              ₹
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label={`Rate per meal for ${band.label}`}
                              value={Math.round(band.ratePerMealPaise / 100)}
                              onChange={(e) => handleRateChange(band.id, e.target.value)}
                              className="w-[82px] rounded-lg border border-[#d6cfc0] py-1 pr-2 pl-6 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                            />
                          </div>
                        </td>
                        <td className="py-2.5 text-[#1a1818] tabular-nums">{rangeText}</td>
                        <td className="py-2.5 text-[#7b7b7b]">All meals in order</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#ebe0c9]/70 pt-3.5 sm:grid-cols-3">
            <div>
              <label htmlFor="pricing-effective" className="block text-[10.5px] text-[#7b7b7b]">
                Effective from
              </label>
              <input
                id="pricing-effective"
                type="date"
                value={effectiveFrom}
                onChange={(e) => {
                  setEffectiveFrom(e.target.value);
                  setPublishBlockers(null);
                }}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="pricing-trial" className="block text-[10.5px] text-[#7b7b7b]">
                Trial meal (one-time)
              </label>
              <div className="relative mt-1">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[12px] text-[#7b7b7b]">
                  ₹
                </span>
                <input
                  id="pricing-trial"
                  type="text"
                  inputMode="numeric"
                  value={trialMealInput}
                  onChange={(e) => setTrialMealInput(e.target.value)}
                  className="w-full rounded-lg border border-[#d6cfc0] py-1.5 pr-2.5 pl-6 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pricing-gst" className="block text-[10.5px] text-[#7b7b7b]">
                GST
              </label>
              <div className="relative mt-1">
                <input
                  id="pricing-gst"
                  type="text"
                  inputMode="numeric"
                  value={gstPercentInput}
                  onChange={(e) => setGstPercentInput(e.target.value)}
                  className="w-full rounded-lg border border-[#d6cfc0] py-1.5 pr-7 pl-2.5 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                />
                <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[12px] text-[#7b7b7b]">
                  %
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* A larger order can cost less */}
        <section className="rounded-[16px] border border-[#f3d9a4] bg-[#fef7e6] px-5 py-3.5">
          <h3 className="text-[13px] font-semibold text-[#92400e]">
            A larger order can cost less
          </h3>
          <p className="mt-1 text-[11.5px] leading-relaxed text-[#78350f]">
            One band rate applies to every meal in an order (not marginal). Crossing into a larger
            band reduces the per-meal rate for all meals in that subscription.
          </p>
        </section>

        {/* Legacy packages */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Legacy packages</h2>
          <p className="mt-0.5 text-[11.5px] text-[#7b7b7b]">
            Existing paid subscribers keep these until their entitlement ends. Not sold to new
            customers.
          </p>
          {legacyPackages.length === 0 ? (
            <p className="mt-3 text-[12px] text-[#7b7b7b]">No legacy packages configured.</p>
          ) : (
            <div className="mt-3 divide-y divide-[#ebe0c9]/70 text-[12.5px]">
              {legacyPackages.map((pkg) => (
                <div key={pkg.id} className="flex items-center justify-between py-2.5">
                  <span className="font-medium text-[#1a1818]">{pkg.meals}</span>
                  <div className="flex items-center gap-4">
                    <span className="font-medium text-[#1a1818] tabular-nums">
                      {formatInr(pkg.pricePaise)}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${
                        pkg.isActive
                          ? "bg-[#dcfce7] text-[#15803d]"
                          : "bg-[#f1ede3] text-[#7b7b7b]"
                      }`}
                    >
                      {pkg.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Right Column */}
      <aside className="space-y-3.5">
        {/* Price preview */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Price preview</h2>
          <div className="mt-2.5">
            <label htmlFor="preview-meals" className="block text-[10.5px] text-[#7b7b7b]">
              Total meals
            </label>
            <input
              id="preview-meals"
              type="text"
              inputMode="numeric"
              value={previewMealsInput}
              onChange={(e) => setPreviewMealsInput(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12.5px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
            />
          </div>

          <dl className="mt-3 space-y-1.5 text-[12px]">
            <div className="flex justify-between">
              <dt className="text-[#7b7b7b]">Applied band</dt>
              <dd className="font-medium text-[#1a1818]">{previewCalc.bandLabel}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#7b7b7b]">Rate per meal</dt>
              <dd className="font-medium text-[#1a1818] tabular-nums">
                {formatInr(previewCalc.ratePerMealPaise)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#7b7b7b]">Base price</dt>
              <dd className="font-medium text-[#1a1818] tabular-nums">
                {formatInr(previewCalc.basePaise)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#7b7b7b]">GST {gstPercent}%</dt>
              <dd className="font-medium text-[#1a1818] tabular-nums">
                {formatInr(previewCalc.gstPaise)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-[#ebe0c9] pt-2 text-[14px] font-semibold">
              <dt className="text-[#1a1818]">Customer pays</dt>
              <dd className="text-[#1a1818] tabular-nums">{formatInr(previewCalc.totalPaise)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-[10.5px] text-[#8d887e]">
            Checkout calculates the final price on the server.
          </p>
        </section>

        {/* Publish changes */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Publish changes</h2>
          <p className="mt-0.5 text-[11px] text-[#7b7b7b]">
            Changes never alter paid subscriptions.
          </p>

          <div className="mt-3 space-y-2.5">
            <div>
              <label htmlFor="pricing-approved" className="block text-[10.5px] text-[#7b7b7b]">
                Approved by
              </label>
              <input
                id="pricing-approved"
                type="text"
                value={approvedBy}
                onChange={(e) => {
                  setApprovedBy(e.target.value);
                  setPublishBlockers(null);
                }}
                placeholder="Commercial approver name"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="pricing-reason" className="block text-[10.5px] text-[#7b7b7b]">
                Reason for change
              </label>
              <input
                id="pricing-reason"
                type="text"
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setPublishBlockers(null);
                }}
                placeholder="Add a reason for the audit log"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            {publishBlockers ? (
              <div className="rounded-xl bg-[#fef2f2] px-3 py-2 text-[11px] text-[#dc2626]">
                {publishBlockers.map((b) => (
                  <p key={b}>• {b}</p>
                ))}
              </div>
            ) : null}

            <button
              type="button"
              disabled={saving}
              onClick={() => void saveOrPublish("draft")}
              className="w-full cursor-pointer rounded-full border border-[#414c3c] bg-white py-2 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save draft"}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handlePublishClick}
              className={`w-full cursor-pointer rounded-full py-2 text-[12px] font-medium transition ${
                canPublish
                  ? "bg-[#414c3c] text-white hover:bg-[#343d30]"
                  : "bg-[#d6cfc0] text-[#7b7b7b]"
              }`}
            >
              Publish rate card
            </button>

            <p className="text-[10.5px] text-[#8d887e]">
              Publishing needs commercial approval and a date.
            </p>
          </div>

          <div className="mt-4 border-t border-[#ebe0c9] pt-3">
            <h3 className="text-[12px] font-semibold text-[#1a1818]">Change history</h3>
            {changeHistory.length === 0 ? (
              <p className="mt-1 text-[11px] text-[#8d887e]">No published changes yet</p>
            ) : (
              <ul className="mt-1.5 space-y-1 text-[11px] text-[#5a6554]">
                {changeHistory.map((item, idx) => (
                  <li key={`${item}-${idx}`}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </aside>

      {/* Add Band Modal */}
      <FormModal
        open={showAddBandModal}
        title="Add pricing band"
        submitLabel={saving ? "Adding..." : "Add band"}
        onCancel={() => setShowAddBandModal(false)}
        onSubmit={(e) => void handleAddBandSubmit(e)}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11.5px] font-medium text-[#1a1818]">Min meals *</label>
              <input
                type="number"
                required
                min={1}
                value={bandFrom}
                onChange={(e) => setBandFrom(e.target.value)}
                placeholder="e.g. 1"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="block text-[11.5px] font-medium text-[#1a1818]">
                Max meals (blank = +)
              </label>
              <input
                type="number"
                min={1}
                value={bandTo}
                onChange={(e) => setBandTo(e.target.value)}
                placeholder="e.g. 14"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11.5px] font-medium text-[#1a1818]">
                Rate per meal (₹) *
              </label>
              <input
                type="number"
                required
                min={1}
                value={bandRate}
                onChange={(e) => setBandRate(e.target.value)}
                placeholder="e.g. 260"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="block text-[11.5px] font-medium text-[#1a1818]">
                Effective from
              </label>
              <input
                type="date"
                value={bandEffectiveFrom}
                onChange={(e) => setBandEffectiveFrom(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11.5px] font-medium text-[#1a1818]">
              Reason for audit log *
            </label>
            <input
              type="text"
              required
              value={bandReason}
              onChange={(e) => setBandReason(e.target.value)}
              placeholder="e.g. New Q1 volume tier"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
            />
          </div>

          {bandModalError ? (
            <p className="text-[11.5px] font-medium text-[#dc2626]">{bandModalError}</p>
          ) : null}
        </div>
      </FormModal>

      {/* Confirm Publish Rate Card */}
      <ConfirmModal
        open={showPublishModal}
        title="Publish rate card to Client checkout?"
        description="New subscriptions will use these rates from the effective date. Existing paid subscriptions are never altered."
        cancelLabel="Cancel"
        confirmLabel={saving ? "Publishing..." : "Publish rate card"}
        variant="primary"
        onCancel={() => {
          if (!saving) setShowPublishModal(false);
        }}
        onConfirm={() => void saveOrPublish("publish")}
      />
    </div>
  );
}
