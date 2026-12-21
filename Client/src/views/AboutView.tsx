"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";

function useRevealOnScroll() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
    );

    const targets = root.querySelectorAll(".fade-up, .fade-in");
    targets.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  return ref;
}

const CORE_VALUES = [
  {
    icon: "/brand_assets/about/value-icon-1.svg",
    title: "Real Nutrition",
    desc: "Transparent macros, honest ingredients, no shortcuts.",
  },
  {
    icon: "/brand_assets/about/value-icon-2.svg",
    title: "Desi at Heart",
    desc: "Indian flavours you love, made for your body.",
  },
  {
    icon: "/brand_assets/about/value-icon-3.svg",
    title: "Taste First",
    desc: "Healthy food should taste good. Always.",
  },
  {
    icon: "/brand_assets/about/value-icon-4.svg",
    title: "Accessible Health",
    desc: "17 outlets, 6 cities, health on your doorstep.",
  },
];

const TIMELINE = [
  {
    year: "2020",
    event:
      "Our first kitchen opened in Chandigarh. Twelve days later, the country went into lockdown.",
    img: "/brand_assets/about/timeline-2020.png",
  },
  {
    year: "2021",
    event: "30 September: Dr. Diet officially begins in Chandigarh. Live on Swiggy & Zomato.",
    img: "/brand_assets/about/timeline-2021.png",
  },
  {
    year: "2022–23",
    event: "4 outlets across Chandigarh & Mohali.",
    img: "/brand_assets/about/timeline-2019.png",
  },
  {
    year: "2023–24",
    event: "5 outlets. More kitchens, same food.",
    img: "/brand_assets/about/timeline-2022.png",
  },
  {
    year: "2024–25",
    event: "7 outlets. Into Delhi NCR with our partner model.",
    img: "/brand_assets/about/timeline-2024.png",
  },
  {
    year: "2025–26",
    event: "12 outlets. Launched in Bengaluru.",
    img: "/brand_assets/about/timeline-2025.png",
  },
  {
    year: "2026",
    event: "17 outlets. 2,500 meals a day across Delhi NCR, Chandigarh & Bengaluru.",
    img: "/brand_assets/about/timeline-2026.png",
  },
];

const TEAM = [
  {
    name: "Mirnal Sethi",
    role: "FOUNDER",
    img: "/brand_assets/IMG_2241.PNG.webp",
    bio: "Started Dr Diet to solve the problem of unhealthy, inaccessible food for students and working professionals. Built from a small 10x8 room in Chandigarh to 17 outlets across 6 cities in India. Still actively involved in the kitchen every day.",
  },
  {
    name: "Our Kitchen Team",
    role: "THE PEOPLE BEHIND EVERY MEAL",
    img: "/brand_assets/128199f1-f61a-4058-b3fd-c3431ddf93aa.webp",
    bio: '"We don\'t hire chefs. We make them." Every kitchen team member is trained from the ground up in nutrition, clean cooking, and the Dr Diet way. Because when you\'re responsible for someone\'s health, good enough isn\'t good enough.',
  },
  {
    name: "Marketing & Branding Team",
    role: "IN-HOUSE CREATIVES",
    img: "/brand_assets/a643568a-00bc-4e4f-b9cf-220b0ec4ed29.webp",
    bio: "From designing the meal box you unbox to the reel that stops your scroll. Everything is built in-house. Our creative team handles brand identity, content, social media, and campaigns end-to-end. No outsourcing. No compromises. Just a team that genuinely cares about how Dr Diet shows up in the world.",
  },
];

const PRESS = [
  {
    source: "StartupPedia",
    headline:
      "Seeing Students Lack Proper Nutrition, This Lawyer Built a Cloud Kitchen Offering High-Protein Meals for ₹200, Clocking ₹10 Crore Annually",
    date: "March 2026",
    logo: "📰",
    url: "https://startuppedia.in/smbs/seeing-students-lack-proper-nutrition-this-lawyer-built-a-cloud-kitchen-offering-high-protein-meals-for-200-clocking-10-crore-annually-11247428",
  },
];

