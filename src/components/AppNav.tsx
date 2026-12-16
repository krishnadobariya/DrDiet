"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

const LEFT_LINKS = [
  { href: "/", label: "Home" },
  { href: "/#how-it-works", label: "About" },
  { href: "/meals", label: "Menu" },
  { href: "/#locations", label: "Locations" },
];

const RIGHT_LINKS = [
  { href: "/plans", label: "Subscription" },
  { href: "/login", label: "Join Us ⌄" },
  { href: "/wallet", label: "Wallet" },
];

const LOGGED_IN_LINKS = [
  { href: "/dashboard", label: "Home" },
  { href: "/my-meals", label: "My Meals" },
  { href: "/orders", label: "Orders" },
  { href: "/profile", label: "Profile" },
];

const ADMIN_LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/meals", label: "Meals" },
  { href: "/admin/pricing", label: "Pricing & Coupons" },
  { href: "/admin/cancellations", label: "Cancellations & Wallet" },
  { href: "/", label: "Customer Site" },
];

export function AppNav({
  mode = "customer",
  isLoggedIn = false,
}: {
  mode?: "customer" | "admin";
  isLoggedIn?: boolean;
}) {
  const pathname = usePathname();

  if (mode === "admin") {
    return (
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/admin" className="flex items-center gap-2">
            <Image
              src="/images/dr-diet-logo.png"
              alt="DR. DIET"
              width={97}
              height={42}
              priority
              className="h-[42px] w-[97px] object-contain"
            />
            <span className="text-xs font-semibold text-[var(--text-secondary)]">· Operations</span>
          </Link>
          <nav aria-label="Admin navigation" className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
            {ADMIN_LINKS.map((item) => {
              const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3 py-1.5 font-medium transition ${
                    active ? "bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold" : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
    );
  }

  if (isLoggedIn) {
    return (
      <header className="sticky top-0 z-30 border-b border-[#ebe0c9] bg-white">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-4 px-6 md:px-[5.83vw]">
          <Link href="/dashboard" className="shrink-0">
            <Image
              src="/images/dr-diet-logo.png"
              alt="DR. DIET"
              width={97}
              height={42}
              priority
              className="h-[42px] w-[97.3px] object-contain"
            />
          </Link>

          <nav
            aria-label="Customer navigation"
            className="flex items-center gap-6 text-[15px] md:gap-8"
          >
            {LOGGED_IN_LINKS.map((item) => {
              const active =
                item.href === "/dashboard"
                  ? pathname === "/dashboard" || pathname === "/"
                  : item.href.startsWith("/dashboard#")
                    ? false
                    : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`whitespace-nowrap transition hover:text-[#414c3c] ${
                    active ? "font-semibold text-[#414c3c]" : "font-normal text-[#7b7b7b]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <Link
            href="/notifications"
            aria-label="Notifications"
            className="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full bg-[#f8f4ec] text-[#414c3c] transition hover:brightness-95"
          >
            <svg
              className="h-[20px] w-[20px]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
          </Link>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-30 bg-white">
      {/* Offer strip matching Figma 1691:209225 */}
      <div className="flex h-[36px] w-full items-center justify-between overflow-hidden bg-[#414c3c] px-8 text-[13px] font-normal whitespace-nowrap text-[#f8f4ec]">
        <span>•  Offer Live</span>
        <span>•  Offer Live</span>
        <span className="hidden sm:inline">•  Offer Live</span>
        <span className="hidden md:inline">•  Offer Live</span>
        <span className="hidden md:inline">•  Offer Live</span>
        <span className="hidden lg:inline">•  Offer Live</span>
        <span className="hidden lg:inline">•  Offer Live</span>
        <span className="hidden xl:inline">•  Offer Live</span>
      </div>

      {/* Navigation matching Figma 1691:209234 */}
      <div className="bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-3 md:h-[72px] md:flex-nowrap md:gap-[68px] md:px-[5.83vw] md:py-0">
          {/* Primary navigation (left) */}
          <nav aria-label="Primary left" className="flex flex-1 flex-wrap items-center justify-between gap-4 text-[14px] text-[#414c3c]">
            {LEFT_LINKS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/" || pathname.startsWith("/dashboard")
                  : pathname === item.href;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`whitespace-nowrap py-[10px] transition hover:opacity-75 ${
                    active ? "border-b-2 border-[#414c3c] font-semibold" : "font-normal"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Dr. Diet logo (center) */}
          <Link href="/" className="shrink-0">
            <Image
              src="/images/dr-diet-logo.png"
              alt="DR. DIET"
              width={97}
              height={42}
              priority
              className="h-[42px] w-[97.3px] object-contain"
            />
          </Link>

          {/* Secondary navigation (right) */}
          <div className="flex flex-1 flex-wrap items-center justify-between gap-4 text-[14px] text-[#414c3c]">
            {RIGHT_LINKS.map((item) => {
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`whitespace-nowrap py-[10px] transition hover:opacity-75 ${
                    active ? "border-b-2 border-[#414c3c] font-semibold" : "font-normal"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {isLoggedIn ? (
              <Link
                href="/checkout"
                className="rounded-[99px] bg-[#414c3c] px-[24px] py-[12px] text-[14px] font-normal whitespace-nowrap text-[#f8f4ec] transition hover:bg-[#323b2e]"
              >
                Order
              </Link>
            ) : (
              <Link
                href="/login"
                className="rounded-[99px] bg-[#414c3c] px-[24px] py-[12px] text-[14px] font-normal whitespace-nowrap text-[#f8f4ec] transition hover:bg-[#323b2e]"
              >
                Login
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
