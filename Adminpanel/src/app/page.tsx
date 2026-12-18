import React from "react";
import Link from "next/link";

interface KpiCard {
  label: string;
  value: string;
  sub: string;
  tone?: "default" | "amber" | "red" | "green";
}

const KPI_CARDS: KpiCard[] = [
  { label: "Total customers", value: "212", sub: "18 new · 1–27 Jan" },
  { label: "Active subscriptions", value: "128", sub: "Status Active · as of now" },
  { label: "New subscriptions", value: "14", sub: "Paid · last 7 days" },
  { label: "Renewals", value: "9", sub: "Auto-renew paid · last 7 days" },
  { label: "Expiring subscriptions", value: "11", sub: "End date in next 7 days" },
  {
    label: "Pending cancellations",
    value: "4",
    sub: "Awaiting admin approval",
    tone: "amber",
  },
  {
    label: "Failed payments",
    value: "3",
    sub: "Gateway failed · last 7 days",
    tone: "red",
  },
  { label: "Wallet credits issued", value: "₹6,850", sub: "Ledger credits · 1–27 Jan" },
  { label: "Revenue", value: "₹5,86,400", sub: "Paid incl. GST · 1–27 Jan" },
  { label: "Today's orders", value: "142", sub: "Service date 27 Jan" },
  { label: "Upcoming orders", value: "139", sub: "Service date 28 Jan" },
  {
    label: "Delivered today",
    value: "50",
    sub: "Delivery confirmed",
    tone: "green",
  },
];

const PREP_ROWS = [
  { slot: "Breakfast", orders: 58, toPrepare: 0, prepared: 0, dispatched: 7, delivered: 50, failed: 1 },
  { slot: "Lunch", orders: 84, toPrepare: 38, prepared: 22, dispatched: 24, delivered: 0, failed: 0 },
  { slot: "Total", orders: 142, toPrepare: 38, prepared: 22, dispatched: 31, delivered: 50, failed: 1, isTotal: true },
];

const REVENUE_BY_PLAN = [
  { name: "Monthly", amount: "₹2,68,300", pct: 82 },
  { name: "Weekly", amount: "₹1,61,700", pct: 50 },
  { name: "Quarterly", amount: "₹1,44,000", pct: 44 },
  { name: "3 Day Trial", amount: "₹12,400", pct: 5 },
];

const ATTENTION_ITEMS = [
  {
    title: "Cancellation requests",
    sub: "4 waiting for approval",
    cta: "Review",
    href: "/cancellations",
  },
  {
    title: "Failed payments",
    sub: "3 in the last 7 days",
    cta: "View",
    href: "/payments",
  },
  {
    title: "Failed delivery",
    sub: "1 today · Koramangala",
    cta: "Open",
    href: "/orders",
  },
  {
    title: "Expiring subscriptions",
    sub: "11 end in the next 7 days",
    cta: "View",
    href: "/subscriptions",
  },
];

function valueToneClass(tone?: KpiCard["tone"]): string {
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

export default function AdminOverviewPage() {
  return (
    <div className="w-full space-y-3.5">
      <h2 className="text-[13.5px] font-medium text-[#1a1818]">Customers and subscriptions</h2>

      {/* 12 KPI Cards (4x3 grid on desktop, 2x6 on tablet, 1 col on mobile) */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {KPI_CARDS.map((card) => (
          <article
            key={card.label}
            className="rounded-[14px] border border-[#ebe0c9]/70 bg-white px-4 py-3.5"
          >
            <p className="text-[11.5px] text-[#7b7b7b]">{card.label}</p>
            <p
              className={`mt-1 text-[24px] leading-[28px] font-semibold tracking-tight ${valueToneClass(
                card.tone
              )}`}
            >
              {card.value}
            </p>
            <p className="mt-1 text-[11px] text-[#7b7b7b]">{card.sub}</p>
          </article>
        ))}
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
                  {PREP_ROWS.map((row) => (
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
          </div>

          {/* Revenue by plan */}
          <div className="rounded-[16px] border border-[#ebe0c9]/70 bg-white px-5 py-4">
            <h3 className="text-[14.5px] font-semibold text-[#1a1818]">
              Revenue by plan · 1–27 Jan
            </h3>

            <div className="mt-3 space-y-2.5">
              {REVENUE_BY_PLAN.map((plan) => (
                <div
                  key={plan.name}
                  className="grid grid-cols-[84px_1fr_72px] items-center gap-3 text-[12.5px]"
                >
                  <span className="text-[#1a1818]">{plan.name}</span>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#f1ede3]">
                    <div
                      className="h-full rounded-full bg-[#414c3c]"
                      style={{ width: `${plan.pct}%` }}
                    />
                  </div>
                  <span className="text-right font-medium text-[#1a1818]">{plan.amount}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Needs attention */}
        <div className="rounded-[16px] border border-[#ebe0c9]/70 bg-white px-5 py-4">
          <h3 className="text-[14.5px] font-semibold text-[#1a1818]">Needs attention</h3>

          <div className="mt-2 divide-y divide-[#ebe0c9]/70">
            {ATTENTION_ITEMS.map((item) => (
              <div
                key={item.title}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-1.5 last:pb-1"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#1a1818]">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#7b7b7b]">{item.sub}</p>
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
