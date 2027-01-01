"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useEffect, useRef, useState } from "react";

const QUICK_NAV = [
  {
    icon: "store",
    title: "Own a franchise",
    desc: "Build a business with purpose",
    href: "#franchise",
  },
  {
    icon: "utensils",
    title: "Feed your team",
    desc: "Healthy catering & partnerships",
    href: "#corporate",
  },
  {
    icon: "users",
    title: "Join our team",
    desc: "Bring your skills to the table",
    href: "#careers",
  },
] as const;

const FRANCHISE_PERKS = [
  "Full franchise training program (4 weeks)",
  "Kitchen setup & equipment support",
  "Ongoing operational support & quality audits",
  "Marketing materials & digital support",
  "Exclusive territory rights",
  "Access to proprietary meal planning system",
  "Dedicated franchise account manager",
];

const CORPORATE_TIERS = [
  { name: "Small Team", size: "10–50 employees", price: "From ₹150/person/day" },
  { name: "Enterprise", size: "50–500 employees", price: "Custom Pricing" },
  { name: "Events", size: "One-time catering", price: "Quote on Request" },
];

const CORPORATE_REASONS = [
  "Flexible delivery schedules",
  "Customized to dietary needs & preferences",
  "Branded packaging available",
  "Dedicated account manager",
  "Monthly invoicing",
  "Nutritional reporting available",
];

const PARTNERS = [
  {
    icon: "dumbbell",
    title: "Gyms & Fitness Centers",
    desc: "Offer your members customized meal plans. Rev-share or white-label available.",
  },
  {
    icon: "hospital",
    title: "Medical Clinics",
    desc: "Therapeutic nutrition programs for your patients. Certified and medically aligned.",
  },
  {
    icon: "hotel",
    title: "Hotels & Resorts",
    desc: "In-room healthy meal delivery for health-conscious guests.",
  },
  {
    icon: "spa",
    title: "Wellness Centers",
    desc: "Complete the wellness experience with science-backed nutrition programs.",
  },
] as const;

const CAREER_TAGS = ["Kitchen & culinary", "Operations", "Marketing & branding"];

