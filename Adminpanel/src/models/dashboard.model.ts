import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface OutletOption {
  id: string;
  code: string;
  name: string;
}

export interface DashboardQueryParams {
  outletId: string | null;
  todayIst: string;
  tomorrowIst: string;
  next7DaysIst: string;
  monthStartIso: string;
  last7DaysIso: string;
}

export interface MealOrderSummaryRow {
  meal_slot: string;
  status: string;
  outlet_id: string;
}

export interface PaymentWithPlanRow {
  amount_paise: number;
  subscription_id: string;
}

export async function listActiveOutlets(): Promise<OutletOption[]> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("outlets")
    .select("id, code, name")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch outlets: ${error.message}`);
  }
  return (data ?? []) as OutletOption[];
}

export async function fetchPendingCancellationsCount(outletId: string | null): Promise<number> {
  const supabase = createSupabaseAdminClient();
  if (!outletId) {
    const { count, error } = await supabase
      .from("cancellation_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending_admin_approval");
    if (error) throw new Error(`Failed to count cancellations: ${error.message}`);
    return count ?? 0;
  }

  const { data, error } = await supabase
    .from("cancellation_requests")
    .select("id, subscriptions!inner(outlet_id)")
    .eq("status", "pending_admin_approval")
    .eq("subscriptions.outlet_id", outletId);

  if (error) throw new Error(`Failed to count outlet cancellations: ${error.message}`);
  return data?.length ?? 0;
}

export async function fetchDashboardMetricsRaw(params: DashboardQueryParams) {
  const supabase = createSupabaseAdminClient();
  const { outletId, todayIst, tomorrowIst, next7DaysIst, monthStartIso, last7DaysIso } = params;

  // 1. Customers (total & new this month)
  const totalCustomersQuery = supabase
    .from("customers")
    .select("id", { count: "exact", head: true });
  const newCustomersQuery = supabase
    .from("customers")
    .select("id", { count: "exact", head: true })
    .gte("created_at", monthStartIso);

  // 2. Subscriptions (active, new in 7d, expiring in 7d)
  let activeSubsQuery = supabase
    .from("subscriptions")
    .select("id", { count: "exact", head: true })
    .eq("status", "active");
  if (outletId) activeSubsQuery = activeSubsQuery.eq("outlet_id", outletId);

  let newSubsQuery = supabase
    .from("subscriptions")
    .select("id", { count: "exact", head: true })
    .neq("status", "pending_payment")
    .gte("created_at", last7DaysIso);
  if (outletId) newSubsQuery = newSubsQuery.eq("outlet_id", outletId);

  let expiringSubsQuery = supabase
    .from("subscriptions")
    .select("id", { count: "exact", head: true })
    .eq("status", "active")
    .gte("end_date", todayIst)
    .lte("end_date", next7DaysIst);
  if (outletId) expiringSubsQuery = expiringSubsQuery.eq("outlet_id", outletId);

  // 3. Renewals (succeeded in last 7 days)
  const renewalsQuery = outletId
    ? supabase
        .from("subscription_renewals")
        .select("id, subscriptions!inner(outlet_id)")
        .eq("status", "succeeded")
        .gte("created_at", last7DaysIso)
        .eq("subscriptions.outlet_id", outletId)
    : supabase
        .from("subscription_renewals")
        .select("id", { count: "exact", head: true })
        .eq("status", "succeeded")
        .gte("created_at", last7DaysIso);

  // 4. Failed payments (last 7 days)
  const failedPaymentsQuery = supabase
    .from("payment_attempts")
    .select("id", { count: "exact", head: true })
    .eq("status", "failed")
    .gte("created_at", last7DaysIso);

  // 5. Wallet credits issued this month
  const walletCreditsQuery = supabase
    .from("wallet_transactions")
    .select("amount_paise")
    .eq("direction", "credit")
    .gte("created_at", monthStartIso);

  // 6. Payments this month (joined with subscriptions & plans for revenue & revenue by plan)
  let monthPaymentsQuery = supabase
    .from("payments")
    .select(
      "amount_paise, subscription_id, subscriptions!inner(outlet_id, plan_id, subscription_plans(name))",
    )
    .gte("paid_at", monthStartIso);
  if (outletId) {
    monthPaymentsQuery = monthPaymentsQuery.eq("subscriptions.outlet_id", outletId);
  }

  // 7. Today's orders & tomorrow's orders
  let todayOrdersQuery = supabase
    .from("meal_orders")
    .select("meal_slot, status, outlet_id")
    .eq("service_date", todayIst);
  if (outletId) todayOrdersQuery = todayOrdersQuery.eq("outlet_id", outletId);

  let upcomingOrdersQuery = supabase
    .from("meal_orders")
    .select("id", { count: "exact", head: true })
    .eq("service_date", tomorrowIst)
    .not("status", "in", "(cancelled,skipped)");
  if (outletId) upcomingOrdersQuery = upcomingOrdersQuery.eq("outlet_id", outletId);

  const [
    totalCustomersRes,
    newCustomersRes,
    activeSubsRes,
    newSubsRes,
    expiringSubsRes,
    renewalsRes,
    pendingCancellationsCount,
    failedPaymentsRes,
    walletCreditsRes,
    monthPaymentsRes,
    todayOrdersRes,
    upcomingOrdersRes,
    outlets,
  ] = await Promise.all([
    totalCustomersQuery,
    newCustomersQuery,
    activeSubsQuery,
    newSubsQuery,
    expiringSubsQuery,
    renewalsQuery,
    fetchPendingCancellationsCount(outletId),
    failedPaymentsQuery,
    walletCreditsQuery,
    monthPaymentsQuery,
    todayOrdersQuery,
    upcomingOrdersQuery,
    listActiveOutlets(),
  ]);

  if (totalCustomersRes.error) throw new Error(totalCustomersRes.error.message);
  if (newCustomersRes.error) throw new Error(newCustomersRes.error.message);
  if (activeSubsRes.error) throw new Error(activeSubsRes.error.message);
  if (newSubsRes.error) throw new Error(newSubsRes.error.message);
  if (expiringSubsRes.error) throw new Error(expiringSubsRes.error.message);
  if (renewalsRes.error) throw new Error(renewalsRes.error.message);
  if (failedPaymentsRes.error) throw new Error(failedPaymentsRes.error.message);
  if (walletCreditsRes.error) throw new Error(walletCreditsRes.error.message);
  if (monthPaymentsRes.error) throw new Error(monthPaymentsRes.error.message);
  if (todayOrdersRes.error) throw new Error(todayOrdersRes.error.message);
  if (upcomingOrdersRes.error) throw new Error(upcomingOrdersRes.error.message);

  const renewalsCount = outletId
    ? (renewalsRes.data?.length ?? 0)
    : (renewalsRes.count ?? 0);

  return {
    totalCustomers: totalCustomersRes.count ?? 0,
    newCustomersThisMonth: newCustomersRes.count ?? 0,
    activeSubscriptions: activeSubsRes.count ?? 0,
    newSubscriptions7d: newSubsRes.count ?? 0,
    expiringSubscriptions7d: expiringSubsRes.count ?? 0,
    renewals7d: renewalsCount,
    pendingCancellations: pendingCancellationsCount,
    failedPayments7d: failedPaymentsRes.count ?? 0,
    walletCreditRows: (walletCreditsRes.data ?? []) as Array<{ amount_paise: number }>,
    monthPaymentRows: (monthPaymentsRes.data ?? []) as unknown as Array<{
      amount_paise: number;
      subscriptions: {
        outlet_id: string;
        plan_id: string | null;
        subscription_plans: { name: string } | null;
      } | null;
    }>,
    todayOrderRows: (todayOrdersRes.data ?? []) as MealOrderSummaryRow[],
    upcomingOrdersCount: upcomingOrdersRes.count ?? 0,
    outlets,
  };
}
