import React from "react";

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-sm text-[var(--text-secondary)]"
    >
      {label}
    </div>
  );
}

function EmptyIcon({ icon }: { icon: "meals" | "orders" | "address" | "default" }) {
  if (icon === "meals") {
    return (
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 4v7M5 4v5a2 2 0 0 0 4 0V4M7 11v9M16 4v16M16 4c2.2 0 3.5 1.8 3.5 4.5S18.2 12 16 12" />
      </svg>
    );
  }
  if (icon === "orders") {
    return (
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 4h12v16l-2-1.5L14 20l-2-1.5L10 20l-2-1.5L6 20V4Z" />
        <path d="M9.5 9h5M9.5 13h3.5" />
      </svg>
    );
  }
  if (icon === "address") {
    return (
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 21s6-5.3 6-10.2a6 6 0 1 0-12 0C6 15.7 12 21 12 21Z" />
        <circle cx="12" cy="10.5" r="2" />
      </svg>
    );
  }
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4M12 15.5h.01" />
    </svg>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon = "default",
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: "meals" | "orders" | "address" | "default";
}) {
  return (
    <div className="flex flex-col items-center py-14 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#e2e573] text-[#1a1818]">
        <EmptyIcon icon={icon} />
      </div>
      <h2 className="mt-4 text-[16px] font-medium text-[#1a1818]">{title}</h2>
      <p className="mt-1 max-w-[340px] text-[12px] leading-[18px] text-[#7b7b7b]">{description}</p>
      {action ? (
        <div className="mt-5 w-full max-w-[320px] sm:w-auto sm:max-w-none">{action}</div>
      ) : null}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", message }: { title?: string; message: string }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-[var(--status-error-bg)] p-5 text-[var(--status-error-text)]"
    >
      <h2 className="text-sm font-semibold">{title}</h2>
      <p className="mt-1 text-sm">{message}</p>
    </div>
  );
}

export function BlockedState({
  reason,
  nextStep,
}: {
  reason: string;
  nextStep: string;
}) {
  return (
    <div
      role="region"
      aria-label="Action blocked"
      className="rounded-xl border border-amber-300 bg-[var(--status-warn-bg)] p-5 text-[var(--status-warn-text)]"
    >
      <p className="text-sm font-semibold">Why this is blocked: {reason}</p>
      <p className="mt-1 text-sm">What to do next: {nextStep}</p>
    </div>
  );
}
