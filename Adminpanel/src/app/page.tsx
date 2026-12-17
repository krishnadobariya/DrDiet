import React from "react";
import Link from "next/link";

const MODULES = [
  {
    href: "/orders",
    title: "Orders & Dispatch",
    description: "Track daily preparation, kitchen status, and Pidge delivery transitions.",
  },
  {
    href: "/meals",
    title: "Meals & Menu",
    description: "Manage meal catalogue, nutrition macros, allergens, and availability.",
  },
  {
    href: "/pricing",
    title: "Pricing & Coupons",
    description: "Configure volume pricing bands, effective dates, and checkout coupons.",
  },
  {
    href: "/cancellations",
    title: "Cancellations & Wallet",
    description: "Review cancellation requests, ₹200 fee credits, and wallet adjustments.",
  },
  {
    href: "/support",
    title: "Support & CMS",
    description: "Manage customer support tickets, FAQs, and legal terms content.",
  },
];

export default function AdminOverviewPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <p className="text-[11px] font-semibold tracking-[1.8px] text-[#5a6554] uppercase">
          Dr. Diet Operations
        </p>
        <h1 className="font-display text-[34px] leading-[1.15] text-[#414c3c]">
          Admin Panel Overview
        </h1>
        <p className="text-[14px] text-[#5a6554]">
          Standalone Next.js 16 Admin Panel ready for Supabase connection and module build-out.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((mod) => (
          <Link
            key={mod.href}
            href={mod.href}
            className="flex flex-col justify-between rounded-[16px] border border-[#e2ddd0] bg-white p-5 transition hover:border-[#414c3c]"
          >
            <div>
              <h2 className="text-[16px] font-semibold text-[#414c3c]">{mod.title}</h2>
              <p className="mt-1.5 text-[13px] leading-[20px] text-[#5a6554]">
                {mod.description}
              </p>
            </div>
            <span className="mt-4 text-[13px] font-medium text-[#414c3c]">Open →</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
