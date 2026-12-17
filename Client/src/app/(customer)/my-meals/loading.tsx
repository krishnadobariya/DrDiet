import React from "react";

export default function MyMealsLoading() {
  return (
    <main className="min-h-[calc(100vh-108px)] bg-[#f8f4ec] px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-[1056px] animate-pulse space-y-6">
        {/* Title */}
        <div className="h-7 w-44 rounded-full bg-[#e8dfc9]" />

        {/* Date Pills */}
        <div className="flex flex-wrap gap-3 border-b border-[#ebe0c9] pb-4">
          {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className={`h-[56px] w-[42px] rounded-full ${
                idx === 0 ? "bg-[#d3c7a7]" : "bg-[#e8dfc9]"
              }`}
            />
          ))}
        </div>

        {/* 6 Meal Cards Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="space-y-3 rounded-[12px] border border-[#ebe0c9] bg-white p-3"
            >
              <div className="h-[153px] w-full rounded-[8px] bg-[#e5dcc6]" />
              <div className="h-5 w-40 rounded-full bg-[#e8dfc9]" />
              <div className="flex gap-2">
                <div className="h-5 w-20 rounded-[6px] bg-[#e8dfc9]" />
                <div className="h-5 w-20 rounded-[6px] bg-[#e8dfc9]" />
              </div>
              <div className="h-3 w-48 rounded-full bg-[#e8dfc9]" />
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="h-8 rounded-full bg-[#d3c7a7]" />
                <div className="h-8 rounded-full bg-[#e8dfc9]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
