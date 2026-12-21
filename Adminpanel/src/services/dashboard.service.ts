import "server-only";
import { formatInrFromPaise } from "@/lib/money";
import {
  addDaysToIstDate,
  formatAdminHeaderTimestamp,
  formatShortIstDate,
  getIstDateString,
  getIstMonthRangeLabel,
  getIstMonthStartIso,
} from "@/lib/time";
import { fetchDashboardMetricsRaw, type OutletOption } from "@/models/dashboard.model";

export interface KpiCardDto {
  label: string;
  value: string;
  sub: string;
  tone?: "default" | "amber" | "red" | "green";
}

export interface PrepRowDto {
  slot: string;
  orders: number;
  toPrepare: number;
  prepared: number;
  dispatched: number;
  delivered: number;
  failed: number;
  isTotal?: boolean;
}

export interface RevenueByPlanDto {
  name: string;
  amount: string;
  amountPaise: number;
  pct: number;
}

export interface AttentionItemDto {
  title: string;
  sub: string;
  cta: string;
  href: string;
}

export interface DashboardDataDto {
  updatedAtLabel: string;
  monthRangeLabel: string;
  selectedOutletId: string | null;
  outlets: OutletOption[];
  kpiCards: KpiCardDto[];
  prepRows: PrepRowDto[];
  revenueByPlan: RevenueByPlanDto[];
  attentionItems: AttentionItemDto[];
}

const SLOT_ORDER = ["breakfast", "lunch", "dinner", "snack"] as const;
const SLOT_LABELS: Record<string, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

const TO_PREPARE_STATUSES = new Set(["scheduled", "confirmed", "locked", "in_preparation"]);

