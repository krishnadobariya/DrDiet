"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AdminToastContainer } from "@/components/AdminToast";

export interface AdminNavItem {
  href: string;
  label: string;
  badge?: number;
}

export type AdminRole =
  | "Business Admin"
  | "Super Admin"
  | "Support"
  | "Kitchen"
  | "Delivery"
  | "Finance";

interface RoleConfig {
  label: AdminRole;
  userName: string;
  defaultHref: string;
  defaultLabel: string;
  allowedHrefs: string[];
  canSwitchOutlet: boolean;
}

const ROLE_CONFIGS: Record<AdminRole, RoleConfig> = {
  "Business Admin": {
    label: "Business Admin",
    userName: "Priya Nair",
    defaultHref: "/",
    defaultLabel: "Overview",
    allowedHrefs: [
      "/",
      "/cancellations",
      "/subscriptions",
      "/orders",
      "/meals",
      "/menus",
      "/pricing",
      "/coupons",
      "/customers",
      "/payments",
      "/support",
      "/delivery",
      "/settings",
      "/reports",
      "/kitchen",
    ],
    canSwitchOutlet: true,
  },
  "Super Admin": {
    label: "Super Admin",
    userName: "Priya Nair",
    defaultHref: "/",
    defaultLabel: "Overview",
    allowedHrefs: [
      "/",
      "/cancellations",
      "/subscriptions",
      "/orders",
      "/meals",
      "/menus",
      "/pricing",
      "/coupons",
      "/customers",
      "/payments",
      "/support",
      "/delivery",
      "/settings",
      "/reports",
      "/kitchen",
    ],
    canSwitchOutlet: true,
  },
  Support: {
    label: "Support",
    userName: "Priya Nair",
    defaultHref: "/support",
    defaultLabel: "Support",
    allowedHrefs: ["/customers", "/subscriptions", "/orders", "/delivery", "/support"],
    canSwitchOutlet: false,
  },
  Kitchen: {
    label: "Kitchen",
    userName: "Priya Nair",
    defaultHref: "/kitchen",
    defaultLabel: "Kitchen",
    allowedHrefs: ["/orders", "/kitchen"],
    canSwitchOutlet: false,
  },
  Delivery: {
    label: "Delivery",
    userName: "Priya Nair",
    defaultHref: "/delivery",
    defaultLabel: "Delivery",
    allowedHrefs: ["/orders", "/delivery", "/customers"],
    canSwitchOutlet: false,
  },
  Finance: {
    label: "Finance",
    userName: "Priya Nair",
    defaultHref: "/payments",
    defaultLabel: "Payments & wallet",
    allowedHrefs: ["/cancellations", "/subscriptions", "/customers", "/payments"],
    canSwitchOutlet: false,
  },
};

const ROLE_ORDER: AdminRole[] = [
  "Business Admin",
  "Support",
  "Kitchen",
  "Delivery",
  "Finance",
  "Super Admin",
];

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

const ROLE_STORAGE_KEY = "drdiet_admin_role";
const ROLE_CHANGE_EVENT = "drdiet-admin-role-change";

function subscribeToRole(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(ROLE_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(ROLE_CHANGE_EVENT, callback);
  };
}

