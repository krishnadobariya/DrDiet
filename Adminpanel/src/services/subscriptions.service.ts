import "server-only";
import { formatInrFromPaise } from "@/lib/money";
import { addDaysToIstDate, formatShortIstDate, getIstDateString } from "@/lib/time";
import {
  adjustSubscriptionDatesInDb,
  createCancellationForSubscriptionInDb,
  listSubscriptionsRaw,
  pauseSubscriptionInDb,
  resumeSubscriptionInDb,
} from "@/models/subscriptions.model";

export type SubscriptionUiStatus =
  | "Cancel requested"
  | "Active"
  | "Paused"
  | "Expired"
  | "Cancelled"
  | "Payment failed";

export interface SubscriptionRecordDto {
  id: string;
  displayCode: string;
  customerName: string;
  phone: string;
  plan: string;
  goal: string;
  outletName: string;
  mealsUsed: number;
  mealsTotal: number;
  startDate: string;
  endDate: string;
  endsLabel: string;
  status: SubscriptionUiStatus;
  autoRenew: boolean;
  paidPaise: number;
  ratePerMealPaise: number;
  dateRange: string;
  deliveryArea: string;
  nextRenewalPaise?: number;
  paymentLabel: string;
  paymentStatus: string;
  pauseHistory: string;
  auditTrail: string[];
  dateBucket: "active" | "ending_soon" | "past";
}

function formatIstDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function mapStatus(
  dbStatus: string,
  hasPendingCancellation: boolean,
): SubscriptionUiStatus {
  if (hasPendingCancellation) return "Cancel requested";
  switch (dbStatus) {
    case "active":
      return "Active";
    case "paused":
      return "Paused";
    case "expired":
      return "Expired";
    case "cancelled":
      return "Cancelled";
    case "pending_payment":
      return "Payment failed";
    default:
      return "Active";
  }
}

export async function getSubscriptionsList(
  outletId: string | null,
): Promise<SubscriptionRecordDto[]> {
  const raw = await listSubscriptionsRaw(outletId);
  const todayIst = getIstDateString();
  const next7DaysIst = addDaysToIstDate(todayIst, 7);

  return raw.rows.map((row) => {
    const subCancellations = raw.cancellations.filter((c) => c.subscription_id === row.id);
    const hasPendingCancel = subCancellations.some((c) => c.status === "pending_admin_approval");
    const uiStatus = mapStatus(row.status, hasPendingCancel);

    const snapshot = Array.isArray(row.subscription_pricing_snapshots)
      ? row.subscription_pricing_snapshots[0]
      : row.subscription_pricing_snapshots;

    const payment = raw.payments.find((p) => p.subscription_id === row.id);
    const renewal = raw.renewals.find((r) => r.subscription_id === row.id);
    const pauseSkips = raw.pauseSkips.filter((p) => p.subscription_id === row.id);
    const logs = raw.auditLogs.filter((l) => l.entity_id === row.id);

    const paidPaise = payment?.amount_paise ?? snapshot?.final_paid_paise ?? 0;
    const ratePerMealPaise =
      snapshot?.rate_per_meal_paise ??
      (row.total_meals_purchased > 0
        ? Math.round(paidPaise / row.total_meals_purchased)
        : 0);

    const mealsUsed = Math.max(0, row.total_meals_purchased - row.meals_remaining);

    const pauseCount = pauseSkips.filter((p) => p.action_type === "pause").length;
    const skipCount = pauseSkips.filter((p) => p.action_type === "skip").length;
    const pauseParts: string[] = [];
    if (pauseCount > 0) pauseParts.push(`${pauseCount} pause${pauseCount > 1 ? "s" : ""}`);
    if (skipCount > 0) pauseParts.push(`${skipCount} skip${skipCount > 1 ? "s" : ""}`);

    const auditTrail: string[] = [];
    for (const c of subCancellations) {
      auditTrail.push(
        `${formatIstDateTime(c.created_at)} · ${
          c.status === "pending_admin_approval"
            ? "Cancellation requested"
            : `Cancellation ${c.status}`
        }`,
      );
    }
    for (const l of logs) {
      auditTrail.push(
        `${formatIstDateTime(l.created_at)} · ${l.action.replace("subscription.", "")}${
          l.reason ? `: ${l.reason}` : ""
        }`,
      );
    }
    auditTrail.push(`${formatIstDateTime(row.created_at)} · Subscription created`);

    let dateBucket: "active" | "ending_soon" | "past" = "active";
    if (row.status === "expired" || row.status === "cancelled" || row.end_date < todayIst) {
      dateBucket = "past";
    } else if (row.end_date <= next7DaysIst) {
      dateBucket = "ending_soon";
    }

    const deliveryArea = row.addresses
      ? `${row.addresses.locality} ${row.addresses.pin_code}`
      : (row.outlets?.name ?? "—");

    return {
      id: row.id,
      displayCode: `SUB-${row.id.slice(0, 6).toUpperCase()}`,
      customerName: row.customers?.full_name ?? "Customer",
      phone: row.customers?.phone ?? row.customers?.email ?? "No contact",
      plan: row.subscription_plans?.name ?? "Custom Plan",
      goal: row.nutrition_goals?.name ?? "General Wellness",
      outletName: row.outlets?.name ?? "—",
      mealsUsed,
      mealsTotal: row.total_meals_purchased,
      startDate: row.start_date,
      endDate: row.end_date,
      endsLabel: row.status === "pending_payment" ? "—" : formatShortIstDate(row.end_date),
      status: uiStatus,
      autoRenew: row.auto_renew,
      paidPaise,
      ratePerMealPaise,
      dateRange: `${formatShortIstDate(row.start_date)} – ${formatShortIstDate(row.end_date)}`,
      deliveryArea,
      nextRenewalPaise: renewal?.amount_paise ?? (paidPaise > 0 ? paidPaise : undefined),
      paymentLabel: payment
        ? `${formatShortIstDate(payment.paid_at.slice(0, 10))} payment`
        : "Payment",
      paymentStatus: payment ? "Paid" : row.status === "pending_payment" ? "Pending / Failed" : "Paid",
      pauseHistory: pauseParts.length > 0 ? pauseParts.join(", ") : "No pauses or skips",
      auditTrail,
      dateBucket,
    };
  });
}

export async function executeSubscriptionAdminAction(params: {
  subscriptionId: string;
  action: "pause" | "resume" | "adjust" | "cancel";
  adminId: string | null;
  reason: string;
  startDate?: string;
  endDate?: string;
}) {
  const reason = params.reason.trim();
  if (!reason) {
    throw new Error("A reason is required for this action.");
  }

  switch (params.action) {
    case "pause":
      return pauseSubscriptionInDb({
        subscriptionId: params.subscriptionId,
        adminId: params.adminId,
        reason,
      });
    case "resume":
      return resumeSubscriptionInDb({
        subscriptionId: params.subscriptionId,
        adminId: params.adminId,
        reason,
      });
    case "adjust":
      if (!params.startDate || !params.endDate) {
        throw new Error("Both start date and end date are required.");
      }
      return adjustSubscriptionDatesInDb({
        subscriptionId: params.subscriptionId,
        adminId: params.adminId,
        startDate: params.startDate,
        endDate: params.endDate,
        reason,
      });
    case "cancel":
      return createCancellationForSubscriptionInDb({
        subscriptionId: params.subscriptionId,
        adminId: params.adminId,
        reason,
      });
  }
}

export function formatSubSummaryPaise(paise: number): string {
  return formatInrFromPaise(paise);
}
