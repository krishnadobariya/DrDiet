"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";

type ReviewStatus = "Waiting" | "Published" | "Hidden";

interface MealReview {
  id: string;
  mealName: string;
  rating: number;
  orderId: string;
  dateLabel: string;
  comment: string;
  status: ReviewStatus;
  hideReason?: string;
}

const INITIAL_REVIEWS: MealReview[] = [
  {
    id: "RV-1",
    mealName: "Paneer Biryani",
    rating: 4,
    orderId: "O-26990",
    dateLabel: "25 Jan",
    comment: "Sample comment: good flavour, a little spicy.",
    status: "Waiting",
  },
  {
    id: "RV-2",
    mealName: "Egg Bhurji Wrap",
    rating: 2,
    orderId: "O-27012",
    dateLabel: "26 Jan",
    comment: "Sample comment: the wrap arrived cold.",
    status: "Waiting",
  },
  {
    id: "RV-3",
    mealName: "Paneer Tikka Salad",
    rating: 5,
    orderId: "O-27031",
    dateLabel: "26 Jan",
    comment: "Sample comment: fresh and filling.",
    status: "Waiting",
  },
];

export function ReviewsView() {
  const [reviews, setReviews] = useState<MealReview[]>(INITIAL_REVIEWS);
  const [activeTab, setActiveTab] = useState<ReviewStatus>("Waiting");
  const [hideTarget, setHideTarget] = useState<MealReview | null>(null);
  const [hideReason, setHideReason] = useState("");
  const [hideError, setHideError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      Waiting: reviews.filter((r) => r.status === "Waiting").length,
      Published: reviews.filter((r) => r.status === "Published").length,
      Hidden: reviews.filter((r) => r.status === "Hidden").length,
    }),
    [reviews],
  );

  const visibleReviews = useMemo(
    () => reviews.filter((r) => r.status === activeTab),
    [reviews, activeTab],
  );

  const handlePublish = (review: MealReview) => {
    setReviews((prev) =>
      prev.map((r) => (r.id === review.id ? { ...r, status: "Published" } : r)),
    );
    setToast(`Published review for ${review.mealName} (${review.orderId}).`);
  };

  const executeHide = () => {
    if (!hideTarget) return;
    if (!hideReason.trim()) {
      setHideError("A reason is required to hide a review.");
      return;
    }
    setReviews((prev) =>
      prev.map((r) =>
        r.id === hideTarget.id
          ? { ...r, status: "Hidden", hideReason: hideReason.trim() }
          : r,
      ),
    );
    setToast(`Hid review for ${hideTarget.mealName} (${hideReason.trim()}).`);
    setHideTarget(null);
    setHideReason("");
    setHideError(null);
  };

  return (
    <div className="flex flex-col gap-3.5 lg:min-h-[calc(100vh-84px)]">
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div role="tablist" aria-label="Review status filter" className="flex flex-wrap gap-2">
          {(
            [
              { key: "Waiting", label: `Waiting (${counts.Waiting})` },
              {
                key: "Published",
                label: counts.Published > 0 ? `Published (${counts.Published})` : "Published",
              },
              {
                key: "Hidden",
                label: counts.Hidden > 0 ? `Hidden (${counts.Hidden})` : "Hidden",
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
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-full px-4 py-1.5 text-[12px] font-medium transition ${
                  active
                    ? "bg-[#414c3c] text-white"
                    : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <Link
          href="/support"
          className="rounded-full border border-[#414c3c]/60 bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
        >
          Back to support
        </Link>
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

      {/* Main Queue Card */}
      <section
        aria-label="Reviews queue"
        className="flex-1 rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4"
      >
        <h2 className="text-[15px] font-semibold text-[#1a1818]">
          {activeTab === "Waiting"
            ? "Waiting for review"
            : activeTab === "Published"
              ? "Published reviews"
              : "Hidden reviews"}
        </h2>

        <div className="mt-3 space-y-3">
          {visibleReviews.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#d6cfc0] bg-[#fcfaf6] p-8 text-center text-[13px] text-[#7b7b7b]">
              No reviews in {activeTab}.
            </div>
          ) : (
            visibleReviews.map((r) => (
              <article
                key={r.id}
                className="rounded-2xl border border-[#ebe0c9] bg-white px-4 py-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-6">
                      <h3 className="text-[13.5px] font-semibold text-[#1a1818]">{r.mealName}</h3>
                      <span className="text-[12.5px] font-semibold text-[#b45309]">
                        {r.rating} of 5
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#7b7b7b]">
                      {r.orderId} · {r.dateLabel}
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[12.5px] text-[#1a1818]">
                    {r.comment}
                    {r.hideReason ? (
                      <span className="ml-2 text-[11.5px] text-[#7b7b7b]">
                        (Hidden: {r.hideReason})
                      </span>
                    ) : null}
                  </p>

                  {r.status === "Waiting" ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHideTarget(r);
                          setHideReason("");
                          setHideError(null);
                        }}
                        className="w-[96px] rounded-full border border-[#414c3c]/60 bg-white py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
                      >
                        Hide
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePublish(r)}
                        className="w-[96px] rounded-full bg-[#414c3c] py-1.5 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
                      >
                        Publish
                      </button>
                    </div>
                  ) : null}
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      {/* Moderation Rules Card */}
      <section
        aria-label="Moderation rules"
        className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4"
      >
        <h2 className="text-[15px] font-semibold text-[#1a1818]">Moderation rules</h2>
        <ul className="mt-2 space-y-1.5 text-[12.5px] text-[#5a6554]">
          <li>Publishing shows the review to other customers.</li>
          <li>Hiding keeps the record and needs a reason.</li>
          <li>Rules for what may be hidden still need business approval.</li>
        </ul>
      </section>

      {/* Hide Review Modal */}
      <ConfirmModal
        open={Boolean(hideTarget)}
        title={hideTarget ? `Hide review for ${hideTarget.mealName}?` : "Hide review?"}
        description="Hiding keeps the record in the audit log. It will not be shown to customers."
        requireReason
        reasonLabel="Reason (required)"
        reasonPlaceholder="Why is this review being hidden?"
        reasonValue={hideReason}
        onReasonChange={(val) => {
          setHideReason(val);
          if (hideError) setHideError(null);
        }}
        errorMessage={hideError}
        cancelLabel="Cancel"
        confirmLabel="Hide review"
        variant="danger"
        onCancel={() => {
          setHideTarget(null);
          setHideError(null);
        }}
        onConfirm={executeHide}
      />
    </div>
  );
}