function getClientRole(): AdminRole {
  try {
    const saved = window.localStorage.getItem(ROLE_STORAGE_KEY) as AdminRole | null;
    if (saved && saved in ROLE_CONFIGS) {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return "Business Admin";
}

function getServerRole(): AdminRole {
  return "Business Admin";
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [outlet, setOutlet] = useState("HSR Layout");
  const role = useSyncExternalStore(subscribeToRole, getClientRole, getServerRole);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [topRoleMenuOpen, setTopRoleMenuOpen] = useState(false);

  if (pathname === "/login") {
    return <>{children}</>;
  }

  const roleConfig = ROLE_CONFIGS[role];
  const visibleNavItems = roleConfig.allowedHrefs
    .map((href) => NAV_ITEMS.find((item) => item.href === href))
    .filter((item): item is AdminNavItem => Boolean(item));

  const handleSelectRole = (nextRole: AdminRole) => {
    const nextConfig = ROLE_CONFIGS[nextRole];
    setRoleMenuOpen(false);
    setTopRoleMenuOpen(false);
    setDrawerOpen(false);
    try {
      window.localStorage.setItem(ROLE_STORAGE_KEY, nextRole);
      window.dispatchEvent(new Event(ROLE_CHANGE_EVENT));
    } catch {
      // Ignore storage access errors
    }
    const isAllowed = nextConfig.allowedHrefs.some((href) =>
      href === "/" ? pathname === "/" : pathname.startsWith(href),
    );
    if (!isAllowed) {
      router.push(nextConfig.defaultHref);
    }
  };

  const meta = PAGE_META[pathname] ?? {
    title: "Admin Console",
    subtitle: "Dr. Diet Operations",
  };

  const isRouteAllowed = roleConfig.allowedHrefs.some((href) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href),
  );
  const friendlyPageName = meta.title.toLowerCase().replace(/&/g, "and");

  return (
    <div className="min-h-screen bg-[#f8f4ec] text-[#1a1818] md:flex">
      {/* Desktop Dark Olive Sidebar matching Figma (sticky, never scrolls away) */}
      <aside className="sticky top-0 hidden h-screen w-[232px] shrink-0 flex-col justify-between overflow-y-auto bg-[#414c3c] px-3 py-3.5 text-[#f8f4ec] md:flex">
        <div className="space-y-3.5">
          <Link href={roleConfig.defaultHref} className="block px-3">
            <p className="text-[19px] leading-[22px] font-semibold tracking-tight text-white">
              DR DIET
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#e2e573]">Admin console</p>
          </Link>

          <nav aria-label="Admin navigation" className="space-y-0.5">
            {visibleNavItems.map((item) => {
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

        <div className="relative">
          {roleMenuOpen ? (
            <div className="absolute right-0 bottom-full left-0 z-40 mb-2 rounded-2xl border border-white/15 bg-[#333c2f] p-1.5 shadow-xl">
              <p className="px-2.5 py-1 text-[10px] font-semibold tracking-wide text-[#e2e573] uppercase">
                Switch role view
              </p>
              <div className="space-y-0.5">
                {ROLE_ORDER.map((r) => {
                  const selected = r === role;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handleSelectRole(r)}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-[12px] transition ${
                        selected
                          ? "bg-[#e2e573] font-medium text-[#1a1818]"
                          : "text-[#f8f4ec]/90 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <span>{r}</span>
                      {selected ? <span className="text-[10px]">Active</span> : null}
                    </button>
                  );
                })}
              </div>
              <div className="my-1 border-t border-white/10" />
              <Link
                href="/login"
                onClick={() => setRoleMenuOpen(false)}
                className="block rounded-xl px-2.5 py-1.5 text-[12px] text-[#f8f4ec]/80 transition hover:bg-white/10 hover:text-white"
              >
                Sign out
              </Link>
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => setRoleMenuOpen((open) => !open)}
            aria-expanded={roleMenuOpen}
            aria-label="Switch role or sign out"
            className="flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-left transition hover:bg-white/10"
          >
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-medium text-white">{roleConfig.userName}</p>
              <p className="truncate text-[11px] text-[#f8f4ec]/70">
                {roleConfig.label} · sample user
              </p>
            </div>
            <span className="ml-2 text-[10px] text-[#f8f4ec]/60">
              {roleMenuOpen ? "▾" : "▴"}
            </span>
          </button>
        </div>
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
                {isRouteAllowed ? meta.subtitle : "Not available for your role"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            {pathname === "/support" &&
            (role === "Business Admin" || role === "Super Admin") ? (
              <Link
                href="/support/reviews"
                className="hidden rounded-full border border-[#414c3c]/60 bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] sm:inline-block"
              >
                Reviews
              </Link>
            ) : null}

            {roleConfig.canSwitchOutlet ? (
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
            ) : (
              <span className="hidden rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#1a1818] sm:inline-block">
                Outlet: {outlet}
              </span>
            )}

            <span className="hidden rounded-full bg-[#fef3c7] px-2.5 py-1 text-[11px] font-medium text-[#92400e] sm:inline-block">
              Sample data
            </span>

            <div className="relative">
              <button
                type="button"
                onClick={() => setTopRoleMenuOpen((open) => !open)}
                aria-expanded={topRoleMenuOpen}
                aria-label="Switch role or sign out"
                title={`Active role: ${roleConfig.label} (click to switch)`}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#f4efe4] text-[12px] font-semibold text-[#414c3c] transition hover:brightness-95"
              >
                {getInitials(roleConfig.userName)}
              </button>

              {topRoleMenuOpen ? (
                <div className="absolute top-full right-0 z-50 mt-2 w-52 rounded-2xl border border-[#ebe0c9] bg-white p-1.5 shadow-lg">
                  <div className="px-2.5 py-1.5">
                    <p className="text-[12px] font-semibold text-[#1a1818]">
                      {roleConfig.userName}
                    </p>
                    <p className="text-[10.5px] text-[#7b7b7b]">Switch role view</p>
                  </div>
                  <div className="my-1 border-t border-[#ebe0c9]" />
                  <div className="space-y-0.5">
                    {ROLE_ORDER.map((r) => {
                      const selected = r === role;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => handleSelectRole(r)}
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-[12px] transition ${
                            selected
                              ? "bg-[#414c3c] font-medium text-white"
                              : "text-[#1a1818] hover:bg-[#f8f4ec]"
                          }`}
                        >
                          <span>{r}</span>
                          {selected ? <span className="text-[10px]">Active</span> : null}
                        </button>
                      );
                    })}
                  </div>
                  <div className="my-1 border-t border-[#ebe0c9]" />
                  <Link
                    href="/login"
                    onClick={() => setTopRoleMenuOpen(false)}
                    className="block rounded-xl px-2.5 py-1.5 text-[12px] text-[#7b7b7b] transition hover:bg-[#f8f4ec] hover:text-[#1a1818]"
                  >
                    Sign out
                  </Link>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        {/* Mobile Drawer */}
        {drawerOpen ? (
          <nav
            aria-label="Mobile admin navigation"
            className="border-b border-[#ebe0c9] bg-[#414c3c] px-4 py-3 text-white md:hidden"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-white/15 pb-2.5">
              <span className="text-[11px] text-[#f8f4ec]/80">
                Role: <strong className="text-white">{role}</strong>
              </span>
              <select
                aria-label="Switch role"
                value={role}
                onChange={(e) => handleSelectRole(e.target.value as AdminRole)}
                className="rounded-full border border-white/25 bg-[#333c2f] px-3 py-1 text-[11px] font-medium text-white focus:outline-none"
              >
                {ROLE_ORDER.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {visibleNavItems.map((item) => {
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

        <main className="flex-1 p-4 lg:px-5 lg:py-3.5">
          {isRouteAllowed ? (
            children
          ) : (
            <div className="flex min-h-[calc(100vh-116px)] items-center justify-center rounded-[18px] border border-[#ebe0c9] bg-white px-6 py-12">
              <div className="max-w-sm text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fef3c7] text-[18px] font-semibold text-[#b45309]">
                  ✕
                </div>
                <h2 className="mt-4 text-[16px] font-semibold text-[#1a1818]">
                  You can&apos;t open this page
                </h2>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#7b7b7b]">
                  Your role does not include {friendlyPageName}.
                  <br />
                  Ask a Super Admin if you need access.
                </p>
                <Link
                  href={roleConfig.defaultHref}
                  className="mt-5 inline-flex items-center justify-center rounded-full bg-[#414c3c] px-6 py-2.5 text-[12.5px] font-medium text-white transition hover:bg-[#353f31]"
                >
                  Go to {roleConfig.defaultLabel}
                </Link>
              </div>
            </div>
          )}
        </main>
        <AdminToastContainer />
      </div>
    </div>
  );
}
