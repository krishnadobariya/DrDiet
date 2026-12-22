import React from "react";

export default function ProfileLoading() {
  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-1 pb-28 sm:px-6 sm:pt-2 sm:pb-10">
      <div className="mx-auto max-w-[680px] animate-pulse space-y-4">
        {/* Title */}
        <div className="h-8 w-32 rounded-full bg-[#e2ddd0]" />

        {/* Customer Identity Card */}
        <div className="flex items-center justify-between gap-4 rounded-[16px] border border-[#ebe0c9] bg-white p-4">
          <div className="flex items-center gap-3.5">
            <div className="h-[52px] w-[52px] shrink-0 rounded-full bg-[#f2f5f1]" />
            <div className="space-y-2">
              <div className="h-4 w-36 rounded-full bg-[#e8ece5]" />
              <div className="h-3 w-28 rounded-full bg-[#f0ebe0]" />
            </div>
          </div>
          <div className="h-9 w-9 rounded-[10px] border border-[#ebe0c9] bg-[#f8f4ec]" />
        </div>

        {/* Active Plan Card + Lime Progress Strip */}
        <div className="flex flex-col">
          <div className="relative z-10 space-y-3 rounded-[18px] bg-[#414c3c]/85 px-5 py-5">
            <div className="h-3 w-40 rounded-full bg-[#e2e573]/75" />
            <div className="space-y-1.5">
              <div className="h-6 w-52 rounded-full bg-white/30" />
              <div className="h-3.5 w-44 rounded-full bg-white/20" />
            </div>
            <div className="flex gap-2">
              <div className="h-5 w-24 rounded-full bg-[#e2e573]/75" />
              <div className="h-5 w-28 rounded-full bg-[#e2e573]/75" />
            </div>
            <div className="pt-1">
              <div className="h-8 w-32 rounded-full bg-white/90" />
            </div>
          </div>
          <div className="-mt-3 space-y-2 rounded-b-[18px] bg-[#e2e573]/80 px-5 pt-5 pb-3">
            <div className="flex items-center justify-between">
              <div className="h-3 w-32 rounded-full bg-[#414c3c]/25" />
              <div className="h-3 w-12 rounded-full bg-[#414c3c]/25" />
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/60" />
          </div>
        </div>

        {/* My Goals Card */}
        <div className="space-y-3 rounded-[16px] border border-[#ebe0c9] bg-white p-4">
          <div className="flex items-center justify-between">
            <div className="h-4 w-24 rounded-full bg-[#e8ece5]" />
            <div className="h-3.5 w-8 rounded-full bg-[#e8ece5]" />
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="h-16 rounded-[10px] bg-[#f2f5f1]" />
            ))}
          </div>
          <div className="flex gap-2">
            <div className="h-6 w-24 rounded-[8px] bg-[#f2f5f1]" />
            <div className="h-6 w-20 rounded-[8px] bg-[#f2f5f1]" />
          </div>
        </div>

        {/* 7 Menu Rows Card */}
        <div className="divide-y divide-[#ebe0c9] rounded-[16px] border border-[#ebe0c9] bg-white px-4">
          {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} className="flex items-center justify-between py-4">
              <div className="flex items-center gap-3">
                <div className="h-[18px] w-[18px] rounded-full bg-[#f2f5f1]" />
                <div className="h-4 w-40 rounded-full bg-[#e8ece5]" />
              </div>
              <div className="h-4 w-4 rounded-full bg-[#f0ebe0]" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
