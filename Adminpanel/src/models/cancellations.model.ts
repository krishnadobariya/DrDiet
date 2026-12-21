import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface RawCancellationRow {
  id: string;
  subscription_id: string;
  customer_id: string;
  status: "pending_admin_approval" | "approved" | "rejected";
  consumed_meals: number;
  locked_or_prepared_meals: number;
  eligible_unused_meals: number;
  effective_rate_paise: number;
  eligible_unused_value_paise: number;
  cancellation_fee_paise: number;
  fee_waived: boolean;
  credit_issued_paise: number;
  customer_reason: string;
  admin_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  customers: {
    id: string;
    full_name: string;
    email: string | null;
    phone: string | null;
  } | null;
  subscriptions: {
    id: string;
    outlet_id: string;
    start_date: string;
    end_date: string;
    total_meals_purchased: number;
    auto_renew: boolean;
    subscription_plans: { name: string } | null;
    nutrition_goals: { name: string } | null;
  } | null;
}

export interface RelatedPaymentRow {
  subscription_id: string;
  amount_paise: number;
  paid_at: string;
}

export interface RelatedRenewalRow {
  subscription_id: string;
  amount_paise: number;
  status: string;
}

export interface RelatedPauseSkipRow {
  subscription_id: string;
  action_type: string;
}

export interface RelatedOrderRow {
  subscription_id: string;
  status: string;
}

export async function listCancellationRequestsRaw(outletId: string | null) {
  const supabase = createSupabaseAdminClient();

  let query = supabase
    .from("cancellation_requests")
    .select(
      `
      id,
      subscription_id,
      customer_id,
      status,
      consumed_meals,
      locked_or_prepared_meals,
      eligible_unused_meals,
      effective_rate_paise,
      eligible_unused_value_paise,
      cancellation_fee_paise,
      fee_waived,
      credit_issued_paise,
      customer_reason,
      admin_reason,
      reviewed_by,
      reviewed_at,
      created_at,
      customers ( id, full_name, email, phone ),
      subscriptions!inner (
        id,
        outlet_id,
        start_date,
        end_date,
        total_meals_purchased,
        auto_renew,
        subscription_plans ( name ),
        nutrition_goals ( name )
      )
    `,
    )
    .order("created_at", { ascending: false });

  if (outletId) {
    query = query.eq("subscriptions.outlet_id", outletId);
  }

  const { data: rows, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch cancellation requests: ${error.message}`);
  }

  const typedRows = (rows ?? []) as unknown as RawCancellationRow[];
  if (typedRows.length === 0) {
    return {
      rows: typedRows,
      payments: [] as RelatedPaymentRow[],
      renewals: [] as RelatedRenewalRow[],
      pauseSkips: [] as RelatedPauseSkipRow[],
      orders: [] as RelatedOrderRow[],
      earlierCancellationCounts: new Map<string, number>(),
    };
  }

  const subscriptionIds = Array.from(new Set(typedRows.map((r) => r.subscription_id)));
  const customerIds = Array.from(new Set(typedRows.map((r) => r.customer_id)));

  const [paymentsRes, renewalsRes, pauseSkipsRes, ordersRes, allCustomerCancellationsRes] =
    await Promise.all([
      supabase
        .from("payments")
        .select("subscription_id, amount_paise, paid_at")
        .in("subscription_id", subscriptionIds)
        .order("paid_at", { ascending: false }),
      supabase
        .from("subscription_renewals")
        .select("subscription_id, amount_paise, status")
        .in("subscription_id", subscriptionIds)
        .order("created_at", { ascending: false }),
      supabase
        .from("subscription_pause_skip_records")
        .select("subscription_id, action_type")
        .in("subscription_id", subscriptionIds),
      supabase
        .from("meal_orders")
        .select("subscription_id, status")
        .in("subscription_id", subscriptionIds),
      supabase
        .from("cancellation_requests")
        .select("id, customer_id")
        .in("customer_id", customerIds),
    ]);

  if (paymentsRes.error) throw new Error(paymentsRes.error.message);
  if (renewalsRes.error) throw new Error(renewalsRes.error.message);
  if (pauseSkipsRes.error) throw new Error(pauseSkipsRes.error.message);
  if (ordersRes.error) throw new Error(ordersRes.error.message);
  if (allCustomerCancellationsRes.error) throw new Error(allCustomerCancellationsRes.error.message);

  const earlierCancellationCounts = new Map<string, number>();
  for (const item of allCustomerCancellationsRes.data ?? []) {
    const cid = (item as { customer_id: string }).customer_id;
    earlierCancellationCounts.set(cid, (earlierCancellationCounts.get(cid) ?? 0) + 1);
  }

  return {
    rows: typedRows,
    payments: (paymentsRes.data ?? []) as RelatedPaymentRow[],
    renewals: (renewalsRes.data ?? []) as RelatedRenewalRow[],
    pauseSkips: (pauseSkipsRes.data ?? []) as RelatedPauseSkipRow[],
    orders: (ordersRes.data ?? []) as RelatedOrderRow[],
    earlierCancellationCounts,
  };
}

export async function approveCancellationViaRpc(params: {
  requestId: string;
  adminId: string | null;
  waiveFee: boolean;
  adjustedCreditPaise: number | null;
  adminReason: string;
}) {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase.rpc("approve_cancellation_request", {
    p_request_id: params.requestId,
    p_admin_id: params.adminId,
    p_waive_fee: params.waiveFee,
    p_adjusted_credit_paise: params.adjustedCreditPaise,
    p_admin_reason: params.adminReason,
  });

  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function rejectCancellationInDb(params: {
  requestId: string;
  adminId: string | null;
  adminReason: string;
}) {
  const supabase = createSupabaseAdminClient();

  const { data: existing, error: fetchErr } = await supabase
    .from("cancellation_requests")
    .select("*")
    .eq("id", params.requestId)
    .single();

  if (fetchErr || !existing) {
    throw new Error("Cancellation request not found");
  }

  if ((existing as { status: string }).status !== "pending_admin_approval") {
    throw new Error("Cancellation request has already been processed");
  }

  const { data: updated, error: updateErr } = await supabase
    .from("cancellation_requests")
    .update({
      status: "rejected",
      admin_reason: params.adminReason,
      reviewed_by: params.adminId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", params.requestId)
    .eq("status", "pending_admin_approval")
    .select("*")
    .single();

  if (updateErr || !updated) {
    throw new Error(updateErr?.message ?? "Failed to reject cancellation request");
  }

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "cancellation.reject",
    entity_type: "cancellation_request",
    entity_id: params.requestId,
    reason: params.adminReason,
    before_state: existing,
    after_state: updated,
  });

  return updated;
}
