import React from "react";
import { MealCardSkeleton } from "@/components/CustomerSkeletons";

export function PageLoadingSkeleton() {
  return (
    <main className="min-h-[calc(100vh-108px)] bg-[#f8f4ec] px-4 pt-1 pb-28 sm:px-6 sm:pt-2 sm:pb-10">
      <div className="mx-auto max-w-[1056px] animate-pulse space-y-6">
        {/* Greeting */}
        <div className="h-8 w-44 rounded-full bg-[#e2ddd0]" />

        {/* Hero Banner + Lime Status Strip matching DashboardView */}
        <section className="flex flex-col">
          <div className="relative z-10 flex min-h-[158px] flex-col justify-between gap-4 rounded-[18px] bg-[#414c3c]/85 px-4 py-4 sm:min-h-[144px] sm:flex-row sm:items-center sm:px-6 sm:py-5">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="h-3.5 w-40 rounded-full bg-[#e2e573]/75" />
                <div className="h-7 w-56 rounded-full bg-white/30" />
              </div>
              <div className="h-8 w-32 rounded-full bg-white/90" />
            </div>
          </div>
          <div className="-mt-4 flex flex-col items-center gap-1.5 rounded-b-[20px] bg-[#e2e573]/80 px-4 pt-6 pb-3">
            <div className="h-4 w-36 rounded-full bg-[#414c3c]/25" />
            <div className="h-3 w-64 rounded-full bg-[#414c3c]/15" />
          </div>
        </section>

        {/* Upcoming Meals Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="h-7 w-44 rounded-full bg-[#e2ddd0]" />
          <div className="h-4 w-20 rounded-full bg-[#e8ece5]" />
        </div>

        {/* Upcoming Meals 3-Column Card Grid */}
        <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <MealCardSkeleton key={idx} />
          ))}
        </div>
      </div>
    </main>
  );
}
