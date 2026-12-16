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
    <main className="h-[calc(100vh-108px)] min-h-[540px] w-full overflow-hidden bg-[#f8f4ec] pb-8 sm:pb-10">
      {/* Full-width edge-to-edge Hero matching Figma 1691:209248, zero scroll, bottom cream strip */}
      <section className="relative h-full w-full overflow-hidden bg-[#f8f4ec]">
        <Image
          src="/images/hero-meals.png"
          alt="Fresh high-protein Dr Diet bowls and smoothie"
          fill
          priority
          unoptimized
          sizes="100vw"
          className="-scale-y-100 object-cover object-top"
        />

        <div className="relative z-10 mx-auto flex h-full max-w-[1440px] flex-col items-start px-6 pt-8 sm:px-[84px] sm:pt-[52px]">
          <div className="flex w-full max-w-[780px] flex-col items-start gap-[20px]">
            <p className="text-[11px] font-semibold tracking-[2px] text-[#e2e573] uppercase">
              EAT WHAT&apos;S RIGHT
            </p>
            <h1 className="font-display text-[44px] leading-[1.06] font-normal text-[#f8f4ec] sm:text-[68px] sm:leading-[74px] lg:text-[72px] lg:leading-[78px]">
              Start Your Personalised
              <br />
              Diet Plan
            </h1>
            <p className="max-w-[530px] text-[15px] leading-[24px] font-normal text-[#ebe0c9] sm:text-[18px] sm:leading-[28px] lg:text-[20px] lg:leading-[30px]">
              Healthy, high-protein meals tailored to your goal, delivered fresh every day.
            </p>

            <div className="flex flex-wrap items-center gap-[24px]">
              <button
                type="button"
                onClick={handleStartPlan}
                className="inline-flex h-[48px] cursor-pointer items-center justify-center gap-[12px] rounded-[99px] bg-[#e2e573] px-[24px] text-[14px] font-medium text-[#414c3c] transition hover:brightness-95 sm:h-[50px]"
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

      <MobileLoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        nextPath="/dashboard"
      />
    </main>
  );
}
