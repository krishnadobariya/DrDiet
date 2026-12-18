"use client";

import React from "react";
import { usePathname } from "next/navigation";

function Bar({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-full bg-[#e8e2d5] ${className}`} />;
}

function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4 ${className}`}
    >
      {children}
    </section>
  );
}

function KpiRow({ count = 4 }: { count?: number }) {
  const colsClass =
    count === 5
      ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
      : "grid-cols-2 lg:grid-cols-4";
  return (
    <div className={`grid gap-3 ${colsClass}`}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4"
        >
          <Bar className="h-2.5 w-24" />
          <Bar className="mt-3 h-5 w-14 rounded-lg" />
        </div>
      ))}
    </div>
  );
}

function FilterRow({ pills = 3, rightAction = true }: { pills?: number; rightAction?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {Array.from({ length: pills }).map((_, idx) => (
          <Bar key={idx} className="h-8 w-24" />
        ))}
      </div>
      {rightAction ? <Bar className="h-8 w-32" /> : null}
    </div>
  );
}

/** Overview (`/`) — 12 KPI cards (3x4) + 2-column bottom cards */
function OverviewSkeleton() {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 12 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5"
          >
            <Bar className="h-2.5 w-24" />
            <Bar className="mt-2.5 h-5 w-16 rounded-lg" />
            <Bar className="mt-2 h-2 w-28" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.55fr)_330px]">
        <div className="space-y-3">
          <Card>
            <Bar className="h-3.5 w-48" />
            <div className="mt-4 space-y-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="grid grid-cols-6 gap-3 py-1">
                  <Bar className="h-2.5 w-16" />
                  <Bar className="h-2.5 w-10" />
                  <Bar className="h-2.5 w-10" />
                  <Bar className="h-2.5 w-10" />
                  <Bar className="h-2.5 w-10" />
                  <Bar className="h-2.5 w-8" />
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <Bar className="h-3.5 w-36" />
            <div className="mt-3 space-y-2.5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <Bar key={idx} className="h-3 w-full" />
              ))}
            </div>
          </Card>
        </div>
        <Card>
          <Bar className="h-3.5 w-28" />
          <div className="mt-4 space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="flex items-center justify-between gap-3 py-1">
                <div className="space-y-1.5">
                  <Bar className="h-2.5 w-28" />
                  <Bar className="h-2 w-20" />
                </div>
                <Bar className="h-7 w-16" />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Table pages (`/orders`, `/subscriptions`, `/coupons`, `/reports/failed-deliveries`) — Admin 32 */
function TableSkeleton({ kpis = 4, rows = 11 }: { kpis?: number; rows?: number }) {
  return (
    <div className="space-y-3">
      {kpis > 0 ? <KpiRow count={kpis} /> : null}
      <Card className="px-6">
        <div className="space-y-3.5">
          {Array.from({ length: rows }).map((_, idx) => (
            <div
              key={idx}
              className="grid grid-cols-[80px_1fr_1.4fr_110px_88px] items-center gap-4 py-1"
            >
              <Bar className="h-2.5 w-16" />
              <Bar className="h-2.5 w-28" />
              <Bar className="h-2.5 w-40" />
              <Bar className="h-2.5 w-20" />
              <Bar className="ml-auto h-6 w-20" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

/** Support (`/support`) — 3-column ticket list + thread + details */
function SupportSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[290px_minmax(0,1fr)_310px]">
      <Card>
        <div className="flex gap-2">
          <Bar className="h-7 w-16" />
          <Bar className="h-7 w-20" />
          <Bar className="h-7 w-16" />
        </div>
        <Bar className="mt-3 h-8 w-full rounded-xl" />
        <div className="mt-3 space-y-2.5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="rounded-xl border border-[#f0e9da] p-3">
              <Bar className="h-3 w-36" />
              <Bar className="mt-2 h-2.5 w-24" />
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <Bar className="h-3.5 w-40" />
        <Bar className="mt-2 h-2.5 w-28" />
        <div className="mt-5 space-y-3">
          <Bar className="h-16 w-3/4 rounded-2xl" />
          <Bar className="ml-auto h-14 w-2/3 rounded-2xl" />
          <Bar className="h-14 w-3/4 rounded-2xl" />
        </div>
        <Bar className="mt-6 h-24 w-full rounded-xl" />
        <Bar className="mt-3 h-9 w-full" />
      </Card>

      <div className="space-y-3">
        <Card>
          <Bar className="h-3.5 w-28" />
          <div className="mt-4 space-y-3">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Bar key={idx} className="h-8 w-full rounded-xl" />
            ))}
            <Bar className="mt-3 h-9 w-full" />
          </div>
        </Card>
        <Card>
          <Bar className="h-3.5 w-20" />
          <div className="mt-3 space-y-2.5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Bar key={idx} className="h-2.5 w-44" />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Delivery & Payments (`/delivery`, `/payments`) — 4 KPIs + 2 stacked left cards + 2 stacked right cards */
function OpsSplitSkeleton() {
  return (
    <div className="space-y-3">
      <KpiRow count={4} />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.45fr)_330px]">
        <div className="space-y-3">
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex gap-2">
                <Bar className="h-7 w-24" />
                <Bar className="h-7 w-24" />
                <Bar className="h-7 w-24" />
              </div>
              <Bar className="h-7 w-36" />
            </div>
            <div className="space-y-3">
              {Array.from({ length: 7 }).map((_, idx) => (
                <div key={idx} className="grid grid-cols-5 items-center gap-3 py-1">
                  <Bar className="h-2.5 w-16" />
                  <Bar className="h-2.5 w-28" />
                  <Bar className="h-2.5 w-24" />
                  <Bar className="h-2.5 w-16" />
                  <Bar className="ml-auto h-6 w-16" />
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <Bar className="h-3.5 w-40" />
            <div className="mt-3 space-y-2.5">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Bar key={idx} className="h-2.5 w-full" />
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-3">
          <Card>
            <Bar className="h-3.5 w-36" />
            <div className="mt-4 space-y-3">
              {Array.from({ length: 4 }).map((_, idx) => (
                <Bar key={idx} className="h-8 w-full rounded-xl" />
              ))}
              <Bar className="h-9 w-full" />
            </div>
          </Card>
          <Card>
            <Bar className="h-3.5 w-28" />
            <div className="mt-3 space-y-2.5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <Bar key={idx} className="h-2.5 w-44" />
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/** Kitchen (`/kitchen`) — 5 KPIs + production/allergy left + 3 right cards */
function KitchenSkeleton() {
  return (
    <div className="space-y-3">
      <FilterRow pills={3} rightAction />
      <KpiRow count={5} />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.45fr)_310px]">
        <div className="space-y-3">
          <Card>
            <Bar className="h-3.5 w-44" />
            <div className="mt-4 space-y-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="grid grid-cols-6 items-center gap-3 py-1">
                  <Bar className="h-2.5 w-28" />
                  <Bar className="h-2.5 w-10" />
                  <Bar className="h-2.5 w-10" />
                  <Bar className="h-2.5 w-10" />
                  <Bar className="h-5 w-14" />
                  <Bar className="ml-auto h-7 w-20" />
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <Bar className="h-3.5 w-48" />
            <div className="mt-3 space-y-2.5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <Bar key={idx} className="h-7 w-full rounded-xl" />
              ))}
            </div>
          </Card>
        </div>
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Card key={idx}>
              <Bar className="h-3.5 w-32" />
              <div className="mt-3 space-y-2.5">
                <Bar className="h-2.5 w-44" />
                <Bar className="h-2.5 w-36" />
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Cancellations & Customers (`/cancellations`, `/customers`) — 2-column master-detail */
function MasterDetailSkeleton() {
  return (
    <div className="space-y-3">
      <FilterRow pills={4} rightAction />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.35fr)_340px]">
        <Card>
          <div className="space-y-3.5">
            {Array.from({ length: 7 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-4 border-t border-[#f3ede0] pt-3 first:border-t-0 first:pt-0"
              >
                <div className="space-y-2">
                  <Bar className="h-3 w-40" />
                  <Bar className="h-2.5 w-56" />
                </div>
                <Bar className="h-6 w-20" />
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <Bar className="h-3.5 w-36" />
          <Bar className="mt-2 h-2.5 w-28" />
          <div className="mt-4 space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Bar key={idx} className="h-8 w-full rounded-xl" />
            ))}
            <Bar className="mt-3 h-9 w-full" />
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Catalogue (`/meals`) — filter bar + 2-column meal cards + right detail panel */
function CatalogueSkeleton() {
  return (
    <div className="space-y-3">
      <FilterRow pills={4} rightAction />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.4fr)_320px]">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx}>
              <div className="flex items-center justify-between">
                <Bar className="h-3.5 w-32" />
                <Bar className="h-5 w-16" />
              </div>
              <Bar className="mt-3 h-2.5 w-40" />
              <Bar className="mt-2 h-2.5 w-28" />
            </Card>
          ))}
        </div>
        <Card>
          <Bar className="h-3.5 w-36" />
          <div className="mt-4 space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Bar key={idx} className="h-8 w-full rounded-xl" />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Settings (`/settings`) — wide left (roles + audit) + right (business rules + templates) */
function SettingsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.5fr)_330px]">
      <div className="space-y-3">
        <Card>
          <Bar className="h-3.5 w-40" />
          <div className="mt-4 space-y-3">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="grid grid-cols-6 gap-3 py-1">
                <Bar className="h-2.5 w-28" />
                <Bar className="h-2.5 w-10" />
                <Bar className="h-2.5 w-10" />
                <Bar className="h-2.5 w-10" />
                <Bar className="h-2.5 w-10" />
                <Bar className="h-2.5 w-10" />
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <Bar className="h-3.5 w-28" />
          <div className="mt-3 space-y-2.5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Bar key={idx} className="h-2.5 w-full" />
            ))}
          </div>
        </Card>
      </div>
      <div className="space-y-3">
        <Card>
          <Bar className="h-3.5 w-32" />
          <div className="mt-3 space-y-2.5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Bar key={idx} className="h-8 w-full rounded-xl" />
            ))}
          </div>
        </Card>
        <Card>
          <Bar className="h-3.5 w-36" />
          <div className="mt-3 space-y-2.5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Bar key={idx} className="h-7 w-full rounded-xl" />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Reports (`/reports`) — 4 KPIs + 2x2 report cards */
function ReportsSkeleton() {
  return (
    <div className="space-y-3">
      <FilterRow pills={3} rightAction />
      <KpiRow count={4} />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Card key={idx}>
            <Bar className="h-3.5 w-40" />
            <div className="mt-4 space-y-3">
              {Array.from({ length: 4 }).map((__, rIdx) => (
                <Bar key={rIdx} className="h-3 w-full" />
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function AdminPageSkeleton() {
  const pathname = usePathname();

  const content = (() => {
    if (pathname === "/") return <OverviewSkeleton />;
    if (pathname.startsWith("/support/reviews")) return <MasterDetailSkeleton />;
    if (pathname.startsWith("/support")) return <SupportSkeleton />;
    if (pathname.startsWith("/delivery") || pathname.startsWith("/payments")) {
      return <OpsSplitSkeleton />;
    }
    if (pathname.startsWith("/kitchen")) return <KitchenSkeleton />;
    if (pathname.startsWith("/cancellations") || pathname.startsWith("/customers")) {
      return <MasterDetailSkeleton />;
    }
    if (pathname === "/meals") return <CatalogueSkeleton />;
    if (
      pathname.startsWith("/meals/") ||
      pathname.startsWith("/menus") ||
      pathname.startsWith("/pricing") ||
      pathname.startsWith("/settings/outlets")
    ) {
      return <MasterDetailSkeleton />;
    }
    if (pathname.startsWith("/settings")) return <SettingsSkeleton />;
    if (pathname === "/reports") return <ReportsSkeleton />;
    if (pathname.startsWith("/reports/failed-deliveries")) return <TableSkeleton kpis={0} rows={9} />;
    return <TableSkeleton kpis={4} rows={11} />;
  })();

  return (
    <div aria-busy="true" aria-label="Loading page content">
      {content}
    </div>
  );
}
