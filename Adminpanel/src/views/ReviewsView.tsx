"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import type { MealReviewDto } from "@/services/support.service";

interface ReviewsViewProps {
  initialReviews: MealReviewDto[];
}

export function ReviewsView({ initialReviews }: ReviewsViewProps) {
  const [reviews, setReviews] = useState<MealReviewDto[]>(initialReviews);
  const [activeTab, setActiveTab] = useState<"Waiting" | "Published" | "Hidden">("Waiting");
  const [hideTarget, setHideTarget] = useState<MealReviewDto | null>(null);
  const [hideReason, setHideReason] = useState("");
  const [hideError, setHideError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refreshReviews = useCallback(async () => {
    const res = await fetch("/api/support/reviews", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as { reviews: MealReviewDto[] };
    setReviews(json.reviews);
  }, []);

  const counts = useMemo(
    () => ({
      Waiting: reviews.filter((r) => r.status === "Waiting").length,
      Published: reviews.filter((r) => r.status === "Published").length,
      Hidden: reviews.filter((r) => r.status === "Hidden").length,
    }),
    [reviews],
  );

  const filtered = useMemo(
    () => reviews.filter((r) => r.status === activeTab),
    [reviews, activeTab],
  );

  const moderateReview = async (
    reviewId: string,
    moderationStatus: "approved" | "rejected",
    reason: string,
  ) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/support/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewId, moderationStatus, reason }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Moderation failed");

      setHideTarget(null);
      setHideReason("");
      setHideError(null);
      showAdminToast(
        moderationStatus === "approved" ? "Review published" : "Review hidden",
        "Saved to Supabase customer_reviews.",
      );
      await refreshReviews();
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Moderation failed", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-full border border-[#ebe0c9] bg-white p-1">
          {(["Waiting", "Published", "Hidden"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`cursor-pointer rounded-full px-3.5 py-1 text-[11.5px] font-medium transition ${
                activeTab === tab
                  ? "bg-[#414c3c] text-white"
                  : "text-[#5a6554] hover:text-[#1a1818]"
              }`}
            >
              {tab} ({counts[tab]})
            </button>
          ))}
        </div>

        <Link
          href="/support"
          className="rounded-full border border-[#d6cfc0] bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
        >
          Back to support
        </Link>
      </div>

      <section className="rounded-[18px] border border-[#ebe0c9] bg-white p-5">
        {filtered.length === 0 ? (
          <AdminEmptyState
            title={`No ${activeTab.toLowerCase()} reviews`}
            description="Customer meal reviews will appear here for moderation."
          />
        ) : (
          <div className="divide-y divide-[#ebe0c9]/70">
            {filtered.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-[#1a1818]">
                    {r.mealName} · {"★".repeat(r.rating)}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#7b7b7b]">
                    {r.customerName} · {r.orderId} · {r.dateLabel}
                  </p>
                  {r.comment ? (
                    <p className="mt-1 text-[12.5px] text-[#1a1818]">{r.comment}</p>
                  ) : null}
                </div>

                <div className="flex items-center gap-2">
                  {r.status !== "Published" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void moderateReview(r.id, "approved", "Published by admin")}
                      className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-1.5 text-[11.5px] font-medium text-white hover:bg-[#343d30] disabled:opacity-50"
                    >
                      Publish
                    </button>
                  ) : null}
                  {r.status !== "Hidden" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setHideTarget(r)}
                      className="cursor-pointer rounded-full border border-[#dc2626] bg-white px-4 py-1.5 text-[11.5px] font-medium text-[#dc2626] hover:bg-[#fef2f2] disabled:opacity-50"
                    >
                      Hide
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmModal
        open={Boolean(hideTarget)}
        title={`Hide review for ${hideTarget?.mealName ?? ""}?`}
        description="Hidden reviews are not shown to customers."
        requireReason
        reasonLabel="Reason (required)"
        reasonPlaceholder="Why is this review being hidden?"
        reasonValue={hideReason}
        onReasonChange={(v) => {
          setHideReason(v);
          if (hideError) setHideError(null);
        }}
        errorMessage={hideError}
        cancelLabel="Cancel"
        confirmLabel={busy ? "Hiding..." : "Hide review"}
        variant="danger"
        onCancel={() => {
          if (!busy) {
            setHideTarget(null);
            setHideError(null);
          }
        }}
        onConfirm={() => {
          if (!hideTarget) return;
          if (!hideReason.trim()) {
            setHideError("Reason is required.");
            return;
          }
          void moderateReview(hideTarget.id, "rejected", hideReason.trim());
        }}
      />
    </div>
  );
}
