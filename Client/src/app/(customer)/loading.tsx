import React from "react";

export default function CustomerLoading() {
  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-1 pb-28 sm:px-6 sm:pt-2 sm:pb-10">
      <div className="mx-auto max-w-[1056px] animate-pulse space-y-5">
        <div className="h-8 w-44 rounded-full bg-[#e2ddd0]" />
        <div className="h-44 w-full rounded-[16px] border border-[#ebe0c9] bg-white" />
      </div>
    </main>
  );
}
