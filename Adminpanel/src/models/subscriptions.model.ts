import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getIstDateString } from "@/lib/time";

export interface RawSubscriptionRow {
  id: string;
  customer_id: string;
  outlet_id: string;
  plan_id: string | null;
  meals_per_day: number;
  total_meals_purchased: number;
  meals_remaining: number;
  status: "pending_payment" | "active" | "paused" | "cancelled" | "expired";
  start_date: string;
  end_date: string;
  auto_renew: boolean;
  created_at: string;
  customers: {
    id: string;
    full_name: string;
    phone: string | null;
    email: string | null;
  } | null;
  outlets: {
    id: string;
    name: string;
  } | null;
  subscription_plans: {
    id: string;
    name: string;
  } | null;
  nutrition_goals: {
    id: string;
    name: string;
  } | null;
  addresses: {
    locality: string;
    pin_code: string;
  } | null;
  subscription_pricing_snapshots:
    | {
        rate_per_meal_paise: number;
        final_paid_paise: number;
      }
    | Array<{
        rate_per_meal_paise: number;
        final_paid_paise: number;
      }>
    | null;
}

export async function listSubscriptionsRaw(outletId: string | null) {
  const supabase = createSupabaseAdminClient();

  let query = supabase
    .from("subscriptions")
    .select(
      `
      id,
      customer_id,
      outlet_id,
      plan_id,
      meals_per_day,
      total_meals_purchased,
      meals_remaining,
      status,
      start_date,
      end_date,
      auto_renew,
      created_at,
      customers ( id, full_name, phone, email ),
      outlets ( id, name ),
      subscription_plans ( id, name ),
      nutrition_goals ( id, name ),
      addresses ( locality, pin_code ),
      subscription_pricing_snapshots ( rate_per_meal_paise, final_paid_paise )
    `,
    )
    .order("created_at", { ascending: false });

  if (outletId) {
    query = query.eq("outlet_id", outletId);
  }

  const { data: rows, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch subscriptions: ${error.message}`);
  }

  const typedRows = (rows ?? []) as unknown as RawSubscriptionRow[];
  if (typedRows.length === 0) {
    return {
      rows: typedRows,
      payments: [] as Array<{ subscription_id: string; amount_paise: number; paid_at: string }>,
      renewals: [] as Array<{ subscription_id: string; amount_paise: number; status: string }>,
      pauseSkips: [] as Array<{
        subscription_id: string;
        action_type: string;
        start_date: string;
        end_date: string | null;
        created_at: string;
      }>,
      cancellations: [] as Array<{
        id: string;
        subscription_id: string;
        status: string;
        created_at: string;
      }>,
      auditLogs: [] as Array<{
        entity_id: string;
        action: string;
        reason: string | null;
        created_at: string;
      }>,
    };
  }

  const subIds = typedRows.map((r) => r.id);

  const [paymentsRes, renewalsRes, pauseSkipsRes, cancellationsRes, auditLogsRes] =
    await Promise.all([
      supabase
        .from("payments")
        .select("subscription_id, amount_paise, paid_at")
        .in("subscription_id", subIds)
        .order("paid_at", { ascending: false }),
      supabase
        .from("subscription_renewals")
        .select("subscription_id, amount_paise, status")
        .in("subscription_id", subIds)
        .order("created_at", { ascending: false }),
      supabase
        .from("subscription_pause_skip_records")
        .select("subscription_id, action_type, start_date, end_date, created_at")
        .in("subscription_id", subIds)
        .order("created_at", { ascending: false }),
      supabase
        .from("cancellation_requests")
        .select("id, subscription_id, status, created_at")
        .in("subscription_id", subIds)
        .order("created_at", { ascending: false }),
      supabase
        .from("audit_logs")
        .select("entity_id, action, reason, created_at")
        .eq("entity_type", "subscription")
        .in("entity_id", subIds)
        .order("created_at", { ascending: false }),
    ]);

  if (paymentsRes.error) throw new Error(paymentsRes.error.message);
  if (renewalsRes.error) throw new Error(renewalsRes.error.message);
  if (pauseSkipsRes.error) throw new Error(pauseSkipsRes.error.message);
  if (cancellationsRes.error) throw new Error(cancellationsRes.error.message);
  if (auditLogsRes.error) throw new Error(auditLogsRes.error.message);

  return {
    rows: typedRows,
    payments: (paymentsRes.data ?? []) as Array<{
      subscription_id: string;
      amount_paise: number;
      paid_at: string;
    }>,
    renewals: (renewalsRes.data ?? []) as Array<{
      subscription_id: string;
      amount_paise: number;
      status: string;
    }>,
    pauseSkips: (pauseSkipsRes.data ?? []) as Array<{
      subscription_id: string;
      action_type: string;
      start_date: string;
      end_date: string | null;
      created_at: string;
    }>,
    cancellations: (cancellationsRes.data ?? []) as Array<{
      id: string;
      subscription_id: string;
      status: string;
      created_at: string;
    }>,
    auditLogs: (auditLogsRes.data ?? []) as Array<{
      entity_id: string;
      action: string;
      reason: string | null;
      created_at: string;
    }>,
  };
}

export async function pauseSubscriptionInDb(params: {
  subscriptionId: string;
  adminId: string | null;
  reason: string;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("id", params.subscriptionId)
    .single();

  if (fetchErr || !existing) throw new Error("Subscription not found");
  if ((existing as { status: string }).status !== "active") {
    throw new Error("Only active subscriptions can be paused");
  }

  const { data: updated, error: updateErr } = await supabase
    .from("subscriptions")
    .update({ status: "paused", updated_at: new Date().toISOString() })
    .eq("id", params.subscriptionId)
    .select("*")
    .single();

  if (updateErr || !updated) throw new Error(updateErr?.message ?? "Failed to pause subscription");

  const todayIst = getIstDateString();
  await Promise.all([
    supabase.from("subscription_pause_skip_records").insert({
      subscription_id: params.subscriptionId,
      action_type: "pause",
      start_date: todayIst,
      status: "applied",
      reason: params.reason,
      actor_id: params.adminId,
    }),
    supabase.from("audit_logs").insert({
      actor_id: params.adminId,
      actor_role: "admin",
      action: "subscription.pause",
      entity_type: "subscription",
      entity_id: params.subscriptionId,
      reason: params.reason,
      before_state: existing,
      after_state: updated,
    }),
  ]);

  return updated;
}

export async function resumeSubscriptionInDb(params: {
  subscriptionId: string;
  adminId: string | null;
  reason: string;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("id", params.subscriptionId)
    .single();

  if (fetchErr || !existing) throw new Error("Subscription not found");
  if ((existing as { status: string }).status !== "paused") {
    throw new Error("Only paused subscriptions can be resumed");
  }

  const { data: updated, error: updateErr } = await supabase
    .from("subscriptions")
    .update({ status: "active", updated_at: new Date().toISOString() })
    .eq("id", params.subscriptionId)
    .select("*")
    .single();

  if (updateErr || !updated) throw new Error(updateErr?.message ?? "Failed to resume subscription");

  const todayIst = getIstDateString();
  await Promise.all([
    supabase.from("subscription_pause_skip_records").insert({
      subscription_id: params.subscriptionId,
      action_type: "resume",
      start_date: todayIst,
      status: "applied",
      reason: params.reason,
      actor_id: params.adminId,
    }),
    supabase.from("audit_logs").insert({
      actor_id: params.adminId,
      actor_role: "admin",
      action: "subscription.resume",
      entity_type: "subscription",
      entity_id: params.subscriptionId,
      reason: params.reason,
      before_state: existing,
      after_state: updated,
    }),
  ]);

  return updated;
}

export async function adjustSubscriptionDatesInDb(params: {
  subscriptionId: string;
  adminId: string | null;
  startDate: string;
  endDate: string;
  reason: string;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("id", params.subscriptionId)
    .single();

  if (fetchErr || !existing) throw new Error("Subscription not found");
  if (params.endDate < params.startDate) {
    throw new Error("End date must be on or after start date");
  }

  const { data: updated, error: updateErr } = await supabase
    .from("subscriptions")
    .update({
      start_date: params.startDate,
      end_date: params.endDate,
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.subscriptionId)
    .select("*")
    .single();

  if (updateErr || !updated) throw new Error(updateErr?.message ?? "Failed to adjust dates");

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "subscription.adjust_dates",
    entity_type: "subscription",
    entity_id: params.subscriptionId,
    reason: params.reason,
    before_state: existing,
    after_state: updated,
  });

  return updated;
}

export async function createCancellationForSubscriptionInDb(params: {
  subscriptionId: string;
  adminId: string | null;
  reason: string;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: sub, error: fetchErr } = await supabase
    .from("subscriptions")
    .select("*, subscription_pricing_snapshots(rate_per_meal_paise, final_paid_paise)")
    .eq("id", params.subscriptionId)
    .single();

  if (fetchErr || !sub) throw new Error("Subscription not found");

  const typedSub = sub as unknown as {
    id: string;
    customer_id: string;
    status: string;
    total_meals_purchased: number;
    meals_remaining: number;
    subscription_pricing_snapshots:
      | { rate_per_meal_paise: number; final_paid_paise: number }
      | Array<{ rate_per_meal_paise: number; final_paid_paise: number }>
      | null;
  };

  if (typedSub.status !== "active" && typedSub.status !== "paused") {
    throw new Error("Only active or paused subscriptions can be cancelled");
  }

  const { data: existingPending } = await supabase
    .from("cancellation_requests")
    .select("id")
    .eq("subscription_id", params.subscriptionId)
    .eq("status", "pending_admin_approval")
    .maybeSingle();

  if (existingPending) {
    throw new Error("A cancellation request is already pending for this subscription");
  }

  const { data: orders } = await supabase
    .from("meal_orders")
    .select("status")
    .eq("subscription_id", params.subscriptionId);

  const lockedOrPrepared = (orders ?? []).filter((o) =>
    ["locked", "in_preparation", "prepared", "dispatched"].includes(
      (o as { status: string }).status,
    ),
  ).length;
  const deliveredCount = (orders ?? []).filter(
    (o) => (o as { status: string }).status === "delivered",
  ).length;

  const consumedMeals = Math.max(
    deliveredCount,
    typedSub.total_meals_purchased - typedSub.meals_remaining,
  );
  const eligibleUnused = Math.max(0, typedSub.meals_remaining - lockedOrPrepared);

  const snapshot = Array.isArray(typedSub.subscription_pricing_snapshots)
    ? typedSub.subscription_pricing_snapshots[0]
    : typedSub.subscription_pricing_snapshots;
  const effectiveRatePaise = snapshot?.rate_per_meal_paise ?? 24000;
  const eligibleUnusedValuePaise = eligibleUnused * effectiveRatePaise;

  const { data: created, error: insertErr } = await supabase
    .from("cancellation_requests")
    .insert({
      subscription_id: params.subscriptionId,
      customer_id: typedSub.customer_id,
      status: "pending_admin_approval",
      consumed_meals: consumedMeals,
      locked_or_prepared_meals: lockedOrPrepared,
      eligible_unused_meals: eligibleUnused,
      effective_rate_paise: effectiveRatePaise,
      eligible_unused_value_paise: eligibleUnusedValuePaise,
      cancellation_fee_paise: 20000,
      fee_waived: false,
      credit_issued_paise: 0,
      customer_reason: params.reason,
    })
    .select("*")
    .single();

  if (insertErr || !created) {
    throw new Error(insertErr?.message ?? "Failed to create cancellation request");
  }

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "subscription.request_cancellation",
    entity_type: "subscription",
    entity_id: params.subscriptionId,
    reason: params.reason,
    before_state: { status: typedSub.status },
    after_state: { cancellation_request_id: (created as { id: string }).id },
  });

  return created;
}
