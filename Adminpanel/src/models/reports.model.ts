import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function fetchReportsRaw(params: {
  startIso: string;
  endIso: string;
  startDateIst: string;
  endDateIst: string;
  todayIst: string;
  outletId: string | null;
}) {
  const supabase = createSupabaseAdminClient();

  let subsQuery = supabase
    .from("subscriptions")
    .select(
      "id, customer_id, outlet_id, status, total_meals_purchased, created_at, subscription_plans(is_trial)",
    );
  if (params.outletId) subsQuery = subsQuery.eq("outlet_id", params.outletId);

  let ordersQuery = supabase
    .from("meal_orders")
    .select("id, customer_id, outlet_id, service_date, meal_slot, status")
    .gte("service_date", params.startDateIst)
    .lte("service_date", params.endDateIst);
  if (params.outletId) ordersQuery = ordersQuery.eq("outlet_id", params.outletId);

  const [
    customersRes,
    subsRes,
    renewalsRes,
    pauseSkipsRes,
    paymentsRes,
    attemptsRes,
    reversalsRes,
    walletTxRes,
    checkoutsRes,
    ordersRes,
    ticketsRes,
  ] = await Promise.all([
    supabase
      .from("customers")
      .select("id, created_at")
      .gte("created_at", params.startIso)
      .lte("created_at", params.endIso),
    subsQuery,
    supabase
      .from("subscription_renewals")
      .select("id, status, amount_paise, created_at")
      .gte("created_at", params.startIso)
      .lte("created_at", params.endIso),
    supabase
      .from("subscription_pause_skip_records")
      .select("id, action_type, created_at")
      .gte("created_at", params.startIso)
      .lte("created_at", params.endIso),
    supabase
      .from("payments")
      .select("id, customer_id, subscription_id, amount_paise, paid_at")
      .gte("paid_at", params.startIso)
      .lte("paid_at", params.endIso),
    supabase
      .from("payment_attempts")
      .select("id, status, reconciliation_status, created_at")
      .gte("created_at", params.startIso)
      .lte("created_at", params.endIso),
    supabase
      .from("payment_reversals")
      .select("id, created_at")
      .gte("created_at", params.startIso)
      .lte("created_at", params.endIso),
    supabase
      .from("wallet_transactions")
      .select("id, direction, amount_paise, created_at")
      .gte("created_at", params.startIso)
      .lte("created_at", params.endIso),
    supabase
      .from("checkouts")
      .select("id, status, created_at")
      .gte("created_at", params.startIso)
      .lte("created_at", params.endIso),
    ordersQuery,
    supabase
      .from("support_tickets")
      .select("id, status, created_at, updated_at")
      .gte("created_at", params.startIso)
      .lte("created_at", params.endIso),
  ]);

  if (customersRes.error) throw new Error(customersRes.error.message);
  if (subsRes.error) throw new Error(subsRes.error.message);
  if (renewalsRes.error) throw new Error(renewalsRes.error.message);
  if (pauseSkipsRes.error) throw new Error(pauseSkipsRes.error.message);
  if (paymentsRes.error) throw new Error(paymentsRes.error.message);
  if (attemptsRes.error) throw new Error(attemptsRes.error.message);
  if (reversalsRes.error) throw new Error(reversalsRes.error.message);
  if (walletTxRes.error) throw new Error(walletTxRes.error.message);
  if (checkoutsRes.error) throw new Error(checkoutsRes.error.message);
  if (ordersRes.error) throw new Error(ordersRes.error.message);
  if (ticketsRes.error) throw new Error(ticketsRes.error.message);

  return {
    newCustomers: (customersRes.data ?? []) as Array<{ id: string; created_at: string }>,
    subscriptions: (subsRes.data ?? []) as unknown as Array<{
      id: string;
      customer_id: string;
      outlet_id: string;
      status: string;
      total_meals_purchased: number;
      created_at: string;
      subscription_plans: { is_trial: boolean } | null;
    }>,
    renewals: (renewalsRes.data ?? []) as Array<{
      id: string;
      status: string;
      amount_paise: number;
      created_at: string;
    }>,
    pauseSkips: (pauseSkipsRes.data ?? []) as Array<{
      id: string;
      action_type: string;
      created_at: string;
    }>,
    payments: (paymentsRes.data ?? []) as Array<{
      id: string;
      customer_id: string;
      subscription_id: string;
      amount_paise: number;
      paid_at: string;
    }>,
    attempts: (attemptsRes.data ?? []) as Array<{
      id: string;
      status: string;
      reconciliation_status: string;
      created_at: string;
    }>,
    reversals: (reversalsRes.data ?? []) as Array<{ id: string; created_at: string }>,
    walletTx: (walletTxRes.data ?? []) as Array<{
      id: string;
      direction: "credit" | "debit";
      amount_paise: number;
      created_at: string;
    }>,
    checkouts: (checkoutsRes.data ?? []) as Array<{
      id: string;
      status: string;
      created_at: string;
    }>,
    orders: (ordersRes.data ?? []) as Array<{
      id: string;
      customer_id: string;
      outlet_id: string;
      service_date: string;
      meal_slot: string;
      status: string;
    }>,
    tickets: (ticketsRes.data ?? []) as Array<{
      id: string;
      status: string;
      created_at: string;
      updated_at: string;
    }>,
  };
}

export async function listFailedDeliveriesRaw(outletId: string | null) {
  const supabase = createSupabaseAdminClient();
  let query = supabase
    .from("meal_orders")
    .select(
      "id, service_date, meal_slot, status, address_snapshot, customers ( full_name ), outlets ( name )",
    )
    .eq("status", "failed_delivery")
    .order("service_date", { ascending: false })
    .limit(100);

  if (outletId) query = query.eq("outlet_id", outletId);

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return (data ?? []) as unknown as Array<{
    id: string;
    service_date: string;
    meal_slot: string;
    status: string;
    address_snapshot: { locality?: string } | null;
    customers: { full_name: string } | null;
    outlets: { name: string } | null;
  }>;
}
