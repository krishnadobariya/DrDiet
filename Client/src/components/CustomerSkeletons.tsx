import React from "react";

export function MealCardSkeleton({ showDateBadge = true }: { showDateBadge?: boolean }) {
  return (
    <div className="flex flex-col gap-[12px] rounded-[12px] border border-[#ebe0c9] bg-white p-[12px]">
      <div className="relative h-[153px] w-full overflow-hidden rounded-[8px] bg-[#f2f5f1]">
        {showDateBadge ? (
          <div className="absolute top-0 left-0 h-7 w-28 rounded-tl-[8px] rounded-br-[10px] bg-white" />
        ) : null}
      </div>
      <div className="space-y-[6px]">
        <div className="h-6 w-44 rounded-full bg-[#e8ece5]" />
        <div className="flex gap-[6px]">
          <div className="h-6 w-20 rounded-[8px] bg-[#f2f5f1]" />
          <div className="h-6 w-24 rounded-[8px] bg-[#f2f5f1]" />
        </div>
      </div>
      <div className="h-3.5 w-52 rounded-full bg-[#f0ebe0]" />
      <div className="mt-auto grid grid-cols-2 gap-[8px] pt-1">
        <div className="h-9 rounded-full bg-[#414c3c]/20" />
        <div className="h-9 rounded-full border border-[#ebe0c9] bg-white" />
      </div>
    </div>
  );
}

export function WalletSkeleton() {
  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[660px] animate-pulse space-y-5">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 -mx-4 -mt-8 flex items-center justify-between border-b border-[#ebe0c9] bg-white px-4 py-3.5 sm:static sm:mx-0 sm:mt-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-3.5">
          <div className="h-5 w-40 rounded-full bg-[#e2ddd0]" />
        </div>

        {/* Dark Olive Wallet Balance Card */}
        <div className="space-y-2.5 rounded-[16px] bg-[#414c3c]/85 p-5">
          <div className="h-3 w-24 rounded-full bg-[#e2e573]/70" />
          <div className="h-9 w-28 rounded-full bg-white/30" />
          <div className="h-3 w-52 rounded-full bg-white/20" />
        </div>

        {/* Use wallet at renewal toggle */}
        <div className="flex items-center justify-between rounded-[14px] border border-[#ebe0c9] bg-white px-4 py-3.5">
          <div className="space-y-1.5">
            <div className="h-4 w-40 rounded-full bg-[#e8ece5]" />
            <div className="h-3 w-64 rounded-full bg-[#f0ebe0]" />
          </div>
          <div className="h-6 w-11 rounded-full bg-[#414c3c]/25" />
        </div>

        {/* History */}
        <div className="space-y-2.5">
          <div className="h-3.5 w-16 rounded-full bg-[#e2ddd0]" />
          <div className="divide-y divide-[#ebe0c9] rounded-[14px] border border-[#ebe0c9] bg-white">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="flex items-center justify-between px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-[#f2f5f1]" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-36 rounded-full bg-[#e8ece5]" />
                    <div className="h-2.5 w-20 rounded-full bg-[#f0ebe0]" />
                  </div>
                </div>
                <div className="h-3.5 w-14 rounded-full bg-[#e8ece5]" />
              </div>
            ))}
          </div>
        </div>

        {/* Info Banner */}
        <div className="h-14 w-full rounded-[12px] bg-[#f2f5f1]" />
      </div>
    </main>
  );
}

