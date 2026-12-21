"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

const LEFT_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/meals", label: "Menu" },
  { href: "/locations", label: "Locations" },
];

const RIGHT_LINKS = [
  { href: "/plans", label: "Subscription" },
  { href: "/join-us", label: "Join Us" },
  { href: "/contact", label: "Contact" },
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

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
    const isMainMobileTab =
      pathname === "/dashboard" ||
      pathname === "/my-meals" ||
      pathname === "/orders" ||
      pathname === "/profile";

    return (
      <header
        className={`sticky top-0 z-30 border-b border-[#ebe0c9] bg-white ${
          isMainMobileTab ? "" : "hidden md:block"
        }`}
      >
        <div className="mx-auto flex h-[64px] max-w-[1440px] items-center justify-between gap-4 px-5 md:h-[72px] md:px-[5.83vw]">
          <Link href="/dashboard" className="shrink-0" onClick={() => setMobileMenuOpen(false)}>
            <Image
              src="/images/dr-diet-logo.png"
              alt="DR. DIET"
              width={97}
              height={42}
              priority
              className="h-[38px] w-[88px] object-contain md:h-[42px] md:w-[97.3px]"
            />
          </Link>

          <nav
            aria-label="Customer navigation"
            className="hidden items-center gap-6 text-[15px] md:flex md:gap-8"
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

          <div className="flex items-center gap-3">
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
        </div>

        {/* Mobile Bottom Tab Bar for Logged-in Customer (main 4 tabs only) */}
        {isMainMobileTab ? (
          <nav
            aria-label="Mobile bottom navigation"
            className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around rounded-t-[20px] border-t border-[#ebe0c9] bg-white px-2 pt-2 pb-3 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] md:hidden"
          >
          {[
            {
              href: "/dashboard",
              label: "Home",
              icon: (active: boolean) => (
                <svg className="h-[20px] w-[20px]" viewBox="0 0 24 24" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" stroke={active ? "#ffffff" : "currentColor"} />
                </svg>
              ),
            },
            {
              href: "/my-meals",
              label: "My Meals",
              icon: () => (
                <svg className="h-[20px] w-[20px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path d="M16 2v4M8 2v4M3 10h18" />
                  <path d="M9 14v4M12 14v4M15 14v4" />
                </svg>
              ),
            },
            {
              href: "/orders",
              label: "Orders",
              icon: () => (
                <svg className="h-[20px] w-[20px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                  <path d="M3 6h18" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
              ),
            },
            {
              href: "/profile",
              label: "Profile",
              icon: () => (
                <svg className="h-[20px] w-[20px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M20 21a8 8 0 1 0-16 0" />
                </svg>
              ),
            },
          ].map((item) => {
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`flex min-w-[64px] flex-col items-center gap-1 rounded-xl py-1 text-[11px] transition ${
                  active ? "font-semibold text-[#414c3c]" : "font-normal text-[#7b7b7b]"
                }`}
              >
                {item.icon(active)}
                <span>{item.label}</span>
              </Link>
            );
          })}
          </nav>
        ) : null}
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-30 bg-white">
      {/* Offer strip matching Figma 1691:209225 */}
      <div className="flex h-[34px] w-full items-center overflow-hidden bg-[#414c3c] text-[12px] font-normal whitespace-nowrap text-[#f8f4ec] sm:h-[36px] sm:text-[13px]">
        <div className="animate-offer-marquee items-center">
          {[0, 1].map((copy) => (
            <div
              key={copy}
              aria-hidden={copy === 1 ? "true" : undefined}
              className="flex shrink-0 items-center gap-12 pr-12 sm:gap-16 sm:pr-16"
            >
              {Array.from({ length: 8 }).map((_, i) => (
                <span key={i}>•&nbsp;&nbsp;Offer Live</span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Navigation matching Figma 1691:209234 + mobile app-size header */}
      <div className="bg-white">
        <div className="mx-auto flex h-[64px] max-w-[1440px] items-center justify-between gap-4 px-5 md:h-[72px] md:gap-[68px] md:px-[5.83vw]">
          {/* Primary navigation (left, desktop/tablet) */}
          <nav aria-label="Primary left" className="hidden flex-1 items-center justify-between gap-4 text-[14px] text-[#414c3c] md:flex">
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

          {/* Dr. Diet logo (left on mobile, center on desktop) */}
          <Link href="/" className="shrink-0" onClick={() => setMobileMenuOpen(false)}>
            <Image
              src="/images/dr-diet-logo.png"
              alt="DR. DIET"
              width={97}
              height={42}
              priority
              className="h-[38px] w-[88px] object-contain md:h-[42px] md:w-[97.3px]"
            />
          </Link>

          {/* Mobile right controls: Login pill + Hamburger */}
          <div className="flex items-center gap-3 md:hidden">
            <Link
              href={isLoggedIn ? "/checkout" : "/login"}
              className="rounded-[99px] bg-[#414c3c] px-[22px] py-[9px] text-[13px] font-normal whitespace-nowrap text-[#f8f4ec] transition hover:bg-[#323b2e]"
            >
              {isLoggedIn ? "Order" : "Login"}
            </Link>
            <button
              type="button"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-lg text-[#414c3c] transition hover:bg-[#f8f4ec]"
            >
              {mobileMenuOpen ? (
                <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              ) : (
                <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              )}
            </button>
          </div>

          {/* Secondary navigation (right, desktop/tablet) */}
          <div className="hidden flex-1 items-center justify-between gap-4 text-[14px] text-[#414c3c] md:flex">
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

        {/* Full-screen mobile navigation drawer matching Figma Landing / 02 Menu */}
        <div
          role="dialog"
          aria-modal={mobileMenuOpen}
          aria-hidden={!mobileMenuOpen}
          aria-label="Mobile navigation menu"
          className={`fixed inset-0 z-50 flex flex-col overflow-y-auto bg-white px-5 pt-5 pb-8 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:hidden ${
            mobileMenuOpen
              ? "pointer-events-auto translate-y-0 opacity-100 visible"
              : "pointer-events-none -translate-y-4 opacity-0 invisible"
          }`}
        >
          {/* Top bar: Logo + Circular Close Button */}
          <div className="flex items-center justify-between">
            <Link
              href="/"
              tabIndex={mobileMenuOpen ? 0 : -1}
              onClick={() => setMobileMenuOpen(false)}
              className="shrink-0"
            >
              <Image
                src="/images/dr-diet-logo.png"
                alt="DR. DIET"
                width={97}
                height={42}
                priority
                className="h-[38px] w-[88px] object-contain"
              />
            </Link>
            <button
              type="button"
              tabIndex={mobileMenuOpen ? 0 : -1}
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#f8f4ec] text-[#414c3c] transition-transform duration-200 hover:brightness-95 active:scale-95"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Menu items */}
          <nav
            aria-label="Mobile navigation"
            className={`mt-7 flex flex-col gap-1 text-[15px] text-[#1a1818] transition-all duration-300 ease-out ${
              mobileMenuOpen ? "translate-y-0 opacity-100 delay-75" : "translate-y-3 opacity-0"
            }`}
          >
            {[
              {
                href: "/",
                label: "Home",
                icon: (
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                ),
              },
              {
                href: "/#how-it-works",
                label: "About",
                icon: (
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
                    <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
                  </svg>
                ),
              },
              {
                href: "/meals",
                label: "Menu",
                icon: (
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
                    <path d="M7 2v20" />
                    <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
                  </svg>
                ),
              },
              {
                href: "/#locations",
                label: "Locations",
                icon: (
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="6" cy="19" r="3" />
                    <path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" />
                    <circle cx="18" cy="5" r="3" />
                  </svg>
                ),
              },
              {
                href: "/plans",
                label: "Subscription",
                icon: (
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 16v-4" />
                    <path d="M12 8h.01" />
                  </svg>
                ),
              },
              {
                href: "/login",
                label: "Join Us",
                icon: (
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                    <path d="M12 17h.01" />
                  </svg>
                ),
              },
              {
                href: "/profile/help",
                label: "Contact",
                icon: (
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                ),
              },
            ].map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/" || pathname.startsWith("/dashboard")
                  : !item.href.startsWith("/#") && pathname.startsWith(item.href);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  tabIndex={mobileMenuOpen ? 0 : -1}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between rounded-[12px] px-3.5 py-3 transition active:scale-[0.99] ${
                    active
                      ? "bg-[#f2f4ef] font-medium text-[#414c3c]"
                      : "font-normal text-[#1a1818] hover:bg-[#f8f4ec]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className="text-[#414c3c]">{item.icon}</span>
                    <span>{item.label}</span>
                  </span>
                  <svg
                    className="h-4 w-4 text-[#9aa392]"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                </Link>
              );
            })}
          </nav>

          {/* Bottom stacked action buttons */}
          <div
            className={`mt-8 flex flex-col gap-3 transition-all duration-300 ease-out ${
              mobileMenuOpen ? "translate-y-0 opacity-100 delay-150" : "translate-y-4 opacity-0"
            }`}
          >
            <Link
              href="/plans"
              tabIndex={mobileMenuOpen ? 0 : -1}
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex h-[48px] w-full items-center justify-center gap-2 rounded-[99px] bg-[#414c3c] px-5 text-[14px] font-medium text-white transition hover:bg-[#323b2e] active:scale-[0.99]"
            >
              <span>Start My Plan</span>
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </Link>
            <Link
              href={isLoggedIn ? "/checkout" : "/login"}
              tabIndex={mobileMenuOpen ? 0 : -1}
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex h-[48px] w-full items-center justify-center rounded-[99px] border border-[#414c3c] bg-white px-5 text-[14px] font-medium text-[#414c3c] transition hover:bg-[#f8f4ec] active:scale-[0.99]"
            >
              {isLoggedIn ? "Order Now" : "Login / Sign Up"}
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
