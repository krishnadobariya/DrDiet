"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAdminShell } from "@/components/AdminOutletContext";
import { AdminErrorState } from "@/components/AdminErrorState";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { DashboardDataDto, KpiCardDto } from "@/services/dashboard.service";

function valueToneClass(tone?: KpiCardDto["tone"]): string {
  switch (tone) {
    case "amber":
      return "text-[#b45309]";
    case "red":
      return "text-[#dc2626]";
    case "green":
      return "text-[#15803d]";
    default:
      return "text-[#1a1818]";
  }
}

const KPI_HREF_MAP: Record<string, string> = {
  "Total customers": "/customers",
  "Active subscriptions": "/subscriptions",
  "New subscriptions": "/subscriptions",
  Renewals: "/subscriptions",
  "Expiring subscriptions": "/subscriptions",
  "Pending cancellations": "/cancellations",
  "Failed payments": "/payments",
  "Wallet credits issued": "/payments",
  Revenue: "/payments",
  "Today's orders": "/orders",
  "Upcoming orders": "/orders",
  "Delivered today": "/delivery",
};

interface DashboardViewProps {
  initialData: DashboardDataDto;
}

export function DashboardView({ initialData }: DashboardViewProps) {
  const { selectedOutletId, refreshShellMeta } = useAdminShell();
  const [data, setData] = useState<DashboardDataDto>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isFirstRender = useRef(true);

  const fetchDashboard = useCallback(
    async (outletId: string, showSpinner = false) => {
      if (showSpinner) setLoading(true);
      try {
        const query = outletId && outletId !== "all" ? `?outletId=${encodeURIComponent(outletId)}` : "";
        const res = await fetch(`/api/dashboard${query}`, { cache: "no-store" });
        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error ?? "Failed to fetch dashboard metrics");
        }
        const json = (await res.json()) as DashboardDataDto;
        setData(json);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load dashboard");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Refetch whenever selected outlet changes
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      if (selectedOutletId === "all") return;
    }
    void fetchDashboard(selectedOutletId, true);
  }, [selectedOutletId, fetchDashboard]);

  // Real-time subscription + 15s background polling for live updates
  useEffect(() => {
    const interval = window.setInterval(() => {
      void fetchDashboard(selectedOutletId, false);
    }, 15000);

    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null = null;
    try {
      const supabase = createSupabaseBrowserClient();
      const handleRealtimeChange = () => {
        void fetchDashboard(selectedOutletId, false);
        void refreshShellMeta();
      };

      channel = supabase
        .channel("admin-dashboard-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "meal_orders" }, handleRealtimeChange)
        .on("postgres_changes", { event: "*", schema: "public", table: "subscriptions" }, handleRealtimeChange)
        .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, handleRealtimeChange)
        .on("postgres_changes", { event: "*", schema: "public", table: "cancellation_requests" }, handleRealtimeChange)
        .on("postgres_changes", { event: "*", schema: "public", table: "payment_attempts" }, handleRealtimeChange)
        .subscribe();
    } catch {
      // Fallback to polling if realtime client cannot initialize
    }

    return () => {
      window.clearInterval(interval);
      if (channel) {
        try {
          const supabase = createSupabaseBrowserClient();
          void supabase.removeChannel(channel);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [selectedOutletId, fetchDashboard, refreshShellMeta]);

  if (error && !data) {
    return (
      <AdminErrorState
        title="Unable to load dashboard"
        description={error}
        onRetry={() => void fetchDashboard(selectedOutletId, true)}
      />
    );
  }

  return (
    <div className="w-full space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[13.5px] font-medium text-[#1a1818]">Customers and subscriptions</h2>
        <div className="flex items-center gap-2.5 text-[11px] text-[#7b7b7b]">
          <span>{data.updatedAtLabel}</span>
          <button
            type="button"
            onClick={() => {
              void fetchDashboard(selectedOutletId, true);
              void refreshShellMeta();
            }}
            disabled={loading}
            className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3 py-1 text-[11px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-2.5 text-[12px] text-[#b91c1c]">
          Failed to refresh live data: {error}
        </div>
      ) : null}

      {/* 12 KPI Cards (4x3 grid on desktop, 2x6 on tablet, 1 col on mobile) */}
      <section
        className={`grid grid-cols-1 gap-3 transition-opacity sm:grid-cols-2 lg:grid-cols-4 ${
          loading ? "opacity-70" : "opacity-100"
        }`}
      >
        {data.kpiCards.map((card) => {
          const href = KPI_HREF_MAP[card.label] ?? "/";
          return (
            <Link
              key={card.label}
              href={href}
              className="group block rounded-[14px] border border-[#ebe0c9]/70 bg-white px-4 py-3.5 transition hover:border-[#414c3c]/40 hover:bg-[#fcfaf6] hover:shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11.5px] text-[#7b7b7b] group-hover:text-[#414c3c]">
                  {card.label}
                </p>
                <span
                  aria-hidden="true"
                  className="text-[11px] text-[#9c968b] opacity-0 transition group-hover:opacity-100"
                >
                  →
                </span>
              </div>
              <p
                className={`mt-1 text-[24px] leading-[28px] font-semibold tracking-tight ${valueToneClass(
                  card.tone,
                )}`}
              >
                {card.value}
              </p>
              <p className="mt-1 text-[11px] text-[#7b7b7b]">{card.sub}</p>
            </Link>
          );
        })}
      </section>

      {/* Bottom 2-column section */}
      <section className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-[1.65fr_1fr]">
        {/* Left Column */}
        <div className="space-y-3.5">
          {/* Today's preparation and delivery */}
          <div className="rounded-[16px] border border-[#ebe0c9]/70 bg-white px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14.5px] font-semibold text-[#1a1818]">
                Today&apos;s preparation and delivery
              </h3>
              <Link
                href="/orders"
                className="rounded-full border border-[#414c3c]/40 px-3.5 py-1 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
              >
                Open daily orders
              </Link>
            </div>

            {data.prepRows.length === 0 ? (
              <p className="mt-3 py-4 text-center text-[12.5px] text-[#7b7b7b]">
                No orders scheduled for today.
              </p>
            ) : (
              <div className="mt-2.5 overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[#ebe0c9] text-[11px] font-medium text-[#7b7b7b]">
                      <th className="pb-2 font-medium">Slot</th>
                      <th className="pb-2 font-medium">Orders</th>
                      <th className="pb-2 font-medium">To prepare</th>
                      <th className="pb-2 font-medium">Prepared</th>
                      <th className="pb-2 font-medium">Dispatched</th>
                      <th className="pb-2 font-medium">Delivered</th>
                      <th className="pb-2 font-medium">Failed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebe0c9]/70">
                    {data.prepRows.map((row) => (
                      <tr
                        key={row.slot}
                        className={row.isTotal ? "font-semibold text-[#1a1818]" : "text-[#1a1818]"}
                      >
                        <td className="py-2">{row.slot}</td>
                        <td className="py-2">{row.orders}</td>
                        <td className="py-2">{row.toPrepare}</td>
                        <td className="py-2">{row.prepared}</td>
                        <td className="py-2">{row.dispatched}</td>
                        <td className="py-2">{row.delivered}</td>
                        <td className={`py-2 ${row.failed > 0 ? "text-[#dc2626]" : ""}`}>
                          {row.failed}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Revenue by plan */}
          <div className="rounded-[16px] border border-[#ebe0c9]/70 bg-white px-5 py-4">
            <h3 className="text-[14.5px] font-semibold text-[#1a1818]">
              Revenue by plan · {data.monthRangeLabel}
            </h3>

            {data.revenueByPlan.length === 0 ? (
              <p className="mt-3 py-4 text-center text-[12.5px] text-[#7b7b7b]">
                No paid subscriptions recorded in this period yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {data.revenueByPlan.map((plan) => (
                  <div
                    key={plan.name}
                    className="grid grid-cols-[110px_1fr_84px] items-center gap-3 text-[12.5px]"
                  >
                    <span className="truncate text-[#1a1818]">{plan.name}</span>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#f1ede3]">
                      <div
                        className="h-full rounded-full bg-[#414c3c] transition-all duration-300"
                        style={{ width: `${plan.pct}%` }}
                      />
                    </div>
                    <span className="text-right font-medium text-[#1a1818]">{plan.amount}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Needs attention */}
        <div className="rounded-[16px] border border-[#ebe0c9]/70 bg-white px-5 py-4">
          <h3 className="text-[14.5px] font-semibold text-[#1a1818]">Needs attention</h3>
          <div className="mt-2 divide-y divide-[#ebe0c9]/70">
            {data.attentionItems.map((item) => (
              <div key={item.title} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#1a1818]">{item.title}</p>
                  <p className="mt-0.5 text-[11.5px] text-[#7b7b7b]">{item.sub}</p>
                </div>
                <Link
                  href={item.href}
                  className="shrink-0 rounded-full border border-[#414c3c]/40 px-3.5 py-1 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
                >
                  {item.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