export async function getDashboardOverview(outletId: string | null): Promise<DashboardDataDto> {
  const now = new Date();
  const todayIst = getIstDateString(now);
  const tomorrowIst = addDaysToIstDate(todayIst, 1);
  const next7DaysIst = addDaysToIstDate(todayIst, 7);
  const monthStartIso = getIstMonthStartIso(now);
  const last7DaysIso = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const raw = await fetchDashboardMetricsRaw({
    outletId,
    todayIst,
    tomorrowIst,
    next7DaysIst,
    monthStartIso,
    last7DaysIso,
  });

  const monthRangeLabel = getIstMonthRangeLabel(now);
  const todayShort = formatShortIstDate(todayIst);
  const tomorrowShort = formatShortIstDate(tomorrowIst);

  const walletCreditsPaise = raw.walletCreditRows.reduce(
    (sum, r) => sum + (r.amount_paise ?? 0),
    0,
  );
  const revenuePaise = raw.monthPaymentRows.reduce((sum, r) => sum + (r.amount_paise ?? 0), 0);

  // Filter active orders for today's preparation & delivery (excluding cancelled & skipped from active count, or tracking delivered/failed)
  const activeTodayOrders = raw.todayOrderRows.filter(
    (o) => o.status !== "cancelled" && o.status !== "skipped",
  );
  const deliveredTodayCount = activeTodayOrders.filter((o) => o.status === "delivered").length;
  const failedTodayOrders = activeTodayOrders.filter((o) => o.status === "failed_delivery");

  const kpiCards: KpiCardDto[] = [
    {
      label: "Total customers",
      value: String(raw.totalCustomers),
      sub: `${raw.newCustomersThisMonth} new · ${monthRangeLabel}`,
    },
    {
      label: "Active subscriptions",
      value: String(raw.activeSubscriptions),
      sub: "Status Active · as of now",
    },
    {
      label: "New subscriptions",
      value: String(raw.newSubscriptions7d),
      sub: "Paid · last 7 days",
    },
    {
      label: "Renewals",
      value: String(raw.renewals7d),
      sub: "Auto-renew paid · last 7 days",
    },
    {
      label: "Expiring subscriptions",
      value: String(raw.expiringSubscriptions7d),
      sub: "End date in next 7 days",
    },
    {
      label: "Pending cancellations",
      value: String(raw.pendingCancellations),
      sub: "Awaiting admin approval",
      tone: raw.pendingCancellations > 0 ? "amber" : "default",
    },
    {
      label: "Failed payments",
      value: String(raw.failedPayments7d),
      sub: "Gateway failed · last 7 days",
      tone: raw.failedPayments7d > 0 ? "red" : "default",
    },
    {
      label: "Wallet credits issued",
      value: formatInrFromPaise(walletCreditsPaise),
      sub: `Ledger credits · ${monthRangeLabel}`,
    },
    {
      label: "Revenue",
      value: formatInrFromPaise(revenuePaise),
      sub: `Paid incl. GST · ${monthRangeLabel}`,
    },
    {
      label: "Today's orders",
      value: String(activeTodayOrders.length),
      sub: `Service date ${todayShort}`,
    },
    {
      label: "Upcoming orders",
      value: String(raw.upcomingOrdersCount),
      sub: `Service date ${tomorrowShort}`,
    },
    {
      label: "Delivered today",
      value: String(deliveredTodayCount),
      sub: "Delivery confirmed",
      tone: deliveredTodayCount > 0 ? "green" : "default",
    },
  ];

  // Build preparation & delivery breakdown by meal_slot
  const slotMap = new Map<string, PrepRowDto>();
  for (const order of activeTodayOrders) {
    const slotKey = order.meal_slot;
    const existing = slotMap.get(slotKey) ?? {
      slot: SLOT_LABELS[slotKey] ?? slotKey,
      orders: 0,
      toPrepare: 0,
      prepared: 0,
      dispatched: 0,
      delivered: 0,
      failed: 0,
    };

    existing.orders += 1;
    if (TO_PREPARE_STATUSES.has(order.status)) existing.toPrepare += 1;
    else if (order.status === "prepared") existing.prepared += 1;
    else if (order.status === "dispatched") existing.dispatched += 1;
    else if (order.status === "delivered") existing.delivered += 1;
    else if (order.status === "failed_delivery") existing.failed += 1;

    slotMap.set(slotKey, existing);
  }

  const prepRows: PrepRowDto[] = [];
  for (const slotKey of SLOT_ORDER) {
    const row = slotMap.get(slotKey);
    if (row) prepRows.push(row);
  }

  if (prepRows.length > 0) {
    const totalRow = prepRows.reduce<PrepRowDto>(
      (acc, r) => ({
        slot: "Total",
        orders: acc.orders + r.orders,
        toPrepare: acc.toPrepare + r.toPrepare,
        prepared: acc.prepared + r.prepared,
        dispatched: acc.dispatched + r.dispatched,
        delivered: acc.delivered + r.delivered,
        failed: acc.failed + r.failed,
        isTotal: true,
      }),
      {
        slot: "Total",
        orders: 0,
        toPrepare: 0,
        prepared: 0,
        dispatched: 0,
        delivered: 0,
        failed: 0,
        isTotal: true,
      },
    );
    prepRows.push(totalRow);
  }

  // Revenue by plan
  const planTotals = new Map<string, number>();
  for (const payment of raw.monthPaymentRows) {
    const planName = payment.subscriptions?.subscription_plans?.name ?? "Custom Plan";
    planTotals.set(planName, (planTotals.get(planName) ?? 0) + (payment.amount_paise ?? 0));
  }

  const sortedPlans = Array.from(planTotals.entries()).sort((a, b) => b[1] - a[1]);
  const maxPlanPaise = sortedPlans[0]?.[1] ?? 0;

  const revenueByPlan: RevenueByPlanDto[] = sortedPlans.map(([name, amountPaise]) => ({
    name,
    amount: formatInrFromPaise(amountPaise),
    amountPaise,
    pct: maxPlanPaise > 0 ? Math.max(4, Math.round((amountPaise / maxPlanPaise) * 100)) : 0,
  }));

  // Needs attention
  const outletNameMap = new Map(raw.outlets.map((o) => [o.id, o.name]));
  const failedOutletNames = Array.from(
    new Set(failedTodayOrders.map((o) => outletNameMap.get(o.outlet_id)).filter(Boolean)),
  );

  const attentionItems: AttentionItemDto[] = [
    {
      title: "Cancellation requests",
      sub:
        raw.pendingCancellations > 0
          ? `${raw.pendingCancellations} waiting for approval`
          : "No pending requests",
      cta: "Review",
      href: "/cancellations",
    },
    {
      title: "Failed payments",
      sub:
        raw.failedPayments7d > 0
          ? `${raw.failedPayments7d} in the last 7 days`
          : "No failed payments in last 7 days",
      cta: "View",
      href: "/payments",
    },
    {
      title: "Failed delivery",
      sub:
        failedTodayOrders.length > 0
          ? `${failedTodayOrders.length} today${
              failedOutletNames.length > 0 ? ` · ${failedOutletNames.join(", ")}` : ""
            }`
          : "No failed deliveries today",
      cta: "Open",
      href: "/orders",
    },
    {
      title: "Expiring subscriptions",
      sub:
        raw.expiringSubscriptions7d > 0
          ? `${raw.expiringSubscriptions7d} end in the next 7 days`
          : "None expiring in next 7 days",
      cta: "View",
      href: "/subscriptions",
    },
  ];

  return {
    updatedAtLabel: formatAdminHeaderTimestamp(now),
    monthRangeLabel,
    selectedOutletId: outletId,
    outlets: raw.outlets,
    kpiCards,
    prepRows,
    revenueByPlan,
    attentionItems,
  };
}
