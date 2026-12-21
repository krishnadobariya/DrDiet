import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function fetchKitchenDataRaw(params: {
  serviceDate: string;
  outletId: string | null;
}) {
  const supabase = createSupabaseAdminClient();

  let ordersQuery = supabase
    .from("meal_orders")
    .select(
      `
      id,
      customer_id,
      outlet_id,
      service_date,
      meal_slot,
      status,
      cutoff_at,
      customers ( id, full_name ),
      outlets ( id, name ),
      meal_selections ( meal_id, meal_snapshot, allergen_snapshot )
    `,
    )
    .eq("service_date", params.serviceDate)
    .not("status", "in", "(cancelled,skipped)");

  if (params.outletId) {
    ordersQuery = ordersQuery.eq("outlet_id", params.outletId);
  }

  let dispatchQuery = supabase
    .from("dispatch_schedules")
    .select("meal_slot, dispatch_time_local, is_active")
    .eq("is_active", true);
  if (params.outletId) {
    dispatchQuery = dispatchQuery.eq("outlet_id", params.outletId);
  }

  let unavailQuery = supabase
    .from("meal_availability")
    .select("meal_id, service_date, meals ( name )")
    .eq("is_available", false)
    .eq("service_date", params.serviceDate);
  if (params.outletId) {
    unavailQuery = unavailQuery.eq("outlet_id", params.outletId);
  }

  const [ordersRes, dispatchRes, unavailRes] = await Promise.all([
    ordersQuery,
    dispatchQuery,
    unavailQuery,
  ]);

  if (ordersRes.error) throw new Error(ordersRes.error.message);
  if (dispatchRes.error) throw new Error(dispatchRes.error.message);
  if (unavailRes.error) throw new Error(unavailRes.error.message);

  return {
    orders: (ordersRes.data ?? []) as unknown as Array<{
      id: string;
      customer_id: string;
      outlet_id: string;
      service_date: string;
      meal_slot: "breakfast" | "lunch" | "dinner" | "snack";
      status: string;
      cutoff_at: string;
      customers: { id: string; full_name: string } | null;
      outlets: { id: string; name: string } | null;
      meal_selections:
        | {
            meal_id: string;
            meal_snapshot: { name?: string } | null;
            allergen_snapshot: string[] | null;
          }
        | Array<{
            meal_id: string;
            meal_snapshot: { name?: string } | null;
            allergen_snapshot: string[] | null;
          }>
        | null;
    }>,
    dispatches: (dispatchRes.data ?? []) as Array<{
      meal_slot: string;
      dispatch_time_local: string;
      is_active: boolean;
    }>,
    unavailableMeals: (unavailRes.data ?? []) as unknown as Array<{
      meal_id: string;
      service_date: string | null;
      meals: { name: string } | null;
    }>,
  };
}

export async function markKitchenMealReadyInDb(params: {
  orderIds: string[];
  mealName: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  if (params.orderIds.length === 0) return { updatedCount: 0 };

  const { data: updated, error } = await supabase
    .from("meal_orders")
    .update({ status: "prepared", updated_at: new Date().toISOString() })
    .in("id", params.orderIds)
    .in("status", ["scheduled", "confirmed", "locked", "in_preparation"])
    .select("id");

  if (error) throw new Error(error.message);

  const updatedIds = (updated ?? []).map((u) => (u as { id: string }).id);
  if (updatedIds.length > 0) {
    await Promise.all([
      supabase.from("order_status_events").insert(
        updatedIds.map((oid) => ({
          meal_order_id: oid,
          from_status: "in_preparation",
          to_status: "prepared",
          actor_id: params.adminId,
          note: `Kitchen marked ${params.mealName} ready`,
        })),
      ),
      supabase.from("audit_logs").insert({
        actor_id: params.adminId,
        actor_role: "admin",
        action: "kitchen.mark_ready",
        entity_type: "meal_order",
        entity_id: updatedIds[0]!,
        reason: `Marked ${updatedIds.length} orders of ${params.mealName} as prepared`,
        before_state: null,
        after_state: { count: updatedIds.length, mealName: params.mealName },
      }),
    ]);
  }

  return { updatedCount: updatedIds.length };
}
