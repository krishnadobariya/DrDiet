"use client";

import React, { useState } from "react";
import type { CancellationRequestItem } from "@/models/wallet.model";
import { formatPaiseInr } from "@/lib/money";
import { EmptyState, ErrorState } from "@/components/StateBlocks";

export function AdminCancellationsView({
  initialRequests,
}: {
  initialRequests: CancellationRequestItem[];
}) {
  const [requests, setRequests] = useState<CancellationRequestItem[]>(initialRequests);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [waiveFlags, setWaiveFlags] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleReview(id: string, decision: "approve" | "reject") {
    setError(null);
    setNotice(null);
    const adminReason = reasons[id]?.trim() || (decision === "approve" ? "Approved by admin" : "");
    if (!adminReason) {
      setError("Please enter a reason before rejecting.");
      return;
    }

    const res = await fetch(`/api/admin/cancellations/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        decision,
        waiveFee: Boolean(waiveFlags[id]),
        adminReason,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message ?? "Could not process request.");
      return;
    }

    setNotice(`Cancellation ${decision}d.`);
    const refreshed = await fetch("/api/admin/cancellations").then((r) => r.json());
    if (refreshed.ok) {
      setRequests(refreshed.data);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[var(--text-primary)]">
        Cancellation Approvals &amp; Wallet Credits
      </h1>

      {error ? <ErrorState message={error} /> : null}
      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          {notice}
        </div>
      ) : null}

      {requests.length === 0 ? (
        <EmptyState
          title="No cancellation requests"
          description="Customer cancellation requests will appear here for Admin review."
        />
      ) : (
        <div className="space-y-4">
          {requests.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    Request {r.id.slice(0, 8)} ·{" "}
                    <span className="capitalize">{r.status.replaceAll("_", " ")}</span>
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Customer reason: &ldquo;{r.customerReason}&rdquo;
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p>
                    Eligible value: <strong>{formatPaiseInr(r.eligibleUnusedValuePaise)}</strong>
                  </p>
                  <p>
                    Credit: <strong>{formatPaiseInr(r.creditIssuedPaise)}</strong>
                  </p>
                </div>
              </div>

              <p className="text-xs text-[var(--text-secondary)]">
                Consumed: {r.consumedMeals} · Locked/Prep: {r.lockedOrPreparedMeals} · Eligible
                unused: {r.eligibleUnusedMeals} · Rate: {formatPaiseInr(r.effectiveRatePaise)}/meal
              </p>

              {r.status === "pending_admin_approval" ? (
                <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-3">
                  <input
                    placeholder="Admin reason (required)"
                    value={reasons[r.id] ?? ""}
                    onChange={(e) =>
                      setReasons((prev) => ({ ...prev, [r.id]: e.target.value }))
                    }
                    className="flex-1 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs"
                  />
                  <label className="flex items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={Boolean(waiveFlags[r.id])}
                      onChange={(e) =>
                        setWaiveFlags((prev) => ({ ...prev, [r.id]: e.target.checked }))
                      }
                    />
                    Waive ₹200 fee
                  </label>
                  <button
                    type="button"
                    onClick={() => handleReview(r.id, "approve")}
                    className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Approve &amp; Credit Wallet
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReview(r.id, "reject")}
                    className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Reject
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[var(--text-secondary)]">
                  Admin note: {r.adminReason ?? "—"}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
