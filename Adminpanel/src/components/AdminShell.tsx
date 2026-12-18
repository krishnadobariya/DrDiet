"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export interface AdminNavItem {
  href: string;
  label: string;
  badge?: number;
}

const NAV_ITEMS: AdminNavItem[] = [
  { href: "/", label: "Overview" },
  { href: "/cancellations", label: "Cancellation approvals", badge: 4 },
  { href: "/subscriptions", label: "Subscriptions" },
  { href: "/orders", label: "Daily orders" },
  { href: "/meals", label: "Catalogue" },
  { href: "/menus", label: "Menus" },
  { href: "/pricing", label: "Pricing" },
  { href: "/coupons", label: "Coupons" },
  { href: "/customers", label: "Customers" },
  { href: "/payments", label: "Payments & wallet" },
  { href: "/support", label: "Support" },
  { href: "/delivery", label: "Delivery" },
  { href: "/settings", label: "Settings & audit" },
  { href: "/reports", label: "Reports" },
  { href: "/kitchen", label: "Kitchen" },
];

const OUTLETS = ["HSR Layout", "Indiranagar", "Koramangala", "All Outlets"];

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  "/": {
    title: "Overview",
    subtitle: "Wednesday, 27 January 2027 · updated 11:40 AM",
  },
  "/cancellations": {
    title: "Cancellation approvals",
    subtitle: "4 requests waiting · every customer cancellation needs admin approval",
  },
  "/subscriptions": {
    title: "Subscriptions",
    subtitle: "164 subscriptions · 128 active",
  },
  "/orders": {
    title: "Daily orders",
    subtitle: "Wednesday, 27 January 2027 · as of 11:40 AM",
  },
  "/meals": {
    title: "Catalogue",
    subtitle: "24 meals · 19 published",
  },
  "/meals/new": {
    title: "Add meal",
    subtitle: "Catalogue › New meal · Draft, not visible to customers",
  },
  "/meals/categories": {
    title: "Categories and tags",
    subtitle: "Catalogue › Lists used when adding and filtering meals",
  },
  "/meals/rules": {
    title: "Recommendation rules",
    subtitle: "Catalogue › How meals are suggested for each goal",
  },
  "/menus": {
    title: "Menus",
    subtitle: "Weekly menu and availability · HSR Layout",
  },
  "/pricing": {
    title: "Pricing",
    subtitle: "Rate card, trial meal and tax",
  },
  "/coupons": {
    title: "Coupons",
    subtitle: "1 active · 1 scheduled · 1 expired",
  },
  "/customers": {
    title: "Customers",
    subtitle: "212 customers · 18 new in January",
  },
  "/payments": {
    title: "Payments & wallet",
    subtitle: "Transactions, wallet ledger and reconciliation",
  },
  "/support": {
    title: "Support",
    subtitle: "3 open · 1 waiting on customer",
  },
  "/support/reviews": {
    title: "Meal reviews",
    subtitle: "Support › Reviews · needed only if ratings are turned on",
  },
  "/delivery": {
    title: "Delivery",
    subtitle: "Wednesday, 27 January 2027 · as of 11:40 AM",
  },
  "/settings": {
    title: "Settings & audit",
    subtitle: "Roles, business rules, notifications and audit log",
  },
  "/settings/outlets": {
    title: "Outlets",
    subtitle: "Settings › Kitchens that prepare and dispatch orders",
  },
  "/reports": {
    title: "Reports",
    subtitle: "1–27 January 2027 · HSR Layout",
  },
  "/reports/failed-deliveries": {
    title: "Failed deliveries",
    subtitle: "Reports › Operations › 1–27 January 2027 · 14 failed",
  },
  "/kitchen": {
    title: "Kitchen",
    subtitle: "Production for Wednesday, 27 January 2027 · updated 11:40 AM",
  },
};

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [outlet, setOutlet] = useState("HSR Layout");

  if (pathname === "/login") {
    return <>{children}</>;
  }

  const meta = PAGE_META[pathname] ?? {
    title: "Admin Console",
    subtitle: "Dr. Diet Operations",
  };

  return (
    <div className="min-h-screen bg-[#f8f4ec] text-[#1a1818] md:flex">
      {/* Desktop Dark Olive Sidebar matching Figma (sticky, never scrolls away) */}
      <aside className="sticky top-0 hidden h-screen w-[232px] shrink-0 flex-col justify-between overflow-y-auto bg-[#414c3c] px-3 py-3.5 text-[#f8f4ec] md:flex">
        <div className="space-y-3.5">
          <Link href="/" className="block px-3">
            <p className="text-[19px] leading-[22px] font-semibold tracking-tight text-white">
              DR DIET
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#e2e573]">Admin console</p>
          </Link>

          <nav aria-label="Admin navigation" className="space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between rounded-full px-3.5 py-1.5 text-[12.5px] transition ${
                    active
                      ? "bg-[#e2e573] font-medium text-[#1a1818]"
                      : "text-[#f8f4ec]/90 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  {item.badge ? (
                    <span className="inline-flex h-4 min-w-[18px] items-center justify-center rounded-full bg-[#e06d2b] px-1.5 text-[10px] font-semibold text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>

        <Link
          href="/login"
          className="block rounded-xl px-3 py-1.5 text-left transition hover:bg-white/10"
        >
          <p className="text-[12.5px] font-medium text-white">Priya Nair</p>
          <p className="text-[11px] text-[#f8f4ec]/70">Business Admin · sample user</p>
        </Link>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar matching Figma */}
        <header className="sticky top-0 z-30 flex min-h-[56px] items-center justify-between gap-3 border-b border-[#ebe0c9] bg-white px-4 py-2 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Toggle admin menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((v) => !v)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#ebe0c9] text-[#414c3c] hover:bg-[#f8f4ec] md:hidden"
            >
              {drawerOpen ? "✕" : "☰"}
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[18px] leading-[24px] font-semibold text-[#1a1818] sm:text-[20px]">
                {meta.title}
              </h1>
              <p className="truncate text-[11px] text-[#7b7b7b] sm:text-[12px]">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            {pathname === "/support" ? (
              <Link
                href="/support/reviews"
                className="hidden rounded-full border border-[#414c3c]/60 bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] sm:inline-block"
              >
                Reviews
              </Link>
            ) : null}

            <div className="relative hidden sm:block">
              <select
                aria-label="Select outlet"
                value={outlet}
                onChange={(e) => setOutlet(e.target.value)}
                className="cursor-pointer appearance-none rounded-full border border-[#d6cfc0] bg-white py-1.5 pr-7 pl-3.5 text-[12px] font-medium text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              >
                {OUTLETS.map((o) => (
                  <option key={o} value={o}>
                    Outlet: {o}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[10px] text-[#5a6554]">
                ▾
              </span>
            </div>

            <span className="hidden rounded-full bg-[#fef3c7] px-2.5 py-1 text-[11px] font-medium text-[#92400e] sm:inline-block">
              Sample data
            </span>

            <Link
              href="/login"
              aria-label="Staff profile"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#f4efe4] text-[12px] font-semibold text-[#414c3c] hover:brightness-95"
            >
              PN
            </Link>
          </div>
        </header>

        {/* Mobile Drawer */}
        {drawerOpen ? (
          <nav
            aria-label="Mobile admin navigation"
            className="border-b border-[#ebe0c9] bg-[#414c3c] px-4 py-3 text-white md:hidden"
          >
            <div className="grid grid-cols-2 gap-1.5">
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex items-center justify-between rounded-full px-3 py-2 text-[12px] ${
                      active
                        ? "bg-[#e2e573] font-medium text-[#1a1818]"
                        : "text-[#f8f4ec]/90 hover:bg-white/10"
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    {item.badge ? (
                      <span className="ml-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#e06d2b] px-1 text-[10px] font-semibold text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </nav>
        ) : null}

        <main className="flex-1 p-4 lg:px-5 lg:py-3.5">{children}</main>
      </div>
    </div>
  );
}
