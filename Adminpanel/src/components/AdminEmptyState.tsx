"use client";

import React from "react";

interface AdminEmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function AdminEmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: AdminEmptyStateProps) {
  return (
    <div className="flex min-h-[calc(100vh-116px)] items-center justify-center rounded-[18px] border border-[#ebe0c9] bg-white px-6 py-12">
      <div className="max-w-sm text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e6f7ed] text-[20px] font-semibold text-[#16a34a]">
          ✓
        </div>
        <h2 className="mt-4 text-[16px] font-semibold text-[#1a1818]">{title}</h2>
        <p className="mt-1.5 whitespace-pre-line text-[12.5px] leading-relaxed text-[#7b7b7b]">
          {description}
        </p>
        {actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="mt-5 inline-flex cursor-pointer items-center justify-center rounded-full bg-[#414c3c] px-6 py-2.5 text-[12.5px] font-medium text-white transition hover:bg-[#353f31]"
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
