import React from "react";

export default function ProfileLoading() {
  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-[660px] animate-pulse space-y-5">
        {/* Title */}
        <div className="h-7 w-28 rounded-full bg-[#e8dfc9]" />

        {/* User Card */}
        <div className="flex items-center gap-3 rounded-[16px] border border-[#ebe0c9] bg-white p-4">
          <div className="h-12 w-12 rounded-full bg-[#e5dcc6]" />
          <div className="space-y-2">
            <div className="h-4 w-36 rounded-full bg-[#e8dfc9]" />
            <div className="h-3 w-48 rounded-full bg-[#e8dfc9]" />
          </div>
        </div>

        {/* Active Plan Card */}
        <div className="h-[170px] w-full rounded-[18px] bg-[#d3c7a7]" />

        {/* My Goals Card */}
        <div className="space-y-3 rounded-[16px] border border-[#ebe0c9] bg-white p-4">
          <div className="h-4 w-24 rounded-full bg-[#e8dfc9]" />
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="h-16 rounded-[10px] bg-[#f2f5f1]" />
            ))}
          </div>
        </div>

        {/* Menu Rows Card */}
        <div className="divide-y divide-[#ebe0c9] rounded-[16px] border border-[#ebe0c9] bg-white px-4">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="flex items-center justify-between py-4">
              <div className="h-4 w-40 rounded-full bg-[#e8dfc9]" />
              <div className="h-4 w-4 rounded-full bg-[#e8dfc9]" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
