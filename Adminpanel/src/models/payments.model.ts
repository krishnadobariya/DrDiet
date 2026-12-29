import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function fetchPaymentsPageRaw(outletId: string | null = null) {
  const supabase = createSupabaseAdminClient();

  const [attemptsRes, paymentsRes, walletTxRes, walletsRes, customersRes, reversalsRes, outletsRes] =
    await Promise.all([
      supabase
        .from("payment_attempts")
        .select(
          "id, checkout_id, customer_id, provider, provider_order_id, provider_payment_id, amount_paise, status, reconciliation_status, created_at, customers ( id, full_name ), checkouts ( config_snapshot )",
        )
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("payments")
        .select(
          "id, payment_attempt_id, subscription_id, customer_id, amount_paise, receipt_number, paid_at, subscriptions ( outlet_id, outlets ( name ) )",
        )
        .order("paid_at", { ascending: false })
        .limit(200),
      supabase
        .from("wallet_transactions")
        .select(
          "id, wallet_id, direction, amount_paise, source, reason, created_at, wallets ( customer_id, customers ( id, full_name ) )",
        )
        .order("created_at", { ascending: false })
        .limit(200),
      supabase.from("wallets").select("id, customer_id"),
      supabase
        .from("customers")
        .select("id, full_name")
        .order("full_name", { ascending: true }),
      supabase
        .from("payment_reversals")
        .select("id, payment_id, amount_paise, reason, status, created_at")
        .order("created_at", { ascending: false }),
      supabase.from("outlets").select("id, name"),
    ]);

  if (attemptsRes.error) throw new Error(attemptsRes.error.message);
  if (paymentsRes.error) throw new Error(paymentsRes.error.message);
  if (walletTxRes.error) throw new Error(walletTxRes.error.message);
  if (walletsRes.error) throw new Error(walletsRes.error.message);
  if (customersRes.error) throw new Error(customersRes.error.message);
  if (reversalsRes.error) throw new Error(reversalsRes.error.message);
  if (outletsRes.error) throw new Error(outletsRes.error.message);

  const outletNameById = new Map(
    ((outletsRes.data ?? []) as Array<{ id: string; name: string }>).map((o) => [o.id, o.name]),
  );

  const allPayments = (paymentsRes.data ?? []) as unknown as Array<{
    id: string;
    payment_attempt_id: string;
    subscription_id: string;
    customer_id: string;
    amount_paise: number;
    receipt_number: string;
    paid_at: string;
    subscriptions: { outlet_id: string; outlets: { name: string } | null } | null;
  }>;

  const paymentByAttemptId = new Map(allPayments.map((p) => [p.payment_attempt_id, p]));

  const allAttempts = ((attemptsRes.data ?? []) as unknown as Array<{
    id: string;
    checkout_id: string;
    customer_id: string;
    provider: string;
    provider_order_id: string | null;
    provider_payment_id: string | null;
    amount_paise: number;
    status: string;
    reconciliation_status: string;
    created_at: string;
    customers: { id: string; full_name: string } | null;
    checkouts: { config_snapshot: { outletId?: string } | null } | null;
  }>).map((a) => {
    const linkedPayment = paymentByAttemptId.get(a.id);
    const resolvedOutletId =
      linkedPayment?.subscriptions?.outlet_id ?? a.checkouts?.config_snapshot?.outletId ?? null;
    const resolvedOutletName =
      linkedPayment?.subscriptions?.outlets?.name ??
      (resolvedOutletId ? outletNameById.get(resolvedOutletId) ?? "—" : "—");
    return {
      ...a,
      outlet_id: resolvedOutletId,
      outlet_name: resolvedOutletName,
    };
  });

  const attempts = outletId
    ? allAttempts.filter((a) => a.outlet_id === outletId)
    : allAttempts;

  const payments = outletId
    ? allPayments.filter((p) => p.subscriptions?.outlet_id === outletId)
    : allPayments;

  return {
    attempts,
    payments,
    walletTx: (walletTxRes.data ?? []) as unknown as Array<{
      id: string;
      wallet_id: string;
      direction: "credit" | "debit";
      amount_paise: number;
      source: string;
      reason: string;
      created_at: string;
      wallets: {
        customer_id: string;
        customers: { id: string; full_name: string } | null;
      } | null;
    }>,
    wallets: (walletsRes.data ?? []) as Array<{ id: string; customer_id: string }>,
    customers: (customersRes.data ?? []) as Array<{ id: string; full_name: string }>,
    reversals: (reversalsRes.data ?? []) as Array<{
      id: string;
      payment_id: string;
      amount_paise: number;
      reason: string;
      status: string;
      created_at: string;
    }>,
  };
}

export async function postWalletAdjustmentInDb(params: {
  customerId: string;
  direction: "credit" | "debit";
  amountPaise: number;
  source: "admin_adjustment" | "promotion";
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();

  await supabase
    .from("wallets")
    .upsert({ customer_id: params.customerId }, { onConflict: "customer_id" });

  const { data: wallet, error: wErr } = await supabase
    .from("wallets")
    .select("id")
    .eq("customer_id", params.customerId)
    .single();

  if (wErr || !wallet) throw new Error("Failed to locate customer wallet");

  const idempotencyKey = `admin_adj_${params.customerId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const { data: tx, error: rpcErr } = await supabase.rpc("post_wallet_transaction", {
    p_wallet_id: (wallet as { id: string }).id,
    p_direction: params.direction,
    p_amount_paise: params.amountPaise,
    p_source: params.source,
    p_source_id: null,
    p_reason: params.reason,
    p_idempotency_key: idempotencyKey,
    p_actor_id: params.adminId,
  });

  if (rpcErr) throw new Error(rpcErr.message);

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "wallet.adjustment",
    entity_type: "wallet",
    entity_id: (wallet as { id: string }).id,
    reason: params.reason,
    before_state: null,
    after_state: tx,
  });

  return tx;
}

export async function reconcileAttemptInDb(params: {
  attemptId: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("payment_attempts")
    .select("*")
    .eq("id", params.attemptId)
    .single();

  if (fetchErr || !existing) throw new Error("Payment attempt not found");

  const { data: updated, error: updateErr } = await supabase
    .from("payment_attempts")
    .update({
      reconciliation_status: "reconciled",
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.attemptId)
    .select("*")
    .single();

  if (updateErr || !updated) throw new Error(updateErr?.message ?? "Failed to reconcile attempt");

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "payment.reconcile",
    entity_type: "payment_attempt",
    entity_id: params.attemptId,
    reason: "Reconciled by admin",
    before_state: existing,
    after_state: updated,
  });

  return updated;
}

export async function requestPaymentReversalInDb(params: {
  paymentId: string;
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: payment, error: pErr } = await supabase
    .from("payments")
    .select("*")
    .eq("id", params.paymentId)
    .single();

  if (pErr || !payment) throw new Error("Payment record not found");

  const { data: created, error: insertErr } = await supabase
    .from("payment_reversals")
    .insert({
      payment_id: params.paymentId,
      amount_paise: (payment as { amount_paise: number }).amount_paise,
      reason: params.reason,
      status: "pending",
      approved_by: params.adminId,
    })
    .select("*")
    .single();

  if (insertErr || !created) {
    throw new Error(insertErr?.message ?? "Failed to request payment reversal");
  }

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "payment.reversal_request",
    entity_type: "payment_reversal",
    entity_id: (created as { id: string }).id,
    reason: params.reason,
    before_state: null,
    after_state: created,
  });

  return created;
}
