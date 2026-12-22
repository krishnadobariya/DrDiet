import React from "react";

export default function OrdersLoading() {
  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-1 pb-28 sm:px-6 sm:pt-2 sm:pb-10">
      <div className="mx-auto max-w-[680px] animate-pulse space-y-5 sm:space-y-6">
        {/* Mobile Underlined Tabs */}
        <div className="flex items-center justify-center gap-8 border-b border-[#ebe0c9] pb-2.5 sm:hidden">
          <div className="h-4 w-20 rounded-full bg-[#414c3c]/35" />
          <div className="h-4 w-20 rounded-full bg-[#e8ece5]" />
        </div>

        {/* Desktop Pill Switcher */}
        <div className="mx-auto hidden w-full grid-cols-2 gap-2 rounded-full border border-[#ebe0c9] bg-white p-1 sm:grid">
          <div className="h-9 rounded-full bg-[#414c3c]/85" />
          <div className="h-9 rounded-full bg-white" />
        </div>

        {/* Order Tracking Card Skeletons */}
        <div className="space-y-6">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="space-y-4 rounded-[16px] border border-[#ebe0c9] bg-white p-4 shadow-xs"
            >
              <div className="h-[220px] w-full rounded-[10px] bg-[#f2f5f1]" />
              <div className="flex items-center justify-between gap-2">
                <div className="h-7 w-48 rounded-full bg-[#e8ece5]" />
                <div className="h-4 w-12 rounded-full bg-[#e8ece5]" />
              </div>
              <div className="flex gap-2">
                <div className="h-6 w-32 rounded-[6px] bg-[#f2f5f1]" />
                <div className="h-6 w-16 rounded-[6px] bg-[#f2f5f1]" />
              </div>
              <div className="space-y-1.5">
                <div className="h-3 w-28 rounded-full bg-[#f0ebe0]" />
                <div className="h-4 w-44 rounded-full bg-[#e8ece5]" />
              </div>
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  {[0, 1, 2, 3].map((step) => (
                    <div
                      key={step}
                      className={`h-8 w-8 rounded-full ${
                        step === 0 ? "bg-[#414c3c]/80" : "bg-[#f2f5f1]"
                      }`}
                    />
                  ))}
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#f2f5f1]" />
                <div className="h-3.5 w-52 rounded-full bg-[#f0ebe0]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