export function AboutView() {
  const containerRef = useRevealOnScroll();

  return (
    <div ref={containerRef} className="overflow-x-hidden bg-[#f8f4ec] text-[#414c3c]">
      {/* 1. Hero Section */}
      <section className="relative z-[2] bg-[#414c3c] text-center">
        <div className="relative z-[1] mx-auto flex max-w-[1200px] flex-col items-center gap-2.5 px-4 pt-10 pb-10 sm:px-6 sm:pt-14 sm:pb-16">
          <h1 className="font-display m-0 text-[2rem] leading-[1.38] font-normal text-[#f8f4ec] sm:text-[clamp(2.4rem,4.8vw,3.9rem)]">
            From a 10x8 Room to 17 Outlets
          </h1>
          <p className="m-0 max-w-[712px] text-[1rem] leading-[1.45] text-[#ebe0c9] sm:text-[1.125rem] sm:leading-[1.5]">
            What started as a humble 10×8 kitchen has grown into 17 outlets across cities, bringing
            delicious, wholesome food closer to more people every day.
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

      {/* 2. Our Mission */}
      <section
        className="bg-[#ffffffcc] bg-cover bg-center bg-blend-lighten"
        style={{ backgroundImage: "url(/brand_assets/about/mission-bg-texture.png)" }}
      >
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-7 px-4 pt-11 pb-0 sm:px-6 sm:py-16 lg:flex-row lg:gap-[60px] lg:py-20">
          <div className="fade-up flex flex-1 flex-col gap-5 sm:gap-6 lg:max-w-[634px] lg:pl-3">
            <span className="self-start rounded-full border border-[#414c3c] px-3.5 py-1.5 text-[14px] text-[#414c3c]">
              Our Mission
            </span>
            <h2 className="font-display text-[32px] leading-[1.22] font-normal text-[#414c3c] sm:text-[36px] lg:text-[58px] lg:leading-[1.2]">
              To bring genuinely healthy, calorie-conscious Indian food to your doorstep.
            </h2>
            <div className="flex flex-col gap-4 text-[16px] leading-[1.6] text-[#414c3c]">
              <p>
                Because eating right should feel like a choice you&apos;re proud of, not a
                sacrifice. We started Dr Diet because we saw too many students and working
                professionals eating the wrong food: watery dal, maida chapatis, zero protein. Not
                because they lacked willpower, but because they lacked access.
              </p>
              <p>
                Today, we serve 2,000–2,500 people every day across Delhi, Chandigarh, and
                Bengaluru, with meals that are calorie-counted, macro-balanced, and genuinely
                delicious.
              </p>
            </div>
          </div>

          <div className="fade-up stagger-2 relative -mb-[15%] aspect-square w-full max-w-[460px] flex-1 sm:mb-0 lg:h-[560px] lg:max-w-[560px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand_assets/about/mission-composite.png"
              alt="Dr Diet founder Mirnal Sethi"
              loading="lazy"
              className="h-full w-full object-contain"
            />
          </div>
        </div>
      </section>

      {/* 3. Our Core Values */}
      <section className="relative z-[1] bg-[#e2e573] py-12">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center gap-8 px-4 sm:px-6">
          <h2 className="font-display text-center text-[36px] font-normal text-[#414c3c] sm:text-[58px]">
            Our Core Values
          </h2>
          <div className="grid w-full grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {CORE_VALUES.map((val, idx) => (
              <div
                key={val.title}
                className={`fade-up stagger-${idx + 1} flex flex-col items-center gap-[18px] rounded-[16px] bg-white p-6 text-center`}
              >
                <div className="flex h-[45px] w-[45px] shrink-0 items-center justify-center rounded-full bg-[#414c3c]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={val.icon} alt="" className="h-6 w-6" />
                </div>
                <h3 className="text-[20px] font-semibold text-[#414c3c]">{val.title}</h3>
                <p className="text-[14px] leading-[1.5] text-[#5a6554]">{val.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. From One Kitchen to 17 Outlets (Timeline) */}
      <section className="bg-[#414c3c] py-16 sm:py-20">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center px-4 sm:px-6">
          <div className="mb-14 flex flex-col items-center gap-[22px] text-center sm:mb-20">
            <h2 className="font-display text-[40px] leading-[1.2] font-normal text-white sm:text-[67px]">
              From One Kitchen
              <br />
              to 17 Outlets
            </h2>
            <div className="h-[3px] w-16 rounded-[2px] bg-[#e2e573]" />
          </div>

          <div className="relative flex w-full max-w-[1120px] flex-col">
            <div className="absolute top-0 bottom-0 left-[20px] z-[1] w-[2px] -translate-x-1/2 bg-[#f8f4ec]/25 lg:left-1/2" />

            {TIMELINE.map((item, idx) => {
              const isReverse = idx % 2 === 1;
              return (
                <div
                  key={item.year}
                  className={`fade-up stagger-${(idx % 4) + 1} relative z-[2] mb-10 flex w-full flex-col items-start gap-5 pl-[50px] lg:mb-0 lg:items-center lg:gap-0 lg:pl-0 ${
                    isReverse ? "lg:flex-row-reverse" : "lg:flex-row"
                  }`}
                >
                  <div className="w-full lg:w-[480px] lg:flex-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.img}
                      alt={item.year}
                      loading="lazy"
                      className="h-auto w-full object-contain"
                    />
                  </div>

                  <div className="absolute top-[50px] left-[10px] flex h-5 w-5 shrink-0 items-center justify-center lg:static lg:h-auto lg:w-[160px]">
                    <span
                      className={`hidden h-px w-[80px] bg-[#f8f4ec]/25 lg:block lg:absolute lg:top-1/2 ${
                        isReverse ? "lg:left-1/2" : "lg:right-1/2"
                      }`}
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/brand_assets/about/timeline-marker.svg"
                      alt=""
                      className="relative z-[3] h-5 w-5"
                    />
                  </div>

                  <div
                    className={`flex w-full justify-start lg:w-[480px] lg:flex-1 ${
                      isReverse ? "lg:justify-end" : "lg:justify-start"
                    }`}
                  >
                    <div className="w-full max-w-[480px] rounded-[14px] border border-[#f8f4ec]/15 bg-[#f8f4ec]/[0.08] p-7">
                      <span className="mb-3.5 block text-[20px] font-semibold text-[#e2e573]">
                        {item.year}
                      </span>
                      <p className="text-[16px] leading-[1.5] text-[#ebe0c9]">{item.event}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. The People Behind Every Meal */}
      <section className="bg-[#f8f4ec] py-16 sm:py-20">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center gap-11 px-4 sm:px-6">
          <h2 className="font-display text-center text-[36px] font-normal text-[#414c3c] sm:text-[58px]">
            The People Behind Every Meal
          </h2>
          <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-3">
            {TEAM.map((member, idx) => (
              <div
                key={member.name}
                className={`fade-up stagger-${idx + 1} group flex flex-col gap-6 rounded-[16px] bg-white p-6`}
              >
                <div className="h-[300px] w-full overflow-hidden rounded-[8px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={member.img}
                    alt={member.name}
                    loading="lazy"
                    className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-col gap-[18px]">
                  <div className="flex flex-col gap-2">
                    <h3 className="font-display text-[34px] font-normal text-[#414c3c]">
                      {member.name}
                    </h3>
                    <span className="text-[12px] font-semibold tracking-[0.5px] text-[#414c3c]">
                      {member.role}
                    </span>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand_assets/about/team-divider.svg"
                    alt=""
                    className="block h-px w-full"
                  />
                  <p className="text-[14px] leading-[1.6] text-[#5a6554]">{member.bio}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Dr Diet in the Media */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center gap-11 px-4 sm:px-6">
          <h2 className="font-display text-center text-[36px] font-normal text-[#414c3c] sm:text-[58px]">
            Dr Diet in the Media
          </h2>
          <div className="flex w-full justify-center">
            {PRESS.map((item, idx) => (
              <a
                key={item.source}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`fade-up stagger-${idx + 1} flex w-full max-w-[420px] flex-col gap-3 rounded-[20px] border-[1.5px] border-[#e2ddd0] bg-[#f8f4ec] px-7 py-8 no-underline transition hover:-translate-y-1 hover:border-[#414c3c] hover:shadow-md`}
              >
                <div className="text-[16px] font-extrabold tracking-[0.02em] text-[#414c3c]">
                  {item.logo} {item.source}
                </div>
                <h3 className="flex-1 text-[16px] leading-[1.5] font-semibold italic text-[#414c3c]">
                  &ldquo;{item.headline}&rdquo;
                </h3>
                <span className="text-[12.8px] text-[#5a6554]">{item.date}</span>
                <span className="flex items-center gap-1.5 text-[13.6px] font-bold text-[#414c3c]">
                  Read Article <span aria-hidden="true">↗</span>
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Bottom CTA Band */}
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
