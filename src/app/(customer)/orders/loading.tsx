import React from "react";

export default function OrdersLoading() {
  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-[540px] animate-pulse space-y-6">
        {/* Top Regular / Past Orders Toggle */}
        <div className="mx-auto grid w-full max-w-[460px] grid-cols-2 gap-2 rounded-full border border-[#ebe0c9] bg-white p-1">
          <div className="h-9 rounded-full bg-[#d3c7a7]" />
          <div className="h-9 rounded-full bg-[#f8f4ec]" />
        </div>

        {/* Order Tracking Card Skeletons */}
        <div className="mx-auto max-w-[460px] space-y-6">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="space-y-4 rounded-[16px] border border-[#ebe0c9] bg-white p-4"
            >
              <div className="h-[220px] w-full rounded-[10px] bg-[#e5dcc6]" />
              <div className="h-6 w-44 rounded-full bg-[#e8dfc9]" />
              <div className="flex gap-2">
                <div className="h-6 w-28 rounded-[6px] bg-[#e8dfc9]" />
                <div className="h-6 w-16 rounded-[6px] bg-[#e8dfc9]" />
              </div>
              <div className="space-y-1.5">
                <div className="h-3 w-24 rounded-full bg-[#e8dfc9]" />
                <div className="h-4 w-40 rounded-full bg-[#e8dfc9]" />
              </div>
              <div className="flex items-center justify-between pt-1">
                {[0, 1, 2, 3].map((step) => (
                  <div key={step} className="h-8 w-8 rounded-full bg-[#e8dfc9]" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
