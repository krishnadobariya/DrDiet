"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";

const TOPICS = [
  { id: "orders", title: "Orders & delivery", href: "/orders" },
  { id: "payments", title: "Payments & refunds", href: "/profile/payments" },
  { id: "plan", title: "Plan & subscription", href: "/profile/plan" },
  { id: "account", title: "Account & login", href: "/profile" },
];

const FAQS = [
  {
    q: "How do I change my delivery slot?",
    a: "Open Manage Plan or My Meals and select a new delivery slot at least 6 hours before dispatch.",
  },
  {
    q: "Can I get a refund for a missed meal?",
    a: "Verified missed deliveries are credited to your Dr Diet Wallet. Check Wallet & Refunds for details.",
  },
  {
    q: "How do I cancel my subscription?",
    a: "Go to Manage Plan → Cancel subscription or Wallet & Refunds to submit a cancellation request for Admin approval.",
  },
];

function TopicIcon({ id }: { id: string }) {
  if (id === "orders") {
    return (
      <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2.5 5.5h9.5v8H2.5z" />
        <path d="M12 8.5h3.5l2 2.5v2.5H12" />
        <circle cx="5.5" cy="14.5" r="1.5" />
        <circle cx="14.5" cy="14.5" r="1.5" />
      </svg>
    );
  }
  if (id === "payments") {
    return (
      <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2.5" y="5" width="15" height="10" rx="1.8" />
        <circle cx="10" cy="10" r="2" />
      </svg>
    );
  }
  if (id === "plan") {
    return (
      <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="14" height="13" rx="2" />
        <path d="M6.5 2.5v3M13.5 2.5v3M3 8h14" />
      </svg>
    );
  }
  return (
    <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="10" cy="6.5" r="3" />
      <path d="M4.5 16.5a5.5 5.5 0 0 1 11 0" />
    </svg>
  );
}

export function HelpView() {
  const [query, setQuery] = useState("");
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [chatNotice, setChatNotice] = useState<string | null>(null);

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FAQS;
    return FAQS.filter((item) => item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q));
  }, [query]);

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[660px] space-y-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-[#ebe0c9] pb-3.5">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 text-[15px] font-medium text-[#1a1818] hover:opacity-80"
          >
            <span aria-hidden="true">←</span>
            <span>Help &amp; Support</span>
          </Link>
        </div>

        {/* Search */}
        <div className="relative">
          <svg
            className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#7b7b7b]"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <circle cx="7" cy="7" r="4.5" />
            <path d="m10.5 10.5 3 3" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for help"
            className="w-full rounded-full border border-[#414c3c]/60 bg-white py-2.5 pr-4 pl-10 text-[13px] text-[#1a1818] placeholder:text-[#7b7b7b]"
          />
        </div>

        {/* Browse topics */}
        <section className="space-y-2.5">
          <h2 className="text-[13px] font-medium text-[#1a1818]">Browse topics</h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {TOPICS.map((t) => (
              <Link
                key={t.id}
                href={t.href}
                className="flex flex-col items-start gap-2.5 rounded-[14px] border border-[#ebe0c9] bg-white p-4 transition hover:border-[#414c3c]/40"
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#f8f4ec] text-[#414c3c]">
                  <TopicIcon id={t.id} />
                </span>
                <span className="text-[13px] font-medium text-[#1a1818]">{t.title}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Popular questions */}
        <section className="space-y-2.5">
          <h2 className="text-[13px] font-medium text-[#1a1818]">Popular questions</h2>
          <div className="divide-y divide-[#ebe0c9] overflow-hidden rounded-[14px] border border-[#ebe0c9] bg-white">
            {filteredFaqs.map((item) => {
              const isOpen = openFaq === item.q;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : item.q)}
                    className="flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left text-[13px] font-medium text-[#1a1818] hover:bg-[#fcfaf5]"
                  >
                    <span>{item.q}</span>
                    <span className="text-[#7b7b7b]" aria-hidden="true">
                      {isOpen ? "⌄" : "›"}
                    </span>
                  </button>
                  {isOpen ? (
                    <p className="border-t border-[#ebe0c9] bg-[#fcfaf5] px-4 py-3 text-[12px] leading-[18px] text-[#7b7b7b]">
                      {item.a}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {/* Still need help? */}
        <section className="space-y-3 rounded-[16px] bg-[#414c3c] p-5 text-white">
          <div>
            <h2 className="text-[15px] font-medium">Still need help?</h2>
            <p className="mt-0.5 text-[12px] text-[#f8f4ec]/85">
              Our team replies within 10 minutes, 8 AM – 10 PM.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setChatNotice("Live support chat is open 8 AM – 10 PM IST.")}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#e2e573] py-2 text-[12px] font-medium text-[#1a1818] hover:opacity-90"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <path d="M2.5 3.5h11v7.5h-6l-3 2v-2h-2V3.5Z" strokeLinejoin="round" />
              </svg>
              <span>Chat</span>
            </button>
            <a
              href="tel:+919876543210"
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#e2e573] py-2 text-[12px] font-medium text-[#1a1818] hover:opacity-90"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <path d="M3.5 3h2.2l1 2.5-1.2 1a7.5 7.5 0 0 0 3 3l1-1.2 2.5 1v2.2a1 1 0 0 1-1.1 1A9.5 9.5 0 0 1 2.5 4.1 1 1 0 0 1 3.5 3Z" strokeLinejoin="round" />
              </svg>
              <span>Call</span>
            </a>
            <a
              href="mailto:support@drdiet.fit"
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#e2e573] py-2 text-[12px] font-medium text-[#1a1818] hover:opacity-90"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <rect x="2.5" y="3.5" width="11" height="9" rx="1.5" />
                <path d="m2.5 4.5 5.5 4 5.5-4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Email</span>
            </a>
          </div>
          {chatNotice ? (
            <p className="text-[12px] text-[#e2e573]">{chatNotice}</p>
          ) : null}
        </section>
      </div>
    </main>
  );
}
