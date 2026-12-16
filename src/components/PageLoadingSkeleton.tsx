import React from "react";

export function PageLoadingSkeleton() {
  return (
    <main className="min-h-[calc(100vh-108px)] bg-[#f8f4ec] px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-[1056px] animate-pulse space-y-6">
        {/* Greeting */}
        <div className="h-6 w-40 rounded-full bg-[#e8dfc9]" />

        {/* Hero Banner Skeleton */}
        <div className="h-[180px] w-full rounded-[20px] bg-[#d3c7a7]" />

        {/* Section Title */}
        <div className="h-5 w-36 rounded-full bg-[#e8dfc9]" />

        {/* Card Skeletons */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="space-y-3 rounded-[14px] border border-[#ebe0c9] bg-white p-4"
            >
              <div className="h-[120px] w-full rounded-[10px] bg-[#e5dcc6]" />
              <div className="h-3.5 w-28 rounded-full bg-[#e8dfc9]" />
              <div className="h-3 w-16 rounded-full bg-[#e8dfc9]" />
            </div>
          ))}
        </div>

        {/* Bottom Rows Skeleton */}
        <div className="space-y-3">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="space-y-2 rounded-[14px] border border-[#ebe0c9] bg-white p-4"
            >
              <div className="h-3.5 w-48 rounded-full bg-[#e8dfc9]" />
              <div className="h-3 w-28 rounded-full bg-[#e8dfc9]" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
