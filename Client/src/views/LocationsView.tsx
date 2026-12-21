"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";

const GALLERY_IMAGES = [
  "/brand_assets/Cafe Interior 1.png",
  "/brand_assets/Cafe Interior 2.png",
  "/brand_assets/Cafe Exterior 1.png",
];

const CITIES = [
  {
    city: "Delhi",
    branches: [
      {
        name: "Malviya Nagar",
        address: "D-89, near Karnataka Bank, DDA Flats, Malviya Nagar, New Delhi 110017",
      },
      {
        name: "Lajpat Nagar",
        address: "D-166, Block D, Lajpat Nagar I, New Delhi 110024",
      },
      {
        name: "Rajouri Garden",
        address: "Rajouri Garden, West Delhi",
      },
      {
        name: "Karol Bagh",
        address: "Karol Bagh, New Delhi",
      },
    ],
  },
  {
    city: "Bengaluru",
    branches: [
      {
        name: "Hebbal",
        address:
          "Shop no 23, Sharadha Complex, Kempapura Main Rd, opp. Muthoot Finance, Hebbal, Bengaluru 560023",
      },
      {
        name: "Whitefield",
        address: "Whitefield, Bengaluru, Karnataka",
      },
    ],
  },
  {
    city: "Gurgaon",
    branches: [
      {
        name: "Sector 28, DLF City IV",
        address: "F3CP+286, Sector 28, DLF City IV, Gurugram, Haryana 122009",
      },
      {
        name: "Sapphire Mall, Sohna Road",
        address: "Sapphire Mall, Sohna Road, Gurugram, Haryana",
      },
      {
        name: "Palam Vihar – Global Foyer Mall",
        address:
          "Commercial Shop No. FF-63, First Floor, Global Foyer Mall, Block H, Pocket H, Sector 1, Palam Vihar, Gurugram, Haryana 122017",
      },
    ],
  },
  {
    city: "Noida",
    branches: [
      {
        name: "Sector 73",
        address: "Royal Avenue St, Sector 73, Noida, Uttar Pradesh 201316",
      },
      {
        name: "Sector 4 – Kitchen Plus",
        address:
          "Kitchen Plus, Block B, Sector 4, Noida, Uttar Pradesh 201301 (near Film City, Noida)",
      },
      {
        name: "Greater Noida – Golden I",
        address:
          "Shop C-11, Ground Floor, Golden I, Tech Zone IV, Sector 4, Greater Noida, Uttar Pradesh 201318",
      },
    ],
  },
  {
    city: "Chandigarh",
    branches: [
      {
        name: "Chandigarh – Sector 32",
        address: "Sco no. 285/2, Sector 32D, Chandigarh 160030",
      },
      {
        name: "Panchkula",
        address: "Panchkula, Haryana",
      },
    ],
  },
  {
    city: "Punjab",
    branches: [
      {
        name: "Mohali – Sector 70",
        address: "Dr Diet, Plot 201, Modern Market, Sector 70, Mohali, 160070",
      },
      {
        name: "Kharar",
        address: "Kharar, SAS Nagar, Punjab",
      },
      {
        name: "Zirakpur – VIP Road",
        address: "SCO 14, Upper Ground Floor, VIP Central, VIP Road, Zirakpur, Punjab 140603",
      },
    ],
  },
];

