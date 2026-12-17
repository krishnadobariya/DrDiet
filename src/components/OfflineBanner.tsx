"use client";

import React, { useSyncExternalStore } from "react";

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

export function OfflineBanner() {
  const isOnline = useSyncExternalStore(subscribeOnline, getOnlineSnapshot, () => true);

  if (isOnline) return null;

  return (
    <div
      role="alert"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#f8f4ec] px-5 text-center sm:top-[72px] sm:z-40 sm:px-4"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#e2e573] text-[#1a1818]">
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
          <path d="M2 8.82a15 15 0 0 1 14.5-2.6" />
          <path d="M5 12.86a10 10 0 0 1 11.4-.9" />
          <path d="M8.5 16.43a5 5 0 0 1 7 0" />
          <path d="M12 20h.01" />
          <path d="m3 3 18 18" />
        </svg>
      </div>
      <h2 className="mt-4 text-[16px] font-medium text-[#1a1818]">You&apos;re offline</h2>
      <p className="mt-1 max-w-[360px] text-[12px] leading-[18px] text-[#7b7b7b]">
        Check your internet connection and try again. Your meal edits are saved and will sync once
        you&apos;re back online.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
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
    </div>
  );
}
