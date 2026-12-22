import React from "react";

export default function RootLoading() {
  return (
    <main className="min-h-screen bg-[#f8f4ec] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[1056px] animate-pulse space-y-6">
        <div className="h-8 w-44 rounded-full bg-[#e2ddd0]" />
        <div className="h-40 w-full rounded-[18px] bg-[#ebe0c9]/70" />
      </div>
    </main>
  );
}
