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

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
      <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
      <p className="mt-1 text-sm text-[var(--text-secondary)]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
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
