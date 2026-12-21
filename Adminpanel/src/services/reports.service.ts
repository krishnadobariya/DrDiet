import "server-only";
import { formatInrFromPaise } from "@/lib/money";
import {
  addDaysToIstDate,
  formatShortIstDate,
  getIstDateString,
  getIstMonthStartIso,
  istDateStartToUtcIso,
} from "@/lib/time";
import { fetchReportsRaw, listFailedDeliveriesRaw } from "@/models/reports.model";

export interface MetricRowDto {
  label: string;
  sub: string;
  value: string;
  isMissing?: boolean;
  href?: string;
}

export interface ReportsDataDto {
  periodLabel: string;
  acquisition: MetricRowDto[];
  subscriptions: MetricRowDto[];
  revenue: MetricRowDto[];
  operations: MetricRowDto[];
  product: MetricRowDto[];
}

export interface FailedDeliveryRowDto {
  id: string;
  date: string;
  orderCode: string;
  customer: string;
  area: string;
  reason: string;
  slot: string;
  outcome: "Open" | "Redelivered" | "Credited";
}

function pct(num: number, den: number): string {
  if (den <= 0) return "0%";
  return `${Math.round((num / den) * 100)}%`;
}

export async function getReportsData(params: {
  period: "month" | "7d" | "custom";
  fromDate: string | null;
  toDate: string | null;
  outletId: string | null;
}): Promise<ReportsDataDto> {
  const now = new Date();
  const todayIst = getIstDateString(now);

  let startDateIst = `${todayIst.slice(0, 7)}-01`;
  let endDateIst = todayIst;
  let startIso = getIstMonthStartIso(now);
  let endIso = now.toISOString();
  let periodLabel = `${formatShortIstDate(startDateIst)} – ${formatShortIstDate(endDateIst)}`;

  if (params.period === "7d") {
    startDateIst = addDaysToIstDate(todayIst, -6);
    startIso = istDateStartToUtcIso(startDateIst);
    periodLabel = `Last 7 days (${formatShortIstDate(startDateIst)} – ${formatShortIstDate(endDateIst)})`;
  } else if (
    params.period === "custom" &&
    params.fromDate &&
    params.toDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(params.fromDate) &&
    /^\d{4}-\d{2}-\d{2}$/.test(params.toDate)
  ) {
    startDateIst = params.fromDate;
    endDateIst = params.toDate;
    startIso = istDateStartToUtcIso(startDateIst);
    endIso = new Date(`${endDateIst}T23:59:59.999+05:30`).toISOString();
    periodLabel = `${formatShortIstDate(startDateIst)} – ${formatShortIstDate(endDateIst)}`;
  }

  const raw = await fetchReportsRaw({
    startIso,
    endIso,
    startDateIst,
    endDateIst,
    todayIst,
    outletId: params.outletId,
  });

  // Acquisition
  const payingCustomerIds = new Set(raw.payments.map((p) => p.customer_id));
  const registrationsCount = raw.newCustomers.length;

  // Subscriptions
  const activeSubs = raw.subscriptions.filter((s) => s.status === "active");
  const pausedSubs = raw.subscriptions.filter((s) => s.status === "paused");
  const cancelledSubs = raw.subscriptions.filter((s) => s.status === "cancelled");
  const newPaidSubs = raw.subscriptions.filter(
    (s) => s.status !== "pending_payment" && s.created_at >= startIso && s.created_at <= endIso,
  );
  const succeededRenewals = raw.renewals.filter((r) => r.status === "succeeded");
  const skipsCount = raw.pauseSkips.filter((p) => p.action_type === "skip").length;

  const collectedPaise = raw.payments.reduce((s, p) => s + p.amount_paise, 0);
  const avgValuePaise =
    raw.payments.length > 0 ? Math.round(collectedPaise / raw.payments.length) : 0;
  const totalMealsPurchased = raw.subscriptions.reduce(
    (s, sub) => s + sub.total_meals_purchased,
    0,
  );
  const avgMealsPerSub =
    raw.subscriptions.length > 0 ? Math.round(totalMealsPurchased / raw.subscriptions.length) : 0;

  // Revenue
  const renewalRevenuePaise = succeededRenewals.reduce((s, r) => s + r.amount_paise, 0);
  const failedAttemptsCount = raw.attempts.filter((a) => a.status === "failed").length;
  const pendingReconcileCount = raw.attempts.filter(
    (a) => a.reconciliation_status === "pending",
  ).length;
  const walletCreditsPaise = raw.walletTx
    .filter((tx) => tx.direction === "credit")
    .reduce((s, tx) => s + tx.amount_paise, 0);
  const walletDebitsPaise = raw.walletTx
    .filter((tx) => tx.direction === "debit")
    .reduce((s, tx) => s + tx.amount_paise, 0);

  // Operations
  const todayOrders = raw.orders.filter(
    (o) => o.service_date === todayIst && o.status !== "cancelled" && o.status !== "skipped",
  );
  const deliveredOrders = raw.orders.filter((o) => o.status === "delivered");
  const failedOrders = raw.orders.filter((o) => o.status === "failed_delivery");
  const completionPct =
    deliveredOrders.length + failedOrders.length > 0
      ? (
          (deliveredOrders.length / (deliveredOrders.length + failedOrders.length)) *
          100
        ).toFixed(1) + "%"
      : "100%";

  // Product
  const completedCheckouts = raw.checkouts.filter((c) => c.status === "completed").length;
  const succeededAttempts = raw.attempts.filter((a) => a.status === "succeeded").length;
  const resolvedTickets = raw.tickets.filter(
    (t) => t.status === "resolved" || t.status === "closed",
  );
  let avgResolutionLabel = "—";
  if (resolvedTickets.length > 0) {
    const avgMs =
      resolvedTickets.reduce(
        (s, t) =>
          s + Math.max(0, new Date(t.updated_at).getTime() - new Date(t.created_at).getTime()),
        0,
      ) / resolvedTickets.length;
    const totalMins = Math.round(avgMs / 60000);
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    avgResolutionLabel = hrs > 0 ? `${hrs} h ${mins} m` : `${mins} m`;
  }

  return {
    periodLabel,
    acquisition: [
      {
        label: "New paying customers",
        sub: "Paid in period",
        value: String(payingCustomerIds.size),
      },
      {
        label: "Registrations completed",
        sub: "Sign-ups in period",
        value: String(registrationsCount),
      },
      {
        label: "Subscription conversion",
        sub: "Paying customers ÷ registrations",
        value: pct(payingCustomerIds.size, registrationsCount),
      },
      {
        label: "Acquisition source",
        sub: "Needs a source field",
        value: "Not tracked",
        isMissing: true,
      },
    ],
    subscriptions: [
      {
        label: "Active subscriptions",
        sub: "Status Active as of now",
        value: String(activeSubs.length),
      },
      {
        label: "New subscriptions",
        sub: "Paid in period",
        value: String(newPaidSubs.length),
      },
      {
        label: "Renewal rate",
        sub: "Succeeded ÷ total renewals",
        value: pct(succeededRenewals.length, raw.renewals.length),
      },
      {
        label: "Pause rate",
        sub: "Paused ÷ active",
        value: pct(pausedSubs.length, activeSubs.length),
      },
      {
        label: "Skip count",
        sub: "Skipped meals in period",
        value: String(skipsCount),
      },
      {
        label: "Cancellation rate",
        sub: "Cancelled ÷ total subscriptions",
        value: pct(cancelledSubs.length, raw.subscriptions.length),
      },
      {
        label: "Average value",
        sub: "Collected ÷ payments",
        value: formatInrFromPaise(avgValuePaise),
      },
      {
        label: "Meals per subscription",
        sub: "Purchased meals ÷ subscriptions",
        value: String(avgMealsPerSub),
      },
    ],
    revenue: [
      {
        label: "Gross subscription sales",
        sub: "Collected + wallet redeemed",
        value: formatInrFromPaise(collectedPaise + walletDebitsPaise),
      },
      {
        label: "Collected payments",
        sub: "Gateway verified, incl. GST",
        value: formatInrFromPaise(collectedPaise),
      },
      {
        label: "Renewal revenue",
        sub: "Collected from renewals",
        value: formatInrFromPaise(renewalRevenuePaise),
      },
      {
        label: "Failed payments",
        sub: "Failed attempts in period",
        value: String(failedAttemptsCount),
      },
      {
        label: "Pending reconciliation",
        sub: "Gateway differs from records",
        value: String(pendingReconcileCount),
      },
      {
        label: "Wallet credit issued",
        sub: "Not counted as revenue",
        value: formatInrFromPaise(walletCreditsPaise),
      },
      {
        label: "Wallet credit redeemed",
        sub: "Used at checkout",
        value: formatInrFromPaise(walletDebitsPaise),
      },
      {
        label: "Reversals",
        sub: "Duplicate or failed processing",
        value: String(raw.reversals.length),
      },
    ],
    operations: [
      {
        label: "Today's orders",
        sub: `Service date ${formatShortIstDate(todayIst)}`,
        value: String(todayOrders.length),
      },
      {
        label: "Meals delivered",
        sub: "Delivery confirmed in period",
        value: String(deliveredOrders.length),
      },
      {
        label: "Failed deliveries",
        sub: "Provider or staff marked",
        value: String(failedOrders.length),
        href: "/reports/failed-deliveries",
      },
      {
        label: "Delivery completion",
        sub: "Delivered ÷ (delivered + failed)",
        value: completionPct,
      },
      {
        label: "On-time delivery",
        sub: "Needs an agreed promise time",
        value: "Not measured",
        isMissing: true,
      },
      {
        label: "Meal wastage",
        sub: "Needs kitchen wastage records",
        value: "Not captured",
        isMissing: true,
      },
    ],
    product: [
      {
        label: "Checkout conversion",
        sub: "Completed ÷ checkout starts",
        value: pct(completedCheckouts, raw.checkouts.length),
      },
      {
        label: "Payment success",
        sub: "Successful ÷ payment attempts",
        value: pct(succeededAttempts, raw.attempts.length),
      },
      {
        label: "Support resolution",
        sub: "Average, created to resolved",
        value: avgResolutionLabel,
      },
    ],
  };
}

export async function getFailedDeliveriesList(
  outletId: string | null,
): Promise<FailedDeliveryRowDto[]> {
  const rows = await listFailedDeliveriesRaw(outletId);
  return rows.map((r) => ({
    id: r.id,
    date: formatShortIstDate(r.service_date),
    orderCode: `O-${r.id.slice(0, 5).toUpperCase()}`,
    customer: r.customers?.full_name ?? "Customer",
    area: r.address_snapshot?.locality ?? r.outlets?.name ?? "—",
    reason: "Delivery attempt failed",
    slot: r.meal_slot.charAt(0).toUpperCase() + r.meal_slot.slice(1),
    outcome: "Open",
  }));
}
