"use client";

import React from "react";
import Link from "next/link";

interface SuccessToastProps {
  message: string;
  actionLabel?: "Undo" | "View";
  actionHref?: string;
  onAction?: () => void;
  onDismiss: () => void;
}

export function SuccessToast({
  message,
  actionLabel,
  actionHref,
  onAction,
  onDismiss,
}: SuccessToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 bottom-[78px] left-4 z-50 flex items-center justify-between gap-4 rounded-[12px] bg-[#414c3c] px-4 py-3 text-[13px] text-white shadow-lg sm:top-[84px] sm:right-8 sm:bottom-auto sm:left-auto sm:max-w-[380px]"
    >
      <div className="flex items-center gap-2.5">
        <svg
          className="h-4 w-4 shrink-0 text-[#e2e573]"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <circle cx="8" cy="8" r="6" />
          <path d="m5.5 8.2 1.7 1.7 3.3-3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="leading-[18px]">{message}</span>
      </div>
      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          onClick={onDismiss}
          className="shrink-0 text-[13px] font-medium text-[#e2e573] hover:underline"
        >
          {actionLabel}
        </Link>
      ) : actionLabel ? (
        <button
          type="button"
          onClick={() => {
            onAction?.();
            onDismiss();
          }}
          className="shrink-0 cursor-pointer text-[13px] font-medium text-[#e2e573] hover:underline"
        >
          {actionLabel}
        </button>
      ) : (
        <button
          type="button"
          aria-label="Dismiss"
          onClick={onDismiss}
          className="shrink-0 cursor-pointer text-[12px] text-[#e2e573]"
        >
          ✕
        </button>
      )}
    </div>
  );
}
