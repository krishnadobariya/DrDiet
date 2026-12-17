"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { MobileLoginModal } from "@/components/MobileLoginModal";

export function HomeView({ isLoggedIn = false }: { isLoggedIn?: boolean }) {
  const router = useRouter();
  const [loginOpen, setLoginOpen] = useState(false);

  function handleStartPlan() {
    if (isLoggedIn) {
      router.push("/plans");
      return;
    }
    setLoginOpen(true);
  }

  return (
    <main className="min-h-screen w-full bg-[#f8f4ec]">
      {/* Responsive edge-to-edge Hero matching Figma desktop & mobile app view */}
      <section className="relative h-[530px] w-full overflow-hidden bg-[#f8f4ec] sm:h-[600px] md:h-[calc(100vh-108px)] md:min-h-[580px]">
        <Image
          src="/images/hero-meals.png"
          alt="Fresh high-protein Dr Diet bowls and smoothie"
          fill
          priority
          unoptimized
          sizes="100vw"
          className="-scale-y-100 object-cover object-[76%_top] sm:object-[70%_top] md:object-top"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[62%] bg-gradient-to-b from-[#333d2e]/55 via-[#333d2e]/25 to-transparent md:hidden"
        />

        <div className="relative z-10 mx-auto flex h-full max-w-[1440px] flex-col items-start px-5 pt-7 sm:px-10 sm:pt-10 md:px-[84px] md:pt-[52px]">
          <div className="flex w-full max-w-[780px] flex-col items-start gap-[14px] sm:gap-[18px] md:gap-[20px]">
            <p className="text-[11px] font-semibold tracking-[2px] text-[#e2e573] uppercase">
              EAT WHAT&apos;S RIGHT
            </p>
            <h1 className="font-display text-[40px] leading-[1.08] font-normal text-[#f8f4ec] sm:text-[56px] sm:leading-[1.08] md:text-[68px] md:leading-[74px] lg:text-[72px] lg:leading-[78px]">
              Start Your Personalised
              <br />
              Diet Plan
            </h1>
            <p className="max-w-[330px] text-[15px] leading-[22px] font-normal text-[#ebe0c9] sm:max-w-[530px] sm:text-[18px] sm:leading-[28px] lg:text-[20px] lg:leading-[30px]">
              Healthy, high-protein meals tailored to your goal, delivered fresh every day.
            </p>

            <div className="mt-1 flex flex-wrap items-center gap-[20px] sm:gap-[24px]">
              <button
                type="button"
                onClick={handleStartPlan}
                className="inline-flex h-[46px] cursor-pointer items-center justify-center gap-[12px] rounded-[99px] bg-[#e2e573] px-[22px] text-[14px] font-medium text-[#414c3c] transition hover:brightness-95 sm:h-[50px] sm:px-[24px]"
              >
                <span>Start My Plan</span>
                <Image
                  src="/images/arrow-right.svg"
                  alt=""
                  width={16}
                  height={16}
                  className="h-[16px] w-[16px]"
                />
              </button>
              <Link
                href="/meals"
                className="text-[14px] font-normal text-[#f8f4ec] underline underline-offset-4 hover:text-[#e2e573]"
              >
                How it works
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* What You Get With Every Plan */}
      <section
        id="how-it-works"
        className="mx-auto max-w-[1440px] px-5 py-10 sm:px-10 md:px-[84px] md:py-16"
      >
        <h2 className="font-display text-center text-[32px] leading-[1.15] font-normal text-[#414c3c] sm:text-[40px] md:text-left lg:text-[48px]">
          What You Get With Every Plan
        </h2>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          <article className="rounded-[20px] border border-[#e2ddd0] bg-white p-6">
            <h3 className="font-display text-[26px] leading-[1.2] font-normal text-[#414c3c]">
              High-Protein Meals
            </h3>
            <p className="mt-2.5 text-[14px] leading-[22px] text-[#5a6554]">
              Up to 55g of protein per meal. Built for muscle, fat loss, or daily energy.
            </p>
          </article>

          <article className="rounded-[20px] border border-[#e2ddd0] bg-white p-6">
            <h3 className="font-display text-[26px] leading-[1.2] font-normal text-[#414c3c]">
              Tailored to Your Goal
            </h3>
            <p className="mt-2.5 text-[14px] leading-[22px] text-[#5a6554]">
              Personalised calorie and macro targets based on your body, allergies, and preferences.
            </p>
          </article>

          <article className="rounded-[20px] border border-[#e2ddd0] bg-white p-6 sm:col-span-2 lg:col-span-1">
            <h3 className="font-display text-[26px] leading-[1.2] font-normal text-[#414c3c]">
              Fresh Daily Delivery
            </h3>
            <p className="mt-2.5 text-[14px] leading-[22px] text-[#5a6554]">
              Cooked fresh every morning and delivered right to your doorstep on your schedule.
            </p>
          </article>
        </div>
      </section>

      <MobileLoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        nextPath="/dashboard"
      />
    </main>
  );
}
