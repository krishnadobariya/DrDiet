import React from "react";
import Link from "next/link";

const FOOTER_COLUMNS = [
  {
    title: "Company",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Locations", href: "/locations" },
      { label: "Menu", href: "/meals" },
      { label: "Contact Us", href: "/contact" },
      { label: "FAQs", href: "/profile/help" },
    ],
  },
  {
    title: "Plans",
    links: [
      { label: "Subscription Plans", href: "/plans" },
      { label: "My Meals", href: "/my-meals" },
      { label: "Wallet", href: "/wallet" },
    ],
  },
  {
    title: "Join Us",
    links: [
      {
        label: "Franchise",
        href: "https://wa.me/917015732242?text=Hi%20Dr%20Diet%2C%20I%27m%20interested%20in%20a%20Franchise",
        external: true,
      },
      {
        label: "Catering Service",
        href: "https://wa.me/917015732242?text=Hi%20Dr%20Diet%2C%20I%27m%20interested%20in%20Catering",
        external: true,
      },
      {
        label: "B2B Partnership",
        href: "https://wa.me/917015732242?text=Hi%20Dr%20Diet%2C%20I%27m%20interested%20in%20a%20B2B%20Partnership",
        external: true,
      },
    ],
  },
];

export function AppFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#414c3c] text-[#f8f4ec]">
      <div className="relative pt-[56px] pb-2 sm:pt-[82px]">
        <div className="relative z-[1] mx-auto flex max-w-[1200px] flex-wrap justify-between gap-x-[110px] gap-y-11 px-4 sm:px-6">
          {/* Brand & Contact */}
          <div className="flex flex-[0_1_560px] flex-col items-start gap-7 sm:flex-row sm:gap-10">
            <Link href="/" className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand_assets/logo-primary.png"
                alt="Dr Diet"
                loading="lazy"
                className="h-[96px] w-auto shrink-0 brightness-0 invert sm:h-[90px]"
              />
            </Link>

            <div className="flex flex-col gap-5 sm:gap-6 sm:pt-2">
              <ul className="flex flex-col gap-2 text-[14px] tracking-[0.01em] text-[#f8f4ec]">
                <li className="flex items-center gap-2">
                  <svg
                    className="h-[15px] w-[18px] shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Z" />
                    <circle cx="12" cy="11" r="2.2" />
                  </svg>
                  <span>Bengaluru | Delhi | Gurgaon | Noida | Mohali | Chandigarh</span>
                </li>
                <li className="flex items-center gap-2">
                  <svg
                    className="h-[15px] w-[18px] shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.6a2 2 0 0 1-.4 2.1L8.1 9.7a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.8.3 1.7.6 2.6.7a2 2 0 0 1 1.9 2.2Z" />
                  </svg>
                  <a href="tel:+917015732242" className="transition hover:opacity-75">
                    7015732242
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <svg
                    className="h-[15px] w-[18px] shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3 7 9 6 9-6" />
                  </svg>
                  <a href="mailto:drdietdelhi@gmail.com" className="transition hover:opacity-75">
                    drdietdelhi@gmail.com
                  </a>
                </li>
              </ul>

              <div className="flex gap-3">
                <a
                  href="https://instagram.com/drdiet.fit"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[#f8f4ec] text-[#f8f4ec] transition hover:bg-[#f8f4ec] hover:text-[#414c3c]"
                >
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="2" y="2" width="20" height="20" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" />
                  </svg>
                </a>
                <a
                  href="https://wa.me/917015732242"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[#f8f4ec] text-[#f8f4ec] transition hover:bg-[#f8f4ec] hover:text-[#414c3c]"
                >
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>

          {/* 3 Link Columns */}
          <div className="flex flex-[1_1_480px] flex-wrap justify-start gap-6 lg:justify-end">
            {FOOTER_COLUMNS.map((col) => (
              <div
                key={col.title}
                className="flex min-w-[140px] max-w-[190px] flex-1 flex-col items-start gap-6"
              >
                <h4 className="w-full text-left text-[16px] font-medium tracking-[0.01em] text-[#f8f4ec]">
                  {col.title}
                </h4>
                <ul className="flex w-full flex-col items-start gap-3">
                  {col.links.map((item) => (
                    <li key={item.label}>
                      {"external" in item && item.external ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-left text-[14px] text-[#f8f4ec]/85 transition hover:text-[#f8f4ec]"
                        >
                          {item.label}
                        </a>
                      ) : (
                        <Link
                          href={item.href}
                          className="text-left text-[14px] text-[#f8f4ec]/85 transition hover:text-[#f8f4ec]"
                        >
                          {item.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Full-Width Script Watermark */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand_assets/Dieting Made Delicious..svg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="pointer-events-none mt-14 block h-auto w-full sm:mt-[72px]"
        />
      </div>

      {/* Lime Bottom Legal Bar */}
      <div className="bg-[#e2e573] py-3">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <p className="m-0 flex-[1_1_320px] text-[14px] font-medium text-[#414c3c]">
            © {year} - Dr Diet
          </p>
          <div className="flex items-center gap-4">
            <Link
              href="/profile/terms"
              className="text-[14px] font-medium text-[#414c3c] transition hover:opacity-70"
            >
              Terms &amp; Conditions
            </Link>
            <span className="h-5 w-px bg-[#414c3c]/40" />
            <Link
              href="/profile/terms"
              className="text-[14px] font-medium text-[#414c3c] transition hover:opacity-70"
            >
              Privacy Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
