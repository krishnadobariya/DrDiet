"use client";

import React from "react";

interface AdminErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export function AdminErrorState({
  title = "We couldn't load this page",
  description = "Nothing was changed. Check your connection and try again.\nIf it keeps happening, tell your system administrator.",
  onRetry,
}: AdminErrorStateProps) {
  return (
    <div className="flex min-h-[calc(100vh-116px)] items-center justify-center rounded-[18px] border border-[#ebe0c9] bg-white px-6 py-12">
      <div className="max-w-sm text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fde8e8] text-[20px] font-bold text-[#dc2626]">
          !
        </div>
        <h2 className="mt-4 text-[16px] font-semibold text-[#1a1818]">{title}</h2>
        <p className="mt-1.5 whitespace-pre-line text-[12.5px] leading-relaxed text-[#7b7b7b]">
          {description}
        </p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex cursor-pointer items-center justify-center rounded-full bg-[#414c3c] px-7 py-2.5 text-[12.5px] font-medium text-white transition hover:bg-[#353f31]"
          >
            Try again
          </button>
        ) : null}
      </div>
    </div>
  );
}
