"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/orders", label: "Orders & Dispatch" },
  { href: "/meals", label: "Meals & Menu" },
  { href: "/pricing", label: "Pricing & Coupons" },
  { href: "/cancellations", label: "Cancellations & Wallet" },
  { href: "/support", label: "Support & CMS" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (pathname === "/login") {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-[#f8f4ec] text-[#414c3c] md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[250px] shrink-0 flex-col justify-between border-r border-[#e2ddd0] bg-white px-5 py-6 md:flex">
        <div className="space-y-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#414c3c] text-[13px] font-semibold text-[#e2e573]">
              DD
            </span>
            <div>
              <p className="text-[15px] font-semibold tracking-tight text-[#414c3c]">DR. DIET</p>
              <p className="text-[11px] text-[#5a6554]">Admin Panel</p>
            </div>
          </Link>

          <nav aria-label="Admin navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between rounded-[12px] px-3.5 py-2.5 text-[14px] transition ${
                    active
                      ? "bg-[#414c3c] font-medium text-white"
                      : "text-[#5a6554] hover:bg-[#f8f4ec] hover:text-[#414c3c]"
                  }`}
                >
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <Link
          href="/login"
          className="flex items-center justify-center rounded-full border border-[#e2ddd0] px-4 py-2 text-[13px] font-medium text-[#414c3c] transition hover:bg-[#f8f4ec]"
        >
          Staff Sign In
        </Link>
      </aside>

      {/* Main Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex h-[64px] items-center justify-between border-b border-[#e2ddd0] bg-white px-4 md:hidden">
          <Link href="/" className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#414c3c] text-[12px] font-semibold text-[#e2e573]">
              DD
            </span>
            <span className="text-[15px] font-semibold text-[#414c3c]">DR. DIET Admin</span>
          </Link>

          <button
            type="button"
            aria-label="Toggle admin menu"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#414c3c] hover:bg-[#f8f4ec]"
          >
            {drawerOpen ? "✕" : "☰"}
          </button>
        </header>

        {/* Mobile Drawer */}
        {drawerOpen ? (
          <nav
            aria-label="Mobile admin navigation"
            className="border-b border-[#e2ddd0] bg-white px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={`rounded-[10px] px-3 py-2 text-[14px] ${
                      active ? "bg-[#414c3c] font-medium text-white" : "text-[#5a6554]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <Link
                href="/login"
                onClick={() => setDrawerOpen(false)}
                className="mt-2 rounded-full border border-[#414c3c] px-4 py-2 text-center text-[13px] font-medium text-[#414c3c]"
              >
                Staff Sign In
              </Link>
            </div>
          </nav>
        ) : null}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
