import React from "react";
import Link from "next/link";
import type { StaffContext } from "@/services/authorization.service";

const ADMIN_MODULES = [
  {
    title: "Meals & Menu",
    desc: "Add, publish, or archive meals and manage nutrition and allergens.",
    href: "/admin/meals",
  },
  {
    title: "Pricing & Coupons",
    desc: "View volume price bands and create discount coupons.",
    href: "/admin/pricing",
  },
  {
    title: "Cancellations & Wallet",
    desc: "Approve/reject cancellation requests, waive fees, and adjust customer wallets.",
    href: "/admin/cancellations",
  },
];

export function AdminHomeView({ staff }: { staff: StaffContext }) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xs">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Staff Operations Portal</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Signed in with server-verified staff roles.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-[var(--bg-muted)] p-4">
            <p className="text-xs font-medium text-[var(--text-secondary)]">Assigned Roles</p>
            <p className="mt-1 font-mono text-sm font-semibold text-[var(--text-primary)]">
              {staff.roles.join(", ")}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-muted)] p-4">
            <p className="text-xs font-medium text-[var(--text-secondary)]">Outlet Access</p>
            <p className="mt-1 font-mono text-sm font-semibold text-[var(--text-primary)]">
              {staff.isGlobal ? "All outlets (Global)" : staff.outletIds.join(", ") || "None"}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {ADMIN_MODULES.map((m) => (
          <Link
            key={m.href}
            href={m.href}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs transition hover:border-[var(--accent-primary)]"
          >
            <h2 className="text-base font-bold text-[var(--text-primary)]">{m.title}</h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">{m.desc}</p>
            <span className="mt-3 inline-block text-xs font-semibold text-[var(--accent-primary)]">
              Open →
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
