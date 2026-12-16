"use client";

import React, { useState } from "react";
import Link from "next/link";

export function TermsView() {
  const [tab, setTab] = useState<"terms" | "privacy">("terms");

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[660px] space-y-5">
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-[#ebe0c9] pb-3.5">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 text-[15px] font-medium text-[#1a1818] hover:opacity-80"
          >
            <span aria-hidden="true">←</span>
            <span>Terms &amp; Privacy</span>
          </Link>
        </div>

        {/* Switcher */}
        <div className="grid grid-cols-2 rounded-full border border-[#ebe0c9] bg-white p-1">
          <button
            type="button"
            onClick={() => setTab("terms")}
            className={`cursor-pointer rounded-full py-2 text-[13px] font-medium transition ${
              tab === "terms" ? "bg-[#414c3c] text-white" : "text-[#7b7b7b]"
            }`}
          >
            Terms of Use
          </button>
          <button
            type="button"
            onClick={() => setTab("privacy")}
            className={`cursor-pointer rounded-full py-2 text-[13px] font-medium transition ${
              tab === "privacy" ? "bg-[#414c3c] text-white" : "text-[#7b7b7b]"
            }`}
          >
            Privacy Policy
          </button>
        </div>

        <p className="text-[11px] text-[#7b7b7b]">Last updated: 1 December 2026</p>

        {tab === "terms" ? (
          <section className="space-y-4 rounded-[14px] border border-[#ebe0c9] bg-white p-5">
            <div>
              <h2 className="text-[14px] font-medium text-[#1a1818]">1. Subscriptions</h2>
              <p className="mt-1 text-[12px] leading-[18px] text-[#7b7b7b]">
                Plans cover scheduled meal deliveries based on your selected meal count, cuisine preferences, and delivery days.
              </p>
            </div>
            <div>
              <h2 className="text-[14px] font-medium text-[#1a1818]">2. Edits, skips &amp; pauses</h2>
              <p className="mt-1 text-[12px] leading-[18px] text-[#7b7b7b]">
                Meal swaps, skips, and delivery slot changes must be completed at least 6 hours before your scheduled dispatch time.
              </p>
            </div>
            <div>
              <h2 className="text-[14px] font-medium text-[#1a1818]">3. Payments &amp; refunds</h2>
              <p className="mt-1 text-[12px] leading-[18px] text-[#7b7b7b]">
                Payments are processed securely in INR. Approved refunds and referral credits are added to your Dr Diet Wallet.
              </p>
            </div>
            <div>
              <h2 className="text-[14px] font-medium text-[#1a1818]">4. Cancellations</h2>
              <p className="mt-1 text-[12px] leading-[18px] text-[#7b7b7b]">
                Subscription cancellations require Admin approval. Eligible unused meal value minus the ₹200 cancellation fee is credited to your wallet.
              </p>
            </div>
          </section>
        ) : (
          <section className="space-y-4 rounded-[14px] border border-[#ebe0c9] bg-white p-5">
            <div>
              <h2 className="text-[14px] font-medium text-[#1a1818]">1. Data we collect</h2>
              <p className="mt-1 text-[12px] leading-[18px] text-[#7b7b7b]">
                We collect your name, phone number, delivery addresses, and dietary/allergen preferences to prepare and deliver your meals safely.
              </p>
            </div>
            <div>
              <h2 className="text-[14px] font-medium text-[#1a1818]">2. How we use your data</h2>
              <p className="mt-1 text-[12px] leading-[18px] text-[#7b7b7b]">
                Your preferences are used solely for meal recommendations, allergen filtering, kitchen preparation, and courier dispatch.
              </p>
            </div>
            <div>
              <h2 className="text-[14px] font-medium text-[#1a1818]">3. Data protection</h2>
              <p className="mt-1 text-[12px] leading-[18px] text-[#7b7b7b]">
                All customer records are protected with row-level security and encrypted transport. We never sell your personal information.
              </p>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
