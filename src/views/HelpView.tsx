"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { SupportFaqItem, SupportTicketItem } from "@/models/content.model";
import { StateBottomSheet } from "@/components/StateBottomSheet";

const TOPICS = [
  { id: "orders", title: "Orders & delivery", href: "/orders" },
  { id: "payments", title: "Payments & refunds", href: "/profile/payments" },
  { id: "plan", title: "Plan & subscription", href: "/profile/plan" },
  { id: "account", title: "Account & login", href: "/profile" },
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

interface HelpViewProps {
  initialFaqs: SupportFaqItem[];
  initialTickets: SupportTicketItem[];
}

export function HelpView({ initialFaqs, initialTickets }: HelpViewProps) {
  const [query, setQuery] = useState("");
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [tickets, setTickets] = useState<SupportTicketItem[]>(initialTickets);
  const [chatOpen, setChatOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [supportSheetOpen, setSupportSheetOpen] = useState(false);

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return initialFaqs;
    return initialFaqs.filter(
      (item) => item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q)
    );
  }, [query, initialFaqs]);

  async function handleTicketSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setChatNotice(null);
    try {
      const res = await fetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, message }),
      });
      const json = (await res.json()) as { ok?: boolean; data?: SupportTicketItem };
      if (res.ok && json.data) {
        setTickets((prev) => [json.data as SupportTicketItem, ...prev]);
        setSubject("");
        setMessage("");
        setChatOpen(false);
        setChatNotice("Support ticket submitted! Our team will reply shortly.");
      } else {
        setChatNotice("Could not submit ticket. Please check your message.");
      }
    } catch {
      setChatNotice("Network error while submitting ticket.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[660px] space-y-6">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 -mx-4 -mt-8 flex items-center justify-between border-b border-[#ebe0c9] bg-white px-4 py-3.5 sm:static sm:mx-0 sm:mt-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-3.5">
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
          <div className="grid grid-cols-2 gap-2.5">
            {TOPICS.map((t) => (
              <Link
                key={t.id}
                href={t.href}
                className="flex flex-col items-start gap-2.5 rounded-[14px] border border-[#ebe0c9] bg-white p-3.5 transition hover:border-[#414c3c]/40 sm:p-4"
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
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-medium text-[#1a1818]">Popular questions</h2>
            <button
              type="button"
              onClick={() => setSupportSheetOpen(true)}
              className="cursor-pointer text-[12px] font-medium text-[#414c3c] underline underline-offset-2"
            >
              Your support requests
            </button>
          </div>
          <div className="divide-y divide-[#ebe0c9] overflow-hidden rounded-[14px] border border-[#ebe0c9] bg-white">
            {filteredFaqs.map((item) => {
              const isOpen = openFaq === item.id;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : item.id)}
                    className="flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left text-[13px] font-medium text-[#1a1818] hover:bg-[#fcfaf5]"
                  >
                    <span>{item.question}</span>
                    <span className="text-[#7b7b7b]" aria-hidden="true">
                      {isOpen ? "⌄" : "›"}
                    </span>
                  </button>
                  {isOpen ? (
                    <p className="border-t border-[#ebe0c9] bg-[#fcfaf5] px-4 py-3 text-[12px] leading-[18px] text-[#7b7b7b]">
                      {item.answer}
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
              onClick={() => setChatOpen((v) => !v)}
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
          {chatNotice ? <p className="text-[12px] text-[#e2e573]">{chatNotice}</p> : null}
        </section>

        {chatOpen ? (
          <form
            onSubmit={handleTicketSubmit}
            className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white p-4"
          >
            <p className="text-[13px] font-medium text-[#1a1818]">Message Support</p>
            <input
              type="text"
              required
              minLength={3}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject (e.g. Delivery slot question)"
              className="w-full rounded-[10px] border border-[#ebe0c9] px-3 py-2 text-[13px] text-[#1a1818]"
            />
            <textarea
              required
              minLength={5}
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="How can we help you?"
              className="w-full rounded-[10px] border border-[#ebe0c9] px-3 py-2 text-[13px] text-[#1a1818]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="cursor-pointer rounded-full border border-[#ebe0c9] px-4 py-1.5 text-[12px] text-[#7b7b7b]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="cursor-pointer rounded-full bg-[#414c3c] px-5 py-1.5 text-[12px] font-medium text-white disabled:opacity-50"
              >
                {submitting ? "Sending..." : "Send"}
              </button>
            </div>
          </form>
        ) : null}

        {tickets.length > 0 ? (
          <section className="space-y-2">
            <h2 className="text-[13px] font-medium text-[#1a1818]">Your support tickets</h2>
            <div className="space-y-2">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-[12px] border border-[#ebe0c9] bg-white px-4 py-3 text-[12px]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[#1a1818]">{t.subject}</span>
                    <span className="rounded bg-[#f2f5f1] px-2 py-0.5 text-[10px] font-medium capitalize text-[#414c3c]">
                      {t.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 text-[#7b7b7b]">{t.message}</p>
                  {t.adminReply ? (
                    <p className="mt-2 rounded bg-[#f8f4ec] px-2.5 py-1.5 text-[#414c3c]">
                      Support reply: {t.adminReply}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
      <StateBottomSheet
        open={supportSheetOpen}
        onClose={() => setSupportSheetOpen(false)}
        title="Your support requests"
        descriptionLines={[
          "We reply in the order received.",
          "Tap New request below to message our team.",
        ]}
        primaryAction={{
          label: "New request",
          onClick: () => {
            setSupportSheetOpen(false);
            setChatOpen(true);
          },
        }}
        secondaryAction={{
          label: "Close",
          onClick: () => setSupportSheetOpen(false),
        }}
      />
    </main>
  );
}
