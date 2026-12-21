import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

function mapOrderStatusToGroupStatus(orderStatus: string): string {
  switch (orderStatus) {
    case "delivered":
      return "delivered";
    case "dispatched":
      return "in_transit";
    case "prepared":
      return "ready";
    case "failed_delivery":
      return "failed";
    default:
      return "pending";
  }
}

async function ensureDeliveryGroupsForDate(params: {
  serviceDate: string;
  outletId: string | null;
}) {
  const supabase = createSupabaseAdminClient();

  let orderQuery = supabase
    .from("meal_orders")
    .select(
      "id, customer_id, outlet_id, service_date, meal_slot, delivery_preference, status, address_snapshot",
    )
    .eq("service_date", params.serviceDate)
    .in("status", [
      "scheduled",
      "confirmed",
      "locked",
      "in_preparation",
      "prepared",
      "dispatched",
      "delivered",
      "failed_delivery",
    ]);

  if (params.outletId) {
    orderQuery = orderQuery.eq("outlet_id", params.outletId);
  }

  const { data: orders } = await orderQuery;
  if (!orders || orders.length === 0) return;

  const orderIds = orders.map((o) => o.id as string);
  const { data: existingItems } = await supabase
    .from("delivery_group_items")
    .select("meal_order_id")
    .in("meal_order_id", orderIds);

  const groupedOrderIds = new Set(
    (existingItems ?? []).map((i) => (i as { meal_order_id: string }).meal_order_id),
  );

  for (const o of orders) {
    const orderId = o.id as string;
    if (groupedOrderIds.has(orderId)) continue;

    const mode = o.delivery_preference === "consolidated" ? "consolidated" : "separate";
    const slot = mode === "consolidated" ? "consolidated" : (o.meal_slot as string);
    const groupKey =
      mode === "consolidated"
        ? `${o.customer_id as string}:${o.service_date as string}:consolidated`
        : `${o.customer_id as string}:${o.service_date as string}:${o.meal_slot as string}:${orderId}`;

    const { data: group, error: gErr } = await supabase
      .from("delivery_groups")
      .upsert(
        {
          customer_id: o.customer_id,
          outlet_id: o.outlet_id,
          service_date: o.service_date,
          dispatch_slot: slot,
          delivery_mode: mode,
          group_key: groupKey,
          status: mapOrderStatusToGroupStatus(o.status as string),
          pickup_snapshot: { outletId: o.outlet_id },
          drop_snapshot: (o.address_snapshot as Record<string, unknown>) ?? {},
        },
        { onConflict: "group_key" },
      )
      .select("id")
      .single();

    if (!gErr && group) {
      await supabase
        .from("delivery_group_items")
        .upsert(
          {
            delivery_group_id: (group as { id: string }).id,
            meal_order_id: orderId,
          },
          { onConflict: "meal_order_id", ignoreDuplicates: true },
        );
    }
  }
}

