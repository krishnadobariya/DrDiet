"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useEffect, useRef, useState } from "react";

const SUBJECTS = [
  "General Inquiry",
  "Subscription Question",
  "Franchise Inquiry",
  "Catering Request",
  "B2B Partnership",
  "Press / Media",
  "Feedback",
  "Other",
];

export function ContactView() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "General Inquiry",
    message: "",
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
          }
        });
      },
      { threshold: 0.08 }
    );
    root.querySelectorAll(".fade-up").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const name = form.name.trim();
    const email = form.email.trim();
    const message = form.message.trim();
    const digits = form.phone.replace(/\D/g, "").slice(-10);

    if (!name || !email || !message) {
      setError("Please fill in your name, email and message.");
      return;
    }
    if (form.phone.trim() && digits.length !== 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setSending(true);
    const text = `Hi Dr Diet! (${form.subject})\n\nName: ${name}\nEmail: ${email}\nPhone: ${digits || "N/A"}\nMessage: ${message}`;
    window.open(
      `https://wa.me/917015732242?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
    setSending(false);
    setSent(true);
  }

  return (
    <div ref={rootRef} className="overflow-x-hidden bg-[#f8f4ec] text-[#414c3c]">
      {/* 1. Hero Section */}
      <section className="relative z-[2] bg-[#414c3c] text-center">
        <div className="relative z-[1] mx-auto flex max-w-[1200px] flex-col items-center gap-2.5 px-4 pt-10 pb-12 sm:px-6 sm:pt-14 sm:pb-16">
          <h1 className="font-display m-0 text-[2rem] leading-[1.38] font-normal text-[#f8f4ec] sm:text-[clamp(2.4rem,4.8vw,3.9rem)]">
            Let&apos;s Talk. We&apos;re Here for You.
          </h1>
          <p className="m-0 max-w-[712px] text-[1rem] leading-[1.45] text-[#ebe0c9] sm:text-[1.125rem] sm:leading-[1.5]">
            Questions, feedback, partnership enquiries, or just want to say hi, we&apos;d love to
            hear from you.
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand_assets/about/hero-wave.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[18px] left-0 z-[2] block h-[34px] w-full object-cover sm:-bottom-[48px] sm:h-auto"
        />
      </section>

      {/* 2. Contact Grid */}
      <section className="pt-20 pb-16 sm:pt-28 sm:pb-20">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-start gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.5fr] lg:gap-16">
          {/* Left: Reach Us Directly */}
          <div className="fade-up">
            <h2 className="font-display mb-1.5 text-[clamp(2.1rem,3.6vw,2.7rem)] font-normal text-[#414c3c]">
              Reach Us Directly
            </h2>
            <p className="mb-6 text-[0.95rem] text-[#5a6554]">
              Choose the way that works best for you.
            </p>

            <div className="mb-9 flex flex-col gap-3">
              {/* WhatsApp Highlight Card */}
              <a
                href="https://wa.me/917015732242"
                target="_blank"
                rel="noopener noreferrer"
                className="relative flex items-start gap-3.5 rounded-[20px] border-[1.5px] border-[#e2e573] bg-[#e2e573] py-4 pr-11 pl-[18px] no-underline transition hover:brightness-95"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#414c3c] text-white">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" />
                  </svg>
                </div>
                <div className="flex flex-col gap-0.5">
                  <strong className="text-[0.9rem] text-[#414c3c]">WhatsApp (Fastest)</strong>
                  <span className="text-[0.85rem] text-[#414c3c]">+91 70157 32242</span>
                  <span className="text-[0.75rem] text-[#414c3c]/75">
                    Typically replies within 15 minutes
                  </span>
                </div>
                <span className="absolute top-4 right-[18px] text-[0.85rem] text-[#414c3c]" aria-hidden="true">
                  ↗
                </span>
              </a>

              {/* Phone */}
              <a
                href="tel:+917015732242"
                className="flex items-start gap-3.5 rounded-[20px] border-[1.5px] border-[#e2ddd0] bg-white px-[18px] py-4 no-underline transition hover:translate-x-1 hover:border-[#414c3c]"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f8f4ec] text-[#414c3c]">
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.6a2 2 0 0 1-.4 2.1L8.1 9.7a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.8.3 1.7.6 2.6.7a2 2 0 0 1 1.9 2.2Z" />
                  </svg>
                </div>
                <div className="flex flex-col gap-0.5">
                  <strong className="text-[0.9rem] text-[#414c3c]">Phone</strong>
                  <span className="text-[0.85rem] text-[#414c3c]">+91 70157 32242</span>
                  <span className="text-[0.75rem] text-[#5a6554]">Mon–Sat, 9am–8pm</span>
                </div>
              </a>

              {/* Email */}
              <a
                href="mailto:drdietdelhi@gmail.com"
                className="flex items-start gap-3.5 rounded-[20px] border-[1.5px] border-[#e2ddd0] bg-white px-[18px] py-4 no-underline transition hover:translate-x-1 hover:border-[#414c3c]"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f8f4ec] text-[#414c3c]">
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3 7 9 6 9-6" />
                  </svg>
                </div>
                <div className="flex flex-col gap-0.5">
                  <strong className="text-[0.9rem] text-[#414c3c]">Email</strong>
                  <span className="text-[0.85rem] text-[#414c3c]">drdietdelhi@gmail.com</span>
                  <span className="text-[0.75rem] text-[#5a6554]">We respond within 24 hours</span>
                </div>
              </a>

              {/* Head Office */}
              <div className="flex items-start gap-3.5 rounded-[20px] border-[1.5px] border-[#e2ddd0] bg-white px-[18px] py-4 transition hover:translate-x-1 hover:border-[#414c3c]">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f8f4ec] text-[#414c3c]">
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Z" />
                    <circle cx="12" cy="11" r="2.2" />
                  </svg>
                </div>
                <div className="flex flex-col gap-0.5">
                  <strong className="text-[0.9rem] text-[#414c3c]">Head Office</strong>
                  <span className="text-[0.85rem] text-[#414c3c]">
                    Dr Diet, Plot 201, Modern Market, Sector 70
                  </span>
                  <span className="text-[0.75rem] text-[#5a6554]">Mohali, 160070</span>
                </div>
              </div>

              {/* Order Online */}
              <div className="flex items-start gap-3.5 rounded-[20px] border-[1.5px] border-[#e2ddd0] bg-white px-[18px] py-4 transition hover:translate-x-1 hover:border-[#414c3c]">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f8f4ec] text-[#414c3c]">
                  <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="5.5" cy="17.5" r="2.5" />
                    <circle cx="17.5" cy="17.5" r="2.5" />
                    <path d="M15 6h3l2 5h-5V6zM3 15h8l3-5H7" />
                  </svg>
                </div>
                <div className="flex flex-col gap-0.5">
                  <strong className="text-[0.9rem] text-[#414c3c]">Order Online</strong>
                  <span className="text-[0.85rem] text-[#414c3c]">
                    Search &ldquo;Dr. Diet&rdquo; on Swiggy &amp; Zomato
                  </span>
                  <span className="text-[0.75rem] text-[#5a6554]">
                    Delhi, Gurgaon, Noida, Chandigarh, Mohali &amp; Bengaluru
                  </span>
                </div>
              </div>
            </div>

            {/* Follow Us */}
            <div>
              <h3 className="mb-3.5 text-[0.9rem] font-semibold tracking-[0.1em] text-[#5a6554] uppercase">
                Follow Us
              </h3>
              <div className="flex gap-2.5">
                <a
                  href="https://instagram.com/drdiet.fit"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-full border-[1.5px] border-[#e2ddd0] bg-white text-[#414c3c] transition hover:-translate-y-0.5 hover:border-[#414c3c] hover:bg-[#414c3c] hover:text-white"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-full border-[1.5px] border-[#e2ddd0] bg-white text-[#414c3c] transition hover:-translate-y-0.5 hover:border-[#414c3c] hover:bg-[#414c3c] hover:text-white"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>

          {/* Right: Message Form Card */}
          <div className="fade-up stagger-2 rounded-[24px] border-[1.5px] border-[#e2ddd0] bg-white p-6 sm:p-10">
            {sent ? (
              <div className="flex flex-col items-center gap-4 px-5 py-10 text-center">
                <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-[#414c3c]/10 text-[#414c3c]">
                  <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m5 13 4 4L19 7" />
                  </svg>
                </div>
                <h2 className="font-display text-[2.2rem] font-normal text-[#414c3c]">
                  Message Sent!
                </h2>
                <p className="max-w-[380px] text-[0.95rem] leading-[1.8] text-[#5a6554]">
                  Thanks for reaching out — our team will get back to you within 24 hours.
                </p>
              </div>
            ) : (
              <>
                <div className="mb-7 flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-display mb-1.5 text-[clamp(2.1rem,3.6vw,2.7rem)] font-normal text-[#414c3c]">
                      Send a Message
                    </h2>
                    <p className="text-[0.95rem] text-[#5a6554]">
                      We&apos;ll get back to you within 24 hours.
                    </p>
                  </div>
                  <span className="mt-1 text-[0.75rem] whitespace-nowrap text-[#5a6554]">
                    * Required
                  </span>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="contact-name" className="mb-1.5 block text-[0.85rem] font-semibold text-[#414c3c]">
                        Full name *
                      </label>
                      <input
                        id="contact-name"
                        name="name"
                        type="text"
                        required
                        placeholder="Your full name"
                        value={form.name}
                        onChange={handleChange}
                        className="w-full rounded-[12px] border-[1.5px] border-[#e2ddd0] px-4 py-3 text-[14px] text-[#1a1818] outline-none focus:border-[#414c3c]"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-email" className="mb-1.5 block text-[0.85rem] font-semibold text-[#414c3c]">
                        Email address *
                      </label>
                      <input
                        id="contact-email"
                        name="email"
                        type="email"
                        required
                        placeholder="you@email.com"
                        value={form.email}
                        onChange={handleChange}
                        className="w-full rounded-[12px] border-[1.5px] border-[#e2ddd0] px-4 py-3 text-[14px] text-[#1a1818] outline-none focus:border-[#414c3c]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="contact-phone" className="mb-1.5 block text-[0.85rem] font-semibold text-[#414c3c]">
                        Phone number
                      </label>
                      <input
                        id="contact-phone"
                        name="phone"
                        type="tel"
                        placeholder="Your phone number"
                        value={form.phone}
                        onChange={handleChange}
                        className="w-full rounded-[12px] border-[1.5px] border-[#e2ddd0] px-4 py-3 text-[14px] text-[#1a1818] outline-none focus:border-[#414c3c]"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-subject" className="mb-1.5 block text-[0.85rem] font-semibold text-[#414c3c]">
                        Subject
                      </label>
                      <LuxurySelect
                        id="contact-subject"
                        name="subject"
                        value={form.subject}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, subject: e.target.value }))
                        }
                        className="w-full rounded-[12px] border-[1.5px] border-[#e2ddd0] bg-white px-4 py-3 text-[14px] text-[#1a1818] outline-none focus:border-[#414c3c]"
                      >
                        {SUBJECTS.map((sub) => (
                          <option key={sub} value={sub}>
                            {sub}
                          </option>
                        ))}
                      </LuxurySelect>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-message" className="mb-1.5 block text-[0.85rem] font-semibold text-[#414c3c]">
                      Message *
                    </label>
                    <textarea
                      id="contact-message"
                      name="message"
                      rows={4}
                      required
                      placeholder="How can we help you?"
                      value={form.message}
                      onChange={handleChange}
                      className="w-full rounded-[12px] border-[1.5px] border-[#e2ddd0] px-4 py-3 text-[14px] text-[#1a1818] outline-none focus:border-[#414c3c]"
                    />
                  </div>

                  {error ? (
                    <p role="alert" className="text-[0.9rem] font-medium text-[#c0392b]">
                      {error}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#414c3c] px-6 py-3.5 text-[14px] font-medium text-white transition hover:bg-[#323b2e] disabled:opacity-50"
                  >
                    <span>{sending ? "Sending…" : "Send Message"}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
