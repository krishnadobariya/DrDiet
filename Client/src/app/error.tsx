"use client";

import React from "react";
import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f8f4ec] px-5 text-center sm:min-h-[calc(100vh-72px)] sm:px-4">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#fde8e8] text-[#991b1b]">
        <svg
          className="h-6 w-6"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5M12 16h.01" />
        </svg>
      </div>
      <h1 className="mt-4 text-[16px] font-medium text-[#1a1818]">Something went wrong</h1>
      <p className="mt-1 max-w-[340px] text-[12px] leading-[18px] text-[#7b7b7b]">
        We couldn&apos;t load this page. Please try again in a moment.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="mt-5 inline-flex w-full max-w-[320px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#414c3c] px-6 py-2.5 text-[13px] font-medium text-white hover:bg-[#353f31] sm:w-auto sm:max-w-none"
      >
        <span>Try Again</span>
        <svg
          className="h-3.5 w-3.5"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M3.5 7a4.5 4.5 0 0 1 7.7-3.1L12.5 5M12.5 2.5V5H10" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12.5 9a4.5 4.5 0 0 1-7.7 3.1L3.5 11M3.5 13.5V11H6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <Link
        href="/profile/help"
        className="mt-3 text-[12px] font-medium text-[#414c3c] underline underline-offset-4 sm:no-underline sm:hover:underline"
      >
        Contact Support
      </Link>
    </main>
  );
}
