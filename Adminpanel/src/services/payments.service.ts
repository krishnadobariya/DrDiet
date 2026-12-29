import "server-only";
import { formatInrFromPaise } from "@/lib/money";
import { formatShortIstDate, getIstMonthRangeLabel, getIstMonthStartIso } from "@/lib/time";
import { fetchPaymentsPageRaw } from "@/models/payments.model";

export interface TransactionRowDto {
  id: string;
  paymentId: string | null;
  date: string;
  customer: string;
  type: string;
  gatewayRef: string;
  outletName: string;
  method: string;
  amountPaise: number;
  status: "Paid" | "Failed" | "Pending";
  reconciliationStatus: string;
}

export interface LedgerRowDto {
  id: string;
  date: string;
  customer: string;
  sourceReason: string;
  deltaPaise: number;
}

export interface CustomerWalletOptionDto {
  id: string;
  name: string;
  balancePaise: number;
}

export interface PaymentsPageDataDto {
  monthRangeLabel: string;
  kpis: {
    revenueFormatted: string;
    failedPaymentsCount: number;
    walletCreditsFormatted: string;
    toReconcileCount: number;
  };
  transactions: TransactionRowDto[];
  ledger: LedgerRowDto[];
  reconcileQueue: TransactionRowDto[];
  customers: CustomerWalletOptionDto[];
}

function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
}

export async function getPaymentsPageData(
  outletId: string | null = null,
): Promise<PaymentsPageDataDto> {
  const raw = await fetchPaymentsPageRaw(outletId);
  const now = new Date();
  const monthStartIso = getIstMonthStartIso(now);
  const last7DaysIso = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const paymentByAttemptId = new Map(raw.payments.map((p) => [p.payment_attempt_id, p]));

  const revenuePaise = raw.payments
    .filter((p) => p.paid_at >= monthStartIso)
    .reduce((sum, p) => sum + p.amount_paise, 0);

  const failedPaymentsCount = raw.attempts.filter(
    (a) => a.status === "failed" && a.created_at >= last7DaysIso,
  ).length;

  const walletCreditsPaise = raw.walletTx
    .filter((tx) => tx.direction === "credit" && tx.created_at >= monthStartIso)
    .reduce((sum, tx) => sum + tx.amount_paise, 0);

  const transactions: TransactionRowDto[] = raw.attempts.map((a) => {
    const payment = paymentByAttemptId.get(a.id);
    const status: TransactionRowDto["status"] =
      a.status === "succeeded" || payment
        ? "Paid"
        : a.status === "failed"
          ? "Failed"
          : "Pending";

    return {
      id: a.id,
      paymentId: payment?.id ?? null,
      date: formatShortIstDate(a.created_at.slice(0, 10)),
      customer: a.customers?.full_name ?? "Customer",
      type: payment ? "Subscription" : "Checkout attempt",
      gatewayRef: a.provider_payment_id ?? a.provider_order_id ?? a.id.slice(0, 12),
      outletName: a.outlet_name,
      method: capitalize(a.provider),
      amountPaise: a.amount_paise,
      status,
      reconciliationStatus: a.reconciliation_status,
    };
  });

  const reconcileQueue = transactions.filter(
    (t) => t.reconciliationStatus === "pending" || t.status === "Pending",
  );

  const ledger: LedgerRowDto[] = raw.walletTx.map((tx) => {
    const srcLabel = capitalize(tx.source.replace(/_/g, " "));
    return {
      id: tx.id,
      date: formatShortIstDate(tx.created_at.slice(0, 10)),
      customer: tx.wallets?.customers?.full_name ?? "Customer",
      sourceReason: tx.reason ? `${srcLabel} · ${tx.reason}` : srcLabel,
      deltaPaise: tx.direction === "credit" ? tx.amount_paise : -tx.amount_paise,
    };
  });

  // Compute live wallet balances per customer
  const balanceByWalletId = new Map<string, number>();
  for (const tx of raw.walletTx) {
    const prev = balanceByWalletId.get(tx.wallet_id) ?? 0;
    balanceByWalletId.set(
      tx.wallet_id,
      tx.direction === "credit" ? prev + tx.amount_paise : prev - tx.amount_paise,
    );
  }
  const balanceByCustomerId = new Map(
    raw.wallets.map((w) => [w.customer_id, Math.max(0, balanceByWalletId.get(w.id) ?? 0)]),
  );

  const customers: CustomerWalletOptionDto[] = raw.customers.map((c) => ({
    id: c.id,
    name: c.full_name,
    balancePaise: balanceByCustomerId.get(c.id) ?? 0,
  }));

  return {
    monthRangeLabel: getIstMonthRangeLabel(now),
    kpis: {
      revenueFormatted: formatInrFromPaise(revenuePaise),
      failedPaymentsCount,
      walletCreditsFormatted: formatInrFromPaise(walletCreditsPaise),
      toReconcileCount: reconcileQueue.length,
    },
    transactions,
    ledger,
    reconcileQueue,
    customers,
  };
}