function QuickNavIcon({ kind }: { kind: "store" | "utensils" | "users" }) {
  if (kind === "store") {
    return (
      <svg className="h-[18px] w-[18px] shrink-0 text-[#e2e573]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 9l2-5h14l2 5" />
        <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
        <path d="M5 12v8h14v-8" />
      </svg>
    );
  }
  if (kind === "utensils") {
    return (
      <svg className="h-[18px] w-[18px] shrink-0 text-[#e2e573]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M17 3v18M17 3c2.5 0 4 2 4 5s-1.5 5-4 5" />
      </svg>
    );
  }
  return (
    <svg className="h-[18px] w-[18px] shrink-0 text-[#e2e573]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function PartnerIcon({ kind }: { kind: "dumbbell" | "hospital" | "hotel" | "spa" }) {
  if (kind === "dumbbell") {
    return (
      <svg className="mb-3.5 block h-5 w-5 text-[#414c3c]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11" />
      </svg>
    );
  }
  if (kind === "hospital") {
    return (
      <svg className="mb-3.5 block h-5 w-5 text-[#414c3c]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M12 8v6M9 11h6" />
      </svg>
    );
  }
  if (kind === "hotel") {
    return (
      <svg className="mb-3.5 block h-5 w-5 text-[#414c3c]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 21V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v16M9 21v-4h6v4M8 7h2M14 7h2M8 11h2M14 11h2" />
      </svg>
    );
  }
  return (
    <svg className="mb-3.5 block h-5 w-5 text-[#414c3c]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3c-2.5 3-4 5.8-4 8.5a4 4 0 0 0 8 0C16 8.8 14.5 6 12 3Z" />
      <path d="M4.5 14c1.5 2 3.5 3.5 7.5 3.5s6-1.5 7.5-3.5" />
    </svg>
  );
}

function CheckIcon({ className = "h-3.5 w-3.5 shrink-0 text-[#414c3c]" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m3.5 8.5 3 3 6-6.5" />
    </svg>
  );
}

export function JoinUsView() {
  const rootRef = useRef<HTMLDivElement>(null);

  const [franchise, setFranchise] = useState({ name: "", phone: "", city: "" });
  const [franchiseSent, setFranchiseSent] = useState(false);
  const [franchiseError, setFranchiseError] = useState<string | null>(null);

  const [career, setCareer] = useState({
    name: "",
    email: "",
    phone: "",
    area: "",
    about: "",
    cvLink: "",
  });
  const [careerSent, setCareerSent] = useState(false);
  const [careerBusy, setCareerBusy] = useState(false);
  const [careerError, setCareerError] = useState<string | null>(null);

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

  function handleFranchiseSubmit(e: React.FormEvent) {
    e.preventDefault();
    const name = franchise.name.trim();
    const phone = franchise.phone.replace(/\D/g, "").slice(-10);
    const city = franchise.city.trim();

    if (!name || !city) {
      setFranchiseError("Please enter your name and preferred city.");
      return;
    }
    if (phone.length !== 10) {
      setFranchiseError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setFranchiseError(null);
    const msg = `Hi Dr Diet! I'm interested in a franchise.\n\nName: ${name}\nPhone: ${phone}\nPreferred city: ${city}`;
    window.open(
      `https://wa.me/917015732242?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
    setFranchiseSent(true);
  }

  function handleCareerSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!career.name.trim() || !career.email.trim() || !career.area || !career.cvLink.trim()) {
      setCareerError("Please fill all required fields.");
      return;
    }
    setCareerBusy(true);
    setCareerError(null);
    const msg = `Hi Dr Diet! Career Application:\n\nName: ${career.name.trim()}\nEmail: ${career.email.trim()}\nPhone: ${career.phone.trim() || "N/A"}\nArea: ${career.area}\nCV: ${career.cvLink.trim()}\nAbout: ${career.about.trim()}`;
    window.open(
      `https://wa.me/917015732242?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
    setCareerBusy(false);
    setCareerSent(true);
  }

  return (
    <div ref={rootRef} className="overflow-x-hidden bg-[#f8f4ec] text-[#414c3c]">
      {/* 1. Hero Section with Quick-Nav */}
      <section className="relative z-[2] bg-[#414c3c] text-center">
        <div className="relative z-[1] mx-auto flex max-w-[1200px] flex-col items-center gap-2.5 px-4 pt-10 pb-12 sm:px-6 sm:pt-14 sm:pb-16">
          <h1 className="font-display m-0 text-[2rem] leading-[1.38] font-normal text-[#f8f4ec] sm:text-[clamp(2.4rem,4.8vw,3.9rem)]">
            Grow with Dr Diet. Make a difference.
          </h1>
          <p className="m-0 max-w-[712px] text-[1rem] leading-[1.45] text-[#ebe0c9] sm:text-[1.125rem] sm:leading-[1.5]">
            Good food brings people together. Build a franchise, nourish your workplace, or help us
            make healthy eating an everyday choice.
          </p>

          <div className="mt-8 grid w-full grid-cols-1 gap-5 text-left md:grid-cols-3 md:gap-8">
            {QUICK_NAV.map((item) => (
              <a
                key={item.title}
                href={item.href}
                className="group flex items-center gap-3.5 border-t border-[#e2e573]/25 pt-5 no-underline"
              >
                <QuickNavIcon kind={item.icon} />
                <span className="flex flex-1 flex-col gap-0.5">
                  <strong className="text-[0.95rem] font-semibold text-[#f8f4ec] transition group-hover:text-[#e2e573]">
                    {item.title}
                  </strong>
                  <small className="text-[0.8rem] text-[#ebe0c9] transition group-hover:text-[#e2e573]">
                    {item.desc}
                  </small>
                </span>
                <span className="rotate-45 text-[0.95rem] text-[#e2e573]" aria-hidden="true">
                  →
                </span>
              </a>
            ))}
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand_assets/about/hero-wave.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-[18px] left-0 z-[2] block h-[34px] w-full object-cover sm:-bottom-[48px] sm:h-auto"
        />
      </section>

      {/* 2. Franchise Partnership */}
      <section id="franchise" className="bg-white pt-24 pb-16 sm:pt-36 sm:pb-20">
        <div className="mx-auto mb-16 grid max-w-[1200px] grid-cols-1 items-start gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
          <div className="fade-up">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand_assets/Cafe Interior 1.png"
              alt="Dr Diet franchise outlet interior"
              loading="lazy"
              className="mb-4 block aspect-[4/3] w-full rounded-[24px] object-cover"
            />
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-[18px] border-[1.5px] border-[#e2ddd0] bg-white px-4 py-5">
                <strong className="mb-1.5 block text-[1.6rem] leading-none font-extrabold text-[#414c3c] sm:text-[1.8rem]">
                  6
                </strong>
                <span className="text-[0.78rem] text-[#5a6554]">Years of operations</span>
              </div>
              <div className="rounded-[18px] border-[1.5px] border-[#e2ddd0] bg-white px-4 py-5">
                <strong className="mb-1.5 block text-[1.6rem] leading-none font-extrabold text-[#414c3c] sm:text-[1.8rem]">
                  17
                </strong>
                <span className="text-[0.78rem] text-[#5a6554]">Successful branches</span>
              </div>
              <div className="rounded-[18px] border-[1.5px] border-[#e2ddd0] bg-white px-4 py-5">
                <strong className="mb-1.5 block text-[1.6rem] leading-none font-extrabold text-[#414c3c] sm:text-[1.8rem]">
                  12-15mo
                </strong>
                <span className="text-[0.78rem] text-[#5a6554]">Avg. payback period</span>
              </div>
            </div>
          </div>

          <div className="fade-up stagger-2">
            <span className="mb-3 inline-block rounded-full border border-[#414c3c] px-3.5 py-1 text-[12px] font-medium text-[#414c3c]">
              Franchise Partnership
            </span>
            <h2 className="font-display mb-4 text-[clamp(2.2rem,4.8vw,3.3rem)] leading-[1.25] font-normal text-[#414c3c]">
              Your ambition. Our next chapter.
            </h2>
            <p className="mb-6 text-[1rem] leading-[1.7] text-[#5a6554]">
              Become a Dr Diet franchise partner. Our proven business model, full operational
              support and brand give you a way to bring wholesome food to your city.
            </p>
            <h3 className="mb-3.5 text-[0.95rem] font-semibold text-[#414c3c]">What you get</h3>
            <ul className="mb-8 flex flex-col gap-3">
              {FRANCHISE_PERKS.map((perk) => (
                <li key={perk} className="flex items-center gap-2.5 text-[0.92rem] text-[#414c3c]">
                  <CheckIcon />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3.5">
              <a
                href="https://www.drdiet.fit/brand_assets/Pitch%20Deck%20Dr%20Diet.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 rounded-full bg-[#414c3c] px-6 py-3 text-[14px] font-medium text-white transition hover:bg-[#323b2e]"
              >
                <span>View Franchise Deck</span>
                <span aria-hidden="true">↓</span>
              </a>
              <a
                href="https://wa.me/917015732242?text=I%27m%20interested%20in%20a%20Dr%20Diet%20franchise"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 rounded-full border border-[#414c3c] px-6 py-3 text-[14px] font-medium text-[#414c3c] transition hover:bg-[#f8f4ec]"
              >
                <span>Inquire About Franchise</span>
                <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </div>

        {/* Franchise Enquiry Band */}
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="grid grid-cols-1 items-center gap-6 rounded-[24px] bg-[#414c3c] px-6 py-8 lg:grid-cols-[1fr_1.4fr] lg:gap-10 lg:px-12 lg:py-10">
            <div>
              <h3 className="font-display mb-2 text-[clamp(1.8rem,3.12vw,2.4rem)] font-normal text-[#f8f4ec]">
                Let&apos;s bring Dr Diet to your city.
              </h3>
              <p className="text-[0.92rem] text-[#ebe0c9]">
                Tell us a little about yourself to start the conversation.
              </p>
            </div>

            {franchiseSent ? (
              <p className="flex items-center gap-2.5 text-[0.95rem] text-[#f8f4ec]">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#e2e573] text-[#414c3c]">
                  <CheckIcon className="h-3.5 w-3.5" />
                </span>
                <span>Thanks! Our franchise team will reach out on WhatsApp shortly.</span>
              </p>
            ) : (
              <form
                onSubmit={handleFranchiseSubmit}
                className="grid grid-cols-1 items-end gap-3.5 lg:grid-cols-[1fr_1fr_1fr_auto]"
              >
                <div>
                  <label htmlFor="franchise-name" className="mb-1.5 block text-[0.85rem] text-[#f8f4ec]">
                    Full name *
                  </label>
                  <input
                    id="franchise-name"
                    type="text"
                    required
                    placeholder="Your full name"
                    value={franchise.name}
                    onChange={(e) => setFranchise({ ...franchise, name: e.target.value })}
                    className="w-full rounded-[12px] bg-white px-4 py-3 text-[14px] text-[#1a1818] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="franchise-phone" className="mb-1.5 block text-[0.85rem] text-[#f8f4ec]">
                    Phone number *
                  </label>
                  <input
                    id="franchise-phone"
                    type="tel"
                    required
                    placeholder="Your phone number"
                    value={franchise.phone}
                    onChange={(e) => setFranchise({ ...franchise, phone: e.target.value })}
                    className="w-full rounded-[12px] bg-white px-4 py-3 text-[14px] text-[#1a1818] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="franchise-city" className="mb-1.5 block text-[0.85rem] text-[#f8f4ec]">
                    Preferred city *
                  </label>
                  <input
                    id="franchise-city"
                    type="text"
                    required
                    placeholder="City of interest"
                    value={franchise.city}
                    onChange={(e) => setFranchise({ ...franchise, city: e.target.value })}
                    className="w-full rounded-[12px] bg-white px-4 py-3 text-[14px] text-[#1a1818] outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#e2e573] px-6 py-3 text-[14px] font-semibold whitespace-nowrap text-[#414c3c] transition hover:brightness-95"
                >
                  <span>Send Enquiry</span>
                  <span aria-hidden="true">→</span>
                </button>
                {franchiseError ? (
                  <p className="text-[12px] text-[#fde8e8] lg:col-span-4">{franchiseError}</p>
                ) : null}
              </form>
            )}
          </div>
        </div>
      </section>

      {/* 3. Corporate Services & B2B Partnerships */}
      <section id="corporate" className="bg-[#f8f4ec] py-16 sm:py-20">
        <div className="mx-auto mb-16 grid max-w-[1200px] grid-cols-1 items-start gap-10 px-4 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div className="fade-up">
            <span className="mb-3 inline-block rounded-full border border-[#414c3c] px-3.5 py-1 text-[12px] font-medium text-[#414c3c]">
              Corporate Services
            </span>
            <h2 className="font-display mb-4 text-[clamp(2.2rem,4.8vw,3.3rem)] leading-[1.25] font-normal text-[#414c3c]">
              A healthier team starts at the table.
            </h2>
            <p className="mb-6 text-[1rem] leading-[1.7] text-[#5a6554]">
              Fuel your team&apos;s performance with daily catered healthy meals. Dr Diet makes
              corporate wellness effortless, with food that fits your workplace.
            </p>
            <div className="mb-7 border-l-[3px] border-[#414c3c] pl-4 text-[0.95rem] text-[#414c3c]">
              Studies show employees who eat well are 25% more productive and 35% less absent.
            </div>
            <div className="mb-9 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              {CORPORATE_TIERS.map((tier) => (
                <div
                  key={tier.name}
                  className="flex flex-col gap-1 rounded-[18px] border-[1.5px] border-[#e2ddd0] bg-white px-4 py-4"
                >
                  <strong className="text-[0.95rem] text-[#414c3c]">{tier.name}</strong>
                  <span className="text-[0.8rem] text-[#5a6554]">{tier.size}</span>
                  <span className="text-[0.85rem] font-bold text-[#414c3c]">{tier.price}</span>
                </div>
              ))}
            </div>
            <h3 className="mb-3.5 text-[0.95rem] font-semibold text-[#414c3c]">
              Why companies choose Dr Diet
            </h3>
            <ul className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
              {CORPORATE_REASONS.map((reason) => (
                <li key={reason} className="flex items-center gap-2.5 text-[0.92rem] text-[#414c3c]">
                  <CheckIcon />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="fade-up stagger-2 order-first lg:order-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand_assets/achari paneer bowl.jpg"
              alt="Healthy corporate meal bowl"
              loading="lazy"
              className="block h-full min-h-[280px] w-full rounded-[24px] object-cover lg:min-h-[420px]"
            />
          </div>
        </div>

        {/* B2B Partner Band */}
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="rounded-[24px] bg-[#e2e573] px-6 py-8 lg:px-12 lg:py-10">
            <div className="mb-10 flex flex-col items-start justify-between gap-6 md:flex-row md:gap-8">
              <div>
                <h3 className="font-display mb-2.5 text-[clamp(1.95rem,3.36vw,2.55rem)] font-normal text-[#414c3c]">
                  Let&apos;s build something together.
                </h3>
                <p className="max-w-[540px] text-[0.95rem] text-[#414c3c]">
                  Run a gym, clinic, hotel or wellness center? Give your clients the missing piece
                  of their health journey: expert nutrition. We grow together.
                </p>
              </div>
              <a
                href="https://wa.me/917015732242?text=I%27m%20interested%20in%20a%20B2B%20partnership%20with%20Dr%20Diet"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#414c3c] px-6 py-3 text-[14px] font-medium whitespace-nowrap text-white transition hover:bg-[#323b2e]"
              >
                <span>Start a Partnership Conversation</span>
                <span aria-hidden="true">→</span>
              </a>
            </div>

            <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-4">
              {PARTNERS.map((p) => (
                <div key={p.title}>
                  <PartnerIcon kind={p.icon} />
                  <strong className="mb-1.5 block text-[0.95rem] text-[#414c3c]">{p.title}</strong>
                  <p className="m-0 text-[0.85rem] leading-[1.6] text-[#414c3c]/80">{p.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Careers */}
      <section id="careers" className="bg-[#414c3c] py-16 sm:py-20">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-start gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16">
          <div className="fade-up">
            <span className="mb-3 inline-block rounded-full border border-[#ebe0c9] px-3.5 py-1 text-[12px] font-medium text-[#f8f4ec]">
              Careers
            </span>
            <h2 className="font-display mb-4 text-[clamp(2.2rem,4.8vw,3.3rem)] leading-[1.25] font-normal text-white">
              Bring your talent
              <br />
              to the table.
            </h2>
            <p className="mb-6 text-[1rem] leading-[1.7] text-[#ebe0c9]">
              Behind every meal are people who care. If you&apos;re passionate about food, nutrition
              and making healthy eating easier, we&apos;d love to hear from you.
            </p>
            <div className="mb-7 flex flex-wrap gap-2.5">
              {CAREER_TAGS.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border-[1.5px] border-[#ebe0c9] px-[18px] py-2 text-[0.82rem] text-[#f8f4ec]"
                >
                  {tag}
                </span>
              ))}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=900&q=80"
              alt="Dr Diet kitchen team preparing food"
              loading="lazy"
              className="block aspect-[16/10] w-full rounded-[24px] object-cover"
            />
          </div>

          <div className="fade-up stagger-2 rounded-[24px] bg-white p-6 sm:p-9">
            {careerSent ? (
              <div className="py-6 text-center">
                <div className="mx-auto mb-4 flex h-[60px] w-[60px] items-center justify-center rounded-full bg-[#414c3c]/10 text-[#414c3c]">
                  <CheckIcon className="h-6 w-6" />
                </div>
                <h3 className="font-display mb-2 text-[clamp(1.95rem,3.36vw,2.4rem)] font-normal text-[#414c3c]">
                  Application Sent!
                </h3>
                <p className="text-[0.92rem] text-[#5a6554]">
                  Thanks for reaching out — our team will review your application and get back to
                  you soon.
                </p>
              </div>
            ) : (
              <>
                <h3 className="font-display mb-1.5 text-[clamp(1.95rem,3.36vw,2.4rem)] font-normal text-[#414c3c]">
                  Introduce yourself.
                </h3>
                <p className="mb-6 text-[0.92rem] text-[#5a6554]">
                  Share your interests and experience with the Dr Diet team.
                </p>

                <form onSubmit={handleCareerSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="careers-name" className="mb-1.5 block text-[0.85rem] font-semibold text-[#414c3c]">
                        Full name *
                      </label>
                      <input
                        id="careers-name"
                        type="text"
                        required
                        placeholder="Your full name"
                        value={career.name}
                        onChange={(e) => setCareer({ ...career, name: e.target.value })}
                        className="w-full rounded-[12px] border-[1.5px] border-[#e2ddd0] px-4 py-3 text-[14px] text-[#1a1818] outline-none focus:border-[#414c3c]"
                      />
                    </div>
                    <div>
                      <label htmlFor="careers-email" className="mb-1.5 block text-[0.85rem] font-semibold text-[#414c3c]">
                        Email address *
                      </label>
                      <input
                        id="careers-email"
                        type="email"
                        required
                        placeholder="you@email.com"
                        value={career.email}
                        onChange={(e) => setCareer({ ...career, email: e.target.value })}
                        className="w-full rounded-[12px] border-[1.5px] border-[#e2ddd0] px-4 py-3 text-[14px] text-[#1a1818] outline-none focus:border-[#414c3c]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="careers-phone" className="mb-1.5 block text-[0.85rem] font-semibold text-[#414c3c]">
                        Phone number
                      </label>
                      <input
                        id="careers-phone"
                        type="tel"
                        placeholder="Your phone number"
                        value={career.phone}
                        onChange={(e) => setCareer({ ...career, phone: e.target.value })}
                        className="w-full rounded-[12px] border-[1.5px] border-[#e2ddd0] px-4 py-3 text-[14px] text-[#1a1818] outline-none focus:border-[#414c3c]"
                      />
                    </div>
                    <div>
                      <label htmlFor="careers-area" className="mb-1.5 block text-[0.85rem] font-semibold text-[#414c3c]">
                        Area of interest *
                      </label>
                      <LuxurySelect
                        id="careers-area"
                        required
                        value={career.area}
                        onChange={(e) => setCareer({ ...career, area: e.target.value })}
                        className="w-full rounded-[12px] border-[1.5px] border-[#e2ddd0] bg-white px-4 py-3 text-[14px] text-[#1a1818] outline-none focus:border-[#414c3c]"
                      >
                        <option value="">Select an area</option>
                        <option value="Kitchen & Culinary">Kitchen &amp; Culinary</option>
                        <option value="Operations">Operations</option>
                        <option value="Marketing & Branding">Marketing &amp; Branding</option>
                        <option value="Delivery">Delivery</option>
                        <option value="Other">Other</option>
                      </LuxurySelect>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="careers-about" className="mb-1.5 block text-[0.85rem] font-semibold text-[#414c3c]">
                      A little about you
                    </label>
                    <textarea
                      id="careers-about"
                      rows={3}
                      placeholder="Tell us about your experience and what you'd like to do."
                      value={career.about}
                      onChange={(e) => setCareer({ ...career, about: e.target.value })}
                      className="w-full rounded-[12px] border-[1.5px] border-[#e2ddd0] px-4 py-3 text-[14px] text-[#1a1818] outline-none focus:border-[#414c3c]"
                    />
                  </div>

                  <div>
                    <label htmlFor="careers-cv" className="mb-1.5 block text-[0.85rem] font-semibold text-[#414c3c]">
                      CV / Resume link *
                    </label>
                    <input
                      id="careers-cv"
                      type="url"
                      required
                      placeholder="Paste a link to your CV (Google Drive, Dropbox, etc.)"
                      value={career.cvLink}
                      onChange={(e) => setCareer({ ...career, cvLink: e.target.value })}
                      className="w-full rounded-[12px] border-[1.5px] border-[#e2ddd0] px-4 py-3 text-[14px] text-[#1a1818] outline-none focus:border-[#414c3c]"
                    />
                  </div>

                  {careerError ? (
                    <p className="text-[12px] text-[#b91c1c]">{careerError}</p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={careerBusy}
                    className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#414c3c] px-6 py-3.5 text-[14px] font-medium text-white transition hover:bg-[#323b2e] disabled:opacity-50"
                  >
                    <span>{careerBusy ? "Sending…" : "Send My Application"}</span>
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
