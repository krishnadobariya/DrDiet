"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { ReferralSummary } from "@/models/engagement.model";

interface ReferViewProps {
  summary: ReferralSummary;
}

export function ReferView({ summary }: ReferViewProps) {
  const { referralCode, joinedCount, pendingCount, earnedPaise } = summary;
  const [copied, setCopied] = useState(false);
  const [sharedMsg, setSharedMsg] = useState<string | null>(null);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(referralCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  async function handleShare() {
    const shareUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/?ref=${referralCode}`;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: "Join Dr Diet",
          text: `Use my referral code ${referralCode} to get ₹500 off your first Dr Diet meal plan!`,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setSharedMsg("Invite link copied to clipboard!");
      setTimeout(() => setSharedMsg(null), 2500);
    } catch {
      setSharedMsg(`Share code: ${referralCode}`);
      setTimeout(() => setSharedMsg(null), 2500);
    }
  }

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[660px] space-y-5">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 -mx-4 -mt-8 flex items-center justify-between border-b border-[#ebe0c9] bg-white px-4 py-3.5 sm:static sm:mx-0 sm:mt-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-3.5">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 text-[15px] font-medium text-[#1a1818] hover:opacity-80"
          >
            <span aria-hidden="true">←</span>
            <span>Refer &amp; Earn</span>
          </Link>
        </div>

        {/* Hero Card */}
        <section className="space-y-2.5 rounded-[16px] bg-[#414c3c] px-6 py-7 text-center text-white">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#e2e573] text-[#1a1818]">
            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <rect x="3" y="8" width="14" height="9" rx="1.5" />
              <path d="M10 8v9M3 11h14M10 8C8 8 6.2 6.5 6.2 5.2S8 3.5 10 8Zm0 0c2 0 3.8-1.5 3.8-2.8S12 3.5 10 8Z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h1 className="text-[22px] font-medium">Give ₹500, Get ₹500</h1>
          <p className="mx-auto max-w-[380px] text-[12px] leading-[18px] text-[#f8f4ec]/90">
            Your friend gets ₹500 off their first plan. You get ₹500 in your wallet when they subscribe.
          </p>
        </section>

        {/* Referral Code */}
        <section className="space-y-2">
          <p className="text-[12px] font-medium text-[#1a1818]">Your referral code</p>
          <div className="flex items-center justify-between rounded-[12px] border border-dashed border-[#b5b0a4] bg-white px-4 py-2.5">
            <span className="font-mono text-[15px] font-medium tracking-wide text-[#1a1818]">
              {referralCode}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#e2e573] px-3.5 py-1 text-[12px] font-medium text-[#1a1818] hover:opacity-90"
            >
              <span>{copied ? "Copied" : "Copy"}</span>
              <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <rect x="5" y="5" width="8" height="8" rx="1.2" />
                <path d="M3 11V3h8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </section>

        {/* Share Invite Link */}
        <button
          type="button"
          onClick={handleShare}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#414c3c] py-3 text-[14px] font-medium text-white transition hover:bg-[#353f31]"
        >
          <span>Share Invite Link</span>
          <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
            <circle cx="12" cy="4" r="1.5" />
            <circle cx="4" cy="8" r="1.5" />
            <circle cx="12" cy="12" r="1.5" />
            <path d="m5.3 7.3 5.4-2.6M5.3 8.7l5.4 2.6" />
          </svg>
        </button>

        {sharedMsg ? (
          <p className="text-center text-[12px] font-medium text-[#414c3c]">{sharedMsg}</p>
        ) : null}

        {/* Live Stats from DB */}
        <section className="grid grid-cols-3 divide-x divide-[#ebe0c9] rounded-[14px] border border-[#ebe0c9] bg-white py-3.5 text-center">
          <div>
            <p className="text-[18px] font-semibold text-[#1a1818]">{joinedCount}</p>
            <p className="text-[11px] text-[#7b7b7b]">Friends joined</p>
          </div>
          <div>
            <p className="text-[18px] font-semibold text-[#1a1818]">{pendingCount}</p>
            <p className="text-[11px] text-[#7b7b7b]">Pending</p>
          </div>
          <div>
            <p className="text-[18px] font-semibold text-[#1a1818]">
              ₹{Math.round(earnedPaise / 100).toLocaleString("en-IN")}
            </p>
            <p className="text-[11px] text-[#7b7b7b]">Earned</p>
          </div>
        </section>

        {/* How it works */}
        <section className="space-y-3">
          <h2 className="text-[13px] font-medium text-[#1a1818]">How it works</h2>
          <div className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white p-4">
            {[
              "Share your code or invite link with friends.",
              "They subscribe to any plan using your code.",
              "₹500 lands in your wallet after their first delivery.",
            ].map((text, idx) => (
              <div key={text} className="flex items-center gap-3 text-[13px] text-[#1a1818]">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e2e573] text-[11px] font-semibold text-[#1a1818]">
                  {idx + 1}
                </span>
                <span>{text}</span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[#7b7b7b]">
            Terms apply. Rewards are credited once per referred friend.
          </p>
        </section>
      </div>
    </main>
  );
}