export async function listDeliveryGroupsRaw(params: {
  serviceDate: string;
  outletId: string | null;
}) {
  await ensureDeliveryGroupsForDate(params);
  const supabase = createSupabaseAdminClient();

  let query = supabase
    .from("delivery_groups")
    .select(
      `
      id,
      customer_id,
      outlet_id,
      service_date,
      dispatch_slot,
      delivery_mode,
      status,
      drop_snapshot,
      created_at,
      customers ( id, full_name, phone ),
      outlets ( id, name ),
      delivery_group_items ( meal_order_id ),
      delivery_bookings ( id, provider, provider_booking_id, carrier_name, rider_name, rider_phone, status, created_at )
    `,
    )
    .eq("service_date", params.serviceDate)
    .order("created_at", { ascending: false });

  if (params.outletId) {
    query = query.eq("outlet_id", params.outletId);
  }

  const { data: groups, error } = await query;
  if (error) throw new Error(`Failed to fetch delivery groups: ${error.message}`);

  const typedGroups = (groups ?? []) as unknown as Array<{
    id: string;
    customer_id: string;
    outlet_id: string;
    service_date: string;
    dispatch_slot: string;
    delivery_mode: "separate" | "consolidated";
    status: string;
    drop_snapshot: { locality?: string } | null;
    created_at: string;
    customers: { id: string; full_name: string; phone: string | null } | null;
    outlets: { id: string; name: string } | null;
    delivery_group_items: Array<{ meal_order_id: string }>;
    delivery_bookings: Array<{
      id: string;
      provider: string;
      provider_booking_id: string | null;
      carrier_name: string | null;
      rider_name: string | null;
      rider_phone: string | null;
      status: string;
      created_at: string;
    }>;
  }>;

  const bookingIds = typedGroups.flatMap((g) => g.delivery_bookings.map((b) => b.id));
  const orderIds = typedGroups.flatMap((g) => g.delivery_group_items.map((i) => i.meal_order_id));

  const [eventsRes, ticketsRes] = await Promise.all([
    bookingIds.length > 0
      ? supabase
          .from("delivery_events")
          .select("delivery_booking_id, event_type, mapped_status, event_time")
          .in("delivery_booking_id", bookingIds)
          .order("event_time", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    orderIds.length > 0
      ? supabase
          .from("support_tickets")
          .select("id, meal_order_id, status")
          .in("meal_order_id", orderIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (eventsRes.error) throw new Error(eventsRes.error.message);
  if (ticketsRes.error) throw new Error(ticketsRes.error.message);

  return {
    groups: typedGroups,
    events: (eventsRes.data ?? []) as Array<{
      delivery_booking_id: string;
      event_type: string;
      mapped_status: string;
      event_time: string;
    }>,
    tickets: (ticketsRes.data ?? []) as Array<{
      id: string;
      meal_order_id: string | null;
      status: string;
    }>,
  };
}

export async function bookDeliveryGroupInDb(params: {
  groupId: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();

  const { data: group, error: gErr } = await supabase
    .from("delivery_groups")
    .select("*, delivery_group_items(meal_order_id)")
    .eq("id", params.groupId)
    .single();

  if (gErr || !group) throw new Error("Delivery group not found");

  const refCode = `demo-${Math.floor(1000 + Math.random() * 9000)}`;
  const idempotencyKey = `book_${params.groupId}_${Date.now()}`;

  const { data: booking, error: bErr } = await supabase
    .from("delivery_bookings")
    .insert({
      delivery_group_id: params.groupId,
      provider: "mock_pidge",
      idempotency_key: idempotencyKey,
      provider_booking_id: refCode,
      provider_status: "booked",
      carrier_name: "Pidge (DEMO)",
      rider_name: "Demo Rider",
      rider_phone: "+91 90000 00000",
      status: "confirmed",
    })
    .select("*")
    .single();

  if (bErr || !booking) throw new Error(bErr?.message ?? "Failed to create booking");

  await supabase.from("delivery_events").insert({
    delivery_booking_id: (booking as { id: string }).id,
    provider_event_id: `evt_${Date.now()}`,
    event_type: "booking.confirmed",
    mapped_status: "in_transit",
    payload: { provider: "mock_pidge", booking_ref: refCode },
  });

  await supabase
    .from("delivery_groups")
    .update({ status: "in_transit" })
    .eq("id", params.groupId);

  const items = ((group as { delivery_group_items?: Array<{ meal_order_id: string }> })
    .delivery_group_items ?? []) as Array<{ meal_order_id: string }>;
  if (items.length > 0) {
    await supabase
      .from("meal_orders")
      .update({ status: "dispatched", updated_at: new Date().toISOString() })
      .in(
        "id",
        items.map((i) => i.meal_order_id),
      );
  }

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "delivery.book",
    entity_type: "delivery_group",
    entity_id: params.groupId,
    reason: `Booked via mock_pidge (${refCode})`,
    before_state: { status: (group as { status: string }).status },
    after_state: { status: "in_transit", booking_ref: refCode },
  });

  return booking;
}

export async function recordManualDeliveryInDb(params: {
  groupId: string;
  carrier: string;
  carrierRef: string;
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();

  const { data: group, error: gErr } = await supabase
    .from("delivery_groups")
    .select("*, delivery_group_items(meal_order_id)")
    .eq("id", params.groupId)
    .single();

  if (gErr || !group) throw new Error("Delivery group not found");

  const { data: booking, error: bErr } = await supabase
    .from("delivery_bookings")
    .insert({
      delivery_group_id: params.groupId,
      provider: "manual",
      idempotency_key: `manual_${params.groupId}_${Date.now()}`,
      provider_booking_id: params.carrierRef.trim(),
      provider_status: "delivered",
      carrier_name: params.carrier.trim(),
      status: "confirmed",
    })
    .select("*")
    .single();

  if (bErr || !booking) throw new Error(bErr?.message ?? "Failed to record manual delivery");

  await supabase
    .from("delivery_groups")
    .update({ status: "delivered" })
    .eq("id", params.groupId);

  const items = ((group as { delivery_group_items?: Array<{ meal_order_id: string }> })
    .delivery_group_items ?? []) as Array<{ meal_order_id: string }>;
  if (items.length > 0) {
    await supabase
      .from("meal_orders")
      .update({ status: "delivered", updated_at: new Date().toISOString() })
      .in(
        "id",
        items.map((i) => i.meal_order_id),
      );
  }

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "delivery.manual_delivered",
    entity_type: "delivery_group",
    entity_id: params.groupId,
    reason: params.reason,
    before_state: { status: (group as { status: string }).status },
    after_state: {
      status: "delivered",
      carrier: params.carrier.trim(),
      carrierRef: params.carrierRef.trim(),
    },
  });

  return booking;
}
