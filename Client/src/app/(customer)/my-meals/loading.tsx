import React from "react";
import { MealCardSkeleton } from "@/components/CustomerSkeletons";

export default function MyMealsLoading() {
  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-1 pb-28 sm:px-6 sm:pt-2 sm:pb-10">
      <div className="mx-auto max-w-[1056px] animate-pulse space-y-5">
        {/* Desktop Title */}
        <div className="hidden h-8 w-44 rounded-full bg-[#e2ddd0] sm:block" />

        {/* Date Pill Strip matching MyMealsView */}
        <div className="border-b border-[#ebe0c9] pb-4">
          <div className="-mx-4 flex flex-nowrap items-center gap-2.5 overflow-hidden px-4 pb-1 sm:mx-0 sm:flex-wrap sm:gap-3 sm:px-0 sm:pb-0">
            {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className={`h-[68px] w-[52px] shrink-0 rounded-full ${
                  idx === 0
                    ? "bg-[#414c3c]/85"
                    : "border border-[#ebe0c9] bg-white"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Mobile Title */}
        <div className="h-7 w-40 rounded-full bg-[#e2ddd0] sm:hidden" />

        {/* 6 Meal Cards Grid */}
        <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <MealCardSkeleton key={idx} />
          ))}
        </div>
      </div>
    </main>
  );
}
