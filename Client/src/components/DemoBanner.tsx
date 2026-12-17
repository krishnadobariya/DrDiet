import React from "react";

interface DemoBannerProps {
  active: boolean;
}

export function DemoBanner({ active }: DemoBannerProps) {
  if (!active) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-300 bg-[var(--status-warn-bg)] px-4 py-2 text-center text-xs font-medium text-[var(--status-warn-text)] sm:text-sm"
    >
      <span className="mr-2 inline-block rounded bg-amber-900 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase">
        DEMO
      </span>
      Test mode (DEMO) is on. No real payments or deliveries will happen.
    </div>
  );
}