export function LocationsView() {
  const [selectedCity, setSelectedCity] = useState(CITIES[0]?.city ?? "Delhi");
  const sectionRef = useRef<HTMLElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const pillsRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; scrollLeft: number } | null>(null);
  const draggedRef = useRef(false);

  const branches = CITIES.find((c) => c.city === selectedCity)?.branches ?? [];

  useEffect(() => {
    const root = sectionRef.current;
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

  useLayoutEffect(() => {
    if (gridRef.current) {
      gridRef.current.querySelectorAll(".fade-up").forEach((el) => {
        el.classList.add("visible");
      });
    }
  }, [selectedCity]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch") return;
    const el = pillsRef.current;
    if (!el) return;
    dragRef.current = { startX: e.clientX, scrollLeft: el.scrollLeft };
    draggedRef.current = false;
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const el = pillsRef.current;
    if (!drag || !el) return;
    const dx = e.clientX - drag.startX;
    if (Math.abs(dx) > 4) draggedRef.current = true;
    el.scrollLeft = drag.scrollLeft - dx;
  }

  function handlePointerEnd() {
    dragRef.current = null;
  }

  function handleClickCapture(e: React.MouseEvent<HTMLDivElement>) {
    if (draggedRef.current) {
      e.stopPropagation();
      e.preventDefault();
      draggedRef.current = false;
    }
  }

  return (
    <div className="overflow-x-hidden bg-[#f8f4ec] text-[#414c3c]">
      {/* 1. Hero Section */}
      <section className="relative z-[2] bg-[#414c3c] text-center">
        <div className="relative z-[1] mx-auto flex max-w-[1200px] flex-col items-center gap-2.5 px-4 pt-10 pb-10 sm:px-6 sm:pt-14 sm:pb-16">
          <h1 className="font-display m-0 text-[2rem] leading-[1.38] font-normal text-[#f8f4ec] sm:text-[clamp(2.4rem,4.8vw,3.9rem)]">
            Dr Diet Across India
          </h1>
          <p className="m-0 max-w-[712px] text-[1rem] leading-[1.45] text-[#ebe0c9] sm:text-[1.125rem] sm:leading-[1.5]">
            17 outlets across 6 cities. Fresh, healthy meals delivered daily.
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

      {/* 2. Continuous Gallery Marquee */}
      <section className="relative z-[1] overflow-hidden bg-[#f8f4ec]">
        <div className="animate-locations-gallery">
          {[...GALLERY_IMAGES, ...GALLERY_IMAGES].map((src, idx) => (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              key={`${src}-${idx}`}
              src={src}
              alt="Dr Diet outlet"
              loading="lazy"
              className="h-[220px] w-[280px] shrink-0 object-cover md:h-[340px] md:w-[460px]"
            />
          ))}
        </div>
      </section>

      {/* 3. City Pills + Branches Grid */}
      <section ref={sectionRef} className="py-14 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div
            ref={pillsRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerLeave={handlePointerEnd}
            onClickCapture={handleClickCapture}
            className="mb-10 flex w-full cursor-grab touch-pan-x flex-nowrap justify-start gap-3 overflow-x-auto pb-1 select-none active:cursor-grabbing sm:flex-wrap sm:justify-center sm:overflow-visible sm:pb-0 [&::-webkit-scrollbar]:hidden"
          >
            {CITIES.map((c) => {
              const active = selectedCity === c.city;
              return (
                <button
                  key={c.city}
                  type="button"
                  onClick={() => setSelectedCity(c.city)}
                  className={`shrink-0 cursor-pointer rounded-full border-[1.5px] px-6 py-2.5 text-[0.9rem] font-semibold whitespace-nowrap transition ${
                    active
                      ? "border-[#414c3c] bg-[#414c3c] text-white"
                      : "border-[#e2ddd0] bg-white text-[#414c3c] hover:border-[#414c3c]"
                  }`}
                >
                  {c.city}
                </button>
              );
            })}
          </div>

          <div
            ref={gridRef}
            className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {branches.map((branch, idx) => (
              <div
                key={branch.name}
                className={`fade-up stagger-${(idx % 3) + 1} rounded-[20px] border-[1.5px] border-[#e2ddd0] bg-white p-7 transition hover:border-[#414c3c]`}
              >
                <div className="mb-3.5 flex items-center justify-between gap-4">
                  <h2 className="font-display m-0 text-[1.8rem] leading-[1.2] font-normal text-[#414c3c]">
                    {branch.name}
                  </h2>
                  <a
                    href={`https://maps.google.com?q=Dr+Diet+${encodeURIComponent(branch.name)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-[#414c3c] px-4 py-1.5 text-[0.78rem] font-semibold whitespace-nowrap text-[#414c3c] transition hover:bg-[#414c3c] hover:text-white"
                  >
                    <span>Directions</span>
                    <svg
                      className="h-3 w-3"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M14 2 7 9M14 2l-4.5 12-2.5-5-5-2.5L14 2Z" />
                    </svg>
                  </a>
                </div>
                <p className="m-0 text-[0.88rem] leading-[1.6] text-[#5a6554]">
                  {branch.address}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Bottom CTA Band */}
      <section className="bg-[#e2e573] py-12 sm:py-16">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-6 px-4 text-center sm:px-6 md:flex-row md:text-left">
          <div className="space-y-1.5">
            <h2 className="font-display text-[32px] font-normal text-[#414c3c] sm:text-[44px]">
              Ready to Eat What&apos;s Right?
            </h2>
            <p className="text-[15px] text-[#414c3c]/85">
              Join 10,000+ people who chose clean eating over compromise
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/plans"
              className="inline-flex items-center gap-2 rounded-full bg-[#414c3c] px-6 py-3 text-[14px] font-medium text-white transition hover:bg-[#323b2e]"
            >
              <span>Start Your Plan</span>
              <span aria-hidden="true">→</span>
            </Link>
            <a
              href="https://wa.me/917015732242?text=I%20want%20to%20start%20a%20Dr%20Diet%20meal%20plan"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-[#414c3c] bg-transparent px-6 py-3 text-[14px] font-medium text-[#414c3c] transition hover:bg-[#414c3c]/10"
            >
              <span>Talk to Us</span>
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
