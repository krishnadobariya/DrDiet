import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type DbOrderStatus =
  | "scheduled"
  | "confirmed"
  | "locked"
  | "in_preparation"
  | "prepared"
  | "dispatched"
  | "delivered"
  | "skipped"
  | "cancelled"
  | "failed_delivery";

export interface RawMealOrderRow {
  id: string;
  subscription_id: string;
  customer_id: string;
  outlet_id: string;
  service_date: string;
  meal_slot: "breakfast" | "lunch" | "dinner" | "snack";
  dispatch_time: string;
  cutoff_at: string;
  status: DbOrderStatus;
  address_snapshot: Record<string, unknown>;
  customers: {
    id: string;
    full_name: string;
    phone: string | null;
  } | null;
  outlets: {
    id: string;
    name: string;
  } | null;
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
}

export async function listMealOrdersRaw(params: {
  serviceDate: string;
  outletId: string | null;
}) {
  const supabase = createSupabaseAdminClient();

  let query = supabase
    .from("meal_orders")
    .select(
      `
      id,
      subscription_id,
      customer_id,
      outlet_id,
      service_date,
      meal_slot,
      dispatch_time,
      cutoff_at,
      status,
      address_snapshot,
      customers ( id, full_name, phone ),
      outlets ( id, name ),
      meal_selections ( meal_id, meal_snapshot, allergen_snapshot )
    `,
    )
    .eq("service_date", params.serviceDate)
    .not("status", "in", "(cancelled,skipped)")
    .order("dispatch_time", { ascending: true });

  if (params.outletId) {
    query = query.eq("outlet_id", params.outletId);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch daily orders: ${error.message}`);
  }

  return (data ?? []) as unknown as RawMealOrderRow[];
}

const VALID_TRANSITIONS: Record<DbOrderStatus, DbOrderStatus[]> = {
  scheduled: ["confirmed", "locked", "in_preparation"],
  confirmed: ["locked", "in_preparation"],
  locked: ["in_preparation"],
  in_preparation: ["prepared"],
  prepared: ["dispatched"],
  dispatched: [],
  delivered: [],
  skipped: [],
  cancelled: [],
  failed_delivery: ["dispatched"],
};

export async function transitionOrderStatusInDb(params: {
  orderId: string;
  nextStatus: DbOrderStatus;
  actorId: string | null;
}) {
  const supabase = createSupabaseAdminClient();

  const { data: existing, error: fetchErr } = await supabase
    .from("meal_orders")
    .select("*")
    .eq("id", params.orderId)
    .single();

  if (fetchErr || !existing) {
    throw new Error("Order not found");
  }

  const currentStatus = (existing as { status: DbOrderStatus }).status;
  const allowed = VALID_TRANSITIONS[currentStatus] ?? [];
  if (!allowed.includes(params.nextStatus)) {
    throw new Error(`Invalid status transition from ${currentStatus} to ${params.nextStatus}`);
  }

  const { data: updated, error: updateErr } = await supabase
    .from("meal_orders")
    .update({
      status: params.nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.orderId)
    .eq("status", currentStatus)
    .select("*")
    .single();

  if (updateErr || !updated) {
    throw new Error(updateErr?.message ?? "Failed to update order status");
  }

  await Promise.all([
    supabase.from("order_status_events").insert({
      meal_order_id: params.orderId,
      from_status: currentStatus,
      to_status: params.nextStatus,
      actor_id: params.actorId,
      note: `Admin updated status to ${params.nextStatus}`,
    }),
    supabase.from("audit_logs").insert({
      actor_id: params.actorId,
      actor_role: "admin",
      action: "order.status_transition",
      entity_type: "meal_order",
      entity_id: params.orderId,
      reason: `Transitioned from ${currentStatus} to ${params.nextStatus}`,
      before_state: { status: currentStatus },
      after_state: { status: params.nextStatus },
    }),
  ]);

  return updated;
}
