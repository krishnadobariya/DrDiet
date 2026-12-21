import "server-only";
import { formatInrFromPaise } from "@/lib/money";
import { formatShortIstDate } from "@/lib/time";
import {
  approveCancellationViaRpc,
  listCancellationRequestsRaw,
  rejectCancellationInDb,
} from "@/models/cancellations.model";

export type RequestStatus = "pending" | "approved" | "rejected";

export interface CancellationRequestDto {
  id: string;
  displayCode: string;
  customerName: string;
  phone: string;
  email: string;
  planName: string;
  goal: string;
  dateRange: string;
  ratePerMealPaise: number;
  eligibleUnusedValuePaise: number;
  cancellationFeePaise: number;
  requestedAt: string;
  customerReason: string;
  status: RequestStatus;
  meals: {
    consumed: number;
    lockedOrPrepared: number;
    dispatched: number;
    eligibleUnused: number;
    purchased: number;
  };
  cutoffNote: string;
  history: {
    paymentLabel: string;
    paymentValue: string;
    autoRenewal: string;
    pausesAndSkips: string;
    earlierCancellations: string;
  };
  decision?: {
    action: "approved" | "rejected";
    creditedPaise: number;
    feeWaived: boolean;
    reason: string;
    decidedAt: string;
  };
}

function formatIstDateTime(iso: string): string {
  const dt = new Date(iso);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(dt);
}

function mapStatus(dbStatus: string): RequestStatus {
  if (dbStatus === "approved") return "approved";
  if (dbStatus === "rejected") return "rejected";
  return "pending";
}

export async function getCancellationRequests(
  outletId: string | null,
): Promise<CancellationRequestDto[]> {
  const raw = await listCancellationRequestsRaw(outletId);

  return raw.rows.map((row) => {
    const sub = row.subscriptions;
    const customer = row.customers;

    const payment = raw.payments.find((p) => p.subscription_id === row.subscription_id);
    const renewal = raw.renewals.find((r) => r.subscription_id === row.subscription_id);
    const pauseSkipList = raw.pauseSkips.filter((p) => p.subscription_id === row.subscription_id);
    const subOrders = raw.orders.filter((o) => o.subscription_id === row.subscription_id);

    const dispatchedCount = subOrders.filter((o) => o.status === "dispatched").length;
    const pauseCount = pauseSkipList.filter((p) => p.action_type === "pause").length;
    const skipCount = pauseSkipList.filter((p) => p.action_type === "skip").length;

    const pauseSkipParts: string[] = [];
    if (pauseCount > 0) pauseSkipParts.push(`${pauseCount} pause${pauseCount > 1 ? "s" : ""}`);
    if (skipCount > 0) pauseSkipParts.push(`${skipCount} skip${skipCount > 1 ? "s" : ""}`);

    const totalCustomerCancellations = raw.earlierCancellationCounts.get(row.customer_id) ?? 1;
    const earlierCount = Math.max(0, totalCustomerCancellations - 1);

    const dateRange = sub
      ? `${formatShortIstDate(sub.start_date)} – ${formatShortIstDate(sub.end_date)}`
      : "—";

    const status = mapStatus(row.status);

    return {
      id: row.id,
      displayCode: `CR-${row.id.slice(0, 6).toUpperCase()}`,
      customerName: customer?.full_name ?? "Customer",
      phone: customer?.phone ?? "No phone",
      email: customer?.email ?? "No email",
      planName: sub?.subscription_plans?.name ?? "Custom Plan",
      goal: sub?.nutrition_goals?.name ?? "General Wellness",
      dateRange,
      ratePerMealPaise: row.effective_rate_paise,
      eligibleUnusedValuePaise: row.eligible_unused_value_paise,
      cancellationFeePaise: row.cancellation_fee_paise,
      requestedAt: formatIstDateTime(row.created_at),
      customerReason: row.customer_reason,
      status,
      meals: {
        consumed: row.consumed_meals,
        lockedOrPrepared: row.locked_or_prepared_meals,
        dispatched: dispatchedCount,
        eligibleUnused: row.eligible_unused_meals,
        purchased: sub?.total_meals_purchased ?? row.consumed_meals + row.eligible_unused_meals,
      },
      cutoffNote:
        row.locked_or_prepared_meals > 0
          ? `${row.locked_or_prepared_meals} meal${row.locked_or_prepared_meals > 1 ? "s are" : " is"} inside the 6-hour cut-off or already prepared, so not credited.`
          : "All remaining scheduled meals are outside the 6-hour cut-off.",
      history: {
        paymentLabel: payment ? `Payment ${formatShortIstDate(payment.paid_at.slice(0, 10))}` : "Payment",
        paymentValue: payment ? `${formatInrFromPaise(payment.amount_paise)} · Paid` : "—",
        autoRenewal: sub?.auto_renew
          ? `On${renewal ? ` · next ${formatInrFromPaise(renewal.amount_paise)}` : ""}`
          : "Off",
        pausesAndSkips: pauseSkipParts.length > 0 ? pauseSkipParts.join(", ") : "None",
        earlierCancellations:
          earlierCount > 0 ? `${earlierCount} earlier request${earlierCount > 1 ? "s" : ""}` : "None",
      },
      decision:
        status === "pending"
          ? undefined
          : {
              action: status,
              creditedPaise: row.credit_issued_paise,
              feeWaived: row.fee_waived,
              reason: row.admin_reason ?? (status === "approved" ? "Approved by admin" : "Rejected by admin"),
              decidedAt: row.reviewed_at ? formatIstDateTime(row.reviewed_at) : "Processed",
            },
    };
  });
}

export async function processCancellationDecision(params: {
  requestId: string;
  action: "approve" | "reject";
  adminId: string | null;
  waiveFee: boolean;
  adjustedEligiblePaise: number | null;
  reason: string;
}) {
  const trimmedReason = params.reason.trim();

  if (params.action === "reject") {
    if (!trimmedReason) {
      throw new Error("A reason is required to reject a cancellation request.");
    }
    return rejectCancellationInDb({
      requestId: params.requestId,
      adminId: params.adminId,
      adminReason: trimmedReason,
    });
  }

  if ((params.waiveFee || params.adjustedEligiblePaise !== null) && !trimmedReason) {
    throw new Error("A reason is required when waiving the fee or adjusting the eligible value.");
  }

  let adjustedCreditPaise: number | null = null;
  if (params.adjustedEligiblePaise !== null) {
    // When admin adjusts eligible value, compute net credit after fee (unless waived)
    const rows = await listCancellationRequestsRaw(null);
    const target = rows.rows.find((r) => r.id === params.requestId);
    if (!target) throw new Error("Cancellation request not found.");
    const fee = params.waiveFee ? 0 : target.cancellation_fee_paise;
    adjustedCreditPaise = Math.max(0, params.adjustedEligiblePaise - fee);
  }

  return approveCancellationViaRpc({
    requestId: params.requestId,
    adminId: params.adminId,
    waiveFee: params.waiveFee,
    adjustedCreditPaise,
    adminReason: trimmedReason || "Approved by admin",
  });
}