export function NotificationsSkeleton() {
  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-6 pb-28 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-[660px] animate-pulse space-y-6">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 -mx-4 -mt-6 flex items-center justify-between border-b border-[#ebe0c9] bg-white px-4 py-3.5 sm:static sm:mx-0 sm:mt-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-4">
          <div className="h-5 w-36 rounded-full bg-[#e2ddd0]" />
          <div className="h-4 w-24 rounded-full bg-[#e8ece5]" />
        </div>

        {/* Category Filter Pills */}
        <div className="flex gap-2">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-8 w-20 rounded-full ${
                idx === 0
                  ? "bg-[#414c3c]/85"
                  : "border border-[#ebe0c9] bg-white"
              }`}
            />
          ))}
        </div>

        {/* Today & Earlier Groups */}
        {[0, 1].map((groupIdx) => (
          <div key={groupIdx} className="space-y-2.5">
            <div className="h-3.5 w-16 rounded-full bg-[#e2ddd0]" />
            <div className="divide-y divide-[#ebe0c9] overflow-hidden rounded-[14px] border border-[#ebe0c9] bg-white">
              {[0, 1].map((rowIdx) => (
                <div
                  key={rowIdx}
                  className={`flex items-start gap-3 p-4 ${
                    groupIdx === 0 && rowIdx === 0 ? "bg-[#f2f5f1]" : "bg-white"
                  }`}
                >
                  <div className="h-8 w-8 shrink-0 rounded-full bg-[#414c3c]/15" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-44 rounded-full bg-[#e8ece5]" />
                    <div className="h-3 w-full max-w-[320px] rounded-full bg-[#f0ebe0]" />
                    <div className="h-2.5 w-16 rounded-full bg-[#f0ebe0]" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}

export function OrderDetailSkeleton() {
  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[660px] animate-pulse space-y-4">
        {/* Top Bar */}
        <div className="flex items-center justify-between rounded-[12px] bg-white px-4 py-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="h-4 w-4 rounded-full bg-[#e2ddd0]" />
            <div className="space-y-1">
              <div className="h-4 w-24 rounded-full bg-[#e8ece5]" />
              <div className="h-3 w-28 rounded-full bg-[#f0ebe0]" />
            </div>
          </div>
          <div className="h-3.5 w-10 rounded-full bg-[#e8ece5]" />
        </div>

        {/* Dark Green Status Banner */}
        <div className="space-y-2 rounded-[16px] bg-[#414c3c]/85 p-5">
          <div className="h-3 w-24 rounded-full bg-[#e2e573]/70" />
          <div className="h-7 w-44 rounded-full bg-white/30" />
          <div className="h-3.5 w-52 rounded-full bg-white/20" />
        </div>

        {/* Vertical 4-Step Timeline */}
        <div className="space-y-4 rounded-[16px] border border-[#ebe0c9] bg-white p-5">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="flex items-start gap-3">
              <div className="h-6 w-6 shrink-0 rounded-full bg-[#f2f5f1]" />
              <div className="space-y-1.5">
                <div className="h-4 w-36 rounded-full bg-[#e8ece5]" />
                <div className="h-3 w-48 rounded-full bg-[#f0ebe0]" />
              </div>
            </div>
          ))}
        </div>

        {/* Delivery Partner Card */}
        <div className="flex items-center justify-between rounded-[16px] border border-[#ebe0c9] bg-white px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-[#f2f5f1]" />
            <div className="space-y-1.5">
              <div className="h-4 w-48 rounded-full bg-[#e8ece5]" />
              <div className="h-3 w-24 rounded-full bg-[#f0ebe0]" />
            </div>
          </div>
          <div className="h-9 w-9 rounded-full bg-[#414c3c]/20" />
        </div>

        {/* Your Meal Card */}
        <div className="space-y-3 rounded-[16px] border border-[#ebe0c9] bg-white p-4">
          <div className="h-4 w-20 rounded-full bg-[#e8ece5]" />
          <div className="flex items-center gap-3">
            <div className="h-[56px] w-[56px] rounded-[8px] bg-[#f2f5f1]" />
            <div className="space-y-1.5">
              <div className="h-4 w-40 rounded-full bg-[#e8ece5]" />
              <div className="h-3 w-28 rounded-full bg-[#f0ebe0]" />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export function CheckoutSkeleton() {
  return (
    <main className="min-h-[calc(100vh-108px)] bg-[#f8f4ec] px-4 pt-6 pb-48 sm:px-6 sm:pt-10">
      <div className="mx-auto max-w-[660px] animate-pulse space-y-[16px]">
        <div className="h-8 w-32 rounded-full bg-[#e2ddd0]" />

        {/* Plan Summary Card */}
        <div className="flex items-start justify-between rounded-[16px] border border-[#ebe0c9] bg-white p-[16px]">
          <div className="space-y-2">
            <div className="h-4 w-44 rounded-full bg-[#e8ece5]" />
            <div className="h-3.5 w-64 rounded-full bg-[#f0ebe0]" />
          </div>
          <div className="h-4 w-14 rounded-full bg-[#e8ece5]" />
        </div>

        {/* Coupon Card */}
        <div className="flex items-center justify-between gap-3 rounded-[16px] border border-[#ebe0c9] bg-white p-[16px]">
          <div className="h-10 flex-1 rounded-[12px] bg-[#f8f4ec]" />
          <div className="h-10 w-24 rounded-full bg-[#414c3c]/20" />
        </div>

        {/* Wallet Toggle Card */}
        <div className="flex items-center justify-between rounded-[16px] border border-[#ebe0c9] bg-white p-[16px]">
          <div className="space-y-1.5">
            <div className="h-4 w-36 rounded-full bg-[#e8ece5]" />
            <div className="h-3 w-48 rounded-full bg-[#f0ebe0]" />
          </div>
          <div className="h-6 w-11 rounded-full bg-[#414c3c]/25" />
        </div>

        {/* Payment Methods Card */}
        <div className="space-y-3 rounded-[16px] border border-[#ebe0c9] bg-white p-[16px]">
          <div className="h-4 w-36 rounded-full bg-[#e8ece5]" />
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="flex items-center justify-between rounded-[12px] border border-[#ebe0c9] p-3"
            >
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-[8px] bg-[#f2f5f1]" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-32 rounded-full bg-[#e8ece5]" />
                  <div className="h-2.5 w-40 rounded-full bg-[#f0ebe0]" />
                </div>
              </div>
              <div className="h-4 w-4 rounded-full border border-[#ebe0c9]" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

export function ProfileSubpageSkeleton() {
  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-[660px] animate-pulse space-y-5">
        {/* Sticky Back Bar */}
        <div className="sticky top-0 z-30 -mx-4 -mt-8 flex items-center justify-between border-b border-[#ebe0c9] bg-white px-4 py-3.5 sm:static sm:mx-0 sm:mt-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-3.5">
          <div className="h-5 w-40 rounded-full bg-[#e2ddd0]" />
        </div>

        {/* Primary Card */}
        <div className="space-y-3 rounded-[16px] border border-[#ebe0c9] bg-white p-5">
          <div className="h-5 w-44 rounded-full bg-[#e8ece5]" />
          <div className="h-3.5 w-64 rounded-full bg-[#f0ebe0]" />
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="h-16 rounded-[12px] bg-[#f2f5f1]" />
            <div className="h-16 rounded-[12px] bg-[#f2f5f1]" />
          </div>
        </div>

        {/* Secondary List / Form Card */}
        <div className="divide-y divide-[#ebe0c9] rounded-[16px] border border-[#ebe0c9] bg-white px-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="flex items-center justify-between py-4">
              <div className="space-y-1.5">
                <div className="h-4 w-40 rounded-full bg-[#e8ece5]" />
                <div className="h-3 w-56 rounded-full bg-[#f0ebe0]" />
              </div>
              <div className="h-5 w-12 rounded-full bg-[#f2f5f1]" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
