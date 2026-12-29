import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  canTransitionGroupStatus,
  isTruthyUengageStatus,
  isUengageEnabled,
  mapUengageStatusCode,
  UengageDeliveryAdapter,
} from "@/integrations/delivery/uengageDelivery.adapter";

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
    .select(
      "*, delivery_group_items(meal_order_id), customers(full_name, phone), outlets(name, address_line1, city, pin_code), delivery_bookings(id, provider, provider_booking_id, status)"
    )
    .eq("id", params.groupId)
    .single();

  if (gErr || !group) throw new Error("Delivery group not found");

  const typedGroup = group as {
    id: string;
    status: string;
    customer_id: string;
    drop_snapshot?: {
      name?: string;
      phone?: string;
      line1?: string;
      locality?: string;
      city?: string;
      pin_code?: string;
      latitude?: string | number;
      longitude?: string | number;
    } | null;
    customers?: { full_name?: string | null; phone?: string | null } | null;
    outlets?: {
      name?: string | null;
      address_line1?: string | null;
      city?: string | null;
      pin_code?: string | null;
    } | null;
    delivery_group_items?: Array<{ meal_order_id: string }>;
    delivery_bookings?: Array<{
      id: string;
      provider: string;
      provider_booking_id: string | null;
      status: string;
    }>;
  };

  const items = typedGroup.delivery_group_items ?? [];
  const idempotencyKey = `book_${params.groupId}_${Date.now()}`;

  if (isUengageEnabled()) {
    // Reconcile any existing pending/reconciling uEngage booking before creating a new one
    const existingPending = (typedGroup.delivery_bookings ?? []).find(
      (b) =>
        b.provider === "uengage" &&
        b.provider_booking_id &&
        (b.status === "pending" || b.status === "reconciling")
    );
    if (existingPending?.provider_booking_id) {
      const tracked = await UengageDeliveryAdapter.trackTaskStatus(existingPending.provider_booking_id);
      if (isTruthyUengageStatus(tracked.status)) {
        const mapped = mapUengageStatusCode(tracked.Status_code ?? tracked.status_code);
        await supabase
          .from("delivery_bookings")
          .update({
            status: "confirmed",
            provider_status: tracked.Status_code ?? tracked.status_code ?? "ACCEPTED",
            updated_at: new Date().toISOString(),
          })
          .eq("id", existingPending.id);
        if (canTransitionGroupStatus(typedGroup.status, mapped.groupStatus)) {
          await supabase
            .from("delivery_groups")
            .update({ status: mapped.groupStatus })
            .eq("id", typedGroup.id);
        }
        return existingPending;
      }
    }

    const drop = typedGroup.drop_snapshot ?? {};
    const pickupAddress = [
      typedGroup.outlets?.address_line1,
      typedGroup.outlets?.city,
      typedGroup.outlets?.pin_code,
    ]
      .filter(Boolean)
      .join(", ");
    const dropAddress = [drop.line1, drop.locality, drop.city, drop.pin_code]
      .filter(Boolean)
      .join(", ");

    const uengageRes = await UengageDeliveryAdapter.createTask({
      vendorOrderId: typedGroup.id.slice(0, 12),
      customerOrderId: items[0]?.meal_order_id.slice(0, 12) ?? typedGroup.id.slice(0, 12),
      orderTotalInr: "0",
      paid: true,
      pickup: {
        name: typedGroup.outlets?.name ?? "Dr. Diet Kitchen",
        contact_number: "9999999999",
        address: pickupAddress || "Dr. Diet Kitchen",
        city: typedGroup.outlets?.city ?? "Gurugram",
        latitude: "28.4595",
        longitude: "77.0266",
      },
      drop: {
        name: drop.name ?? typedGroup.customers?.full_name ?? "Customer",
        contact_number: (drop.phone ?? typedGroup.customers?.phone ?? "9999999999").replace(/\D/g, "").slice(-10) || "9999999999",
        address: dropAddress || "Customer Address",
        city: drop.city ?? typedGroup.outlets?.city ?? "Gurugram",
        latitude: String(drop.latitude ?? "28.4595"),
        longitude: String(drop.longitude ?? "77.0266"),
      },
      items: items.map((item, idx) => ({
        id: item.meal_order_id.slice(0, 8),
        name: `Dr. Diet Meal ${idx + 1}`,
        quantity: 1,
        price: 0,
      })),
    });

    const taskAccepted = isTruthyUengageStatus(uengageRes.status) && Boolean(uengageRes.taskId);
    const providerBookingId = uengageRes.taskId ?? `uengage_failed_${Date.now()}`;
    const providerStatus = uengageRes.Status_code ?? uengageRes.status_code ?? (taskAccepted ? "ACCEPTED" : "CANCELLED");

    const { data: booking, error: bErr } = await supabase
      .from("delivery_bookings")
      .insert({
        delivery_group_id: params.groupId,
        provider: "uengage",
        idempotency_key: idempotencyKey,
        provider_booking_id: providerBookingId,
        provider_status: providerStatus,
        carrier_name: "uEngage Flash",
        status: taskAccepted ? "confirmed" : "failed",
        raw_response: uengageRes,
      })
      .select("*")
      .single();

    if (bErr || !booking) throw new Error(bErr?.message ?? "Failed to save uEngage booking");

    await supabase.from("delivery_events").insert({
      delivery_booking_id: (booking as { id: string }).id,
      provider_event_id: `uengage_create_${providerBookingId}_${Date.now()}`,
      event_type: taskAccepted ? "uengage.task_created" : "uengage.task_failed",
      mapped_status: taskAccepted ? "booked" : "failed",
      payload: uengageRes,
    });

    if (!taskAccepted) {
      await supabase.from("delivery_groups").update({ status: "failed" }).eq("id", params.groupId);
      throw new Error(uengageRes.message ?? "uEngage Flash could not create delivery task.");
    }

    await supabase.from("delivery_groups").update({ status: "booked" }).eq("id", params.groupId);

    if (items.length > 0) {
      await supabase
        .from("meal_orders")
        .update({ status: "dispatched", updated_at: new Date().toISOString() })
        .in("id", items.map((i) => i.meal_order_id));
    }

    await supabase.from("audit_logs").insert({
      actor_id: params.adminId,
      actor_role: "admin",
      action: "delivery.book",
      entity_type: "delivery_group",
      entity_id: params.groupId,
      reason: `Booked via uEngage Flash (${providerBookingId})`,
      before_state: { status: typedGroup.status },
      after_state: { status: "booked", booking_ref: providerBookingId },
    });

    return booking;
  }

  const refCode = `demo-${Math.floor(1000 + Math.random() * 9000)}`;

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
    before_state: { status: typedGroup.status },
    after_state: { status: "in_transit", booking_ref: refCode },
  });

  return booking;
}

export async function processUengageCallbackInDb(payload: {
  taskId: string;
  statusCode: string;
  message?: string;
  riderName?: string;
  riderContact?: string;
  rtoReason?: string;
  rawPayload: Record<string, unknown>;
}) {
  const supabase = createSupabaseAdminClient();

  const { data: booking } = await supabase
    .from("delivery_bookings")
    .select("id, delivery_group_id, provider_status")
    .eq("provider", "uengage")
    .eq("provider_booking_id", payload.taskId)
    .maybeSingle();

  if (!booking) {
    return { found: false as const };
  }

  const typedBooking = booking as {
    id: string;
    delivery_group_id: string;
    provider_status: string | null;
  };

  const { data: group } = await supabase
    .from("delivery_groups")
    .select("id, status, delivery_group_items(meal_order_id)")
    .eq("id", typedBooking.delivery_group_id)
    .single();

  if (!group) {
    return { found: false as const };
  }

  const typedGroup = group as {
    id: string;
    status: string;
    delivery_group_items?: Array<{ meal_order_id: string }>;
  };

  const mapped = mapUengageStatusCode(payload.statusCode);
  const eventId = `uengage_cb_${payload.taskId}_${payload.statusCode}_${Date.now()}`;

  await supabase.from("delivery_events").insert({
    delivery_booking_id: typedBooking.id,
    provider_event_id: eventId,
    event_type: `uengage.${payload.statusCode.toLowerCase()}`,
    mapped_status: mapped.groupStatus,
    payload: payload.rawPayload,
  });

  await supabase
    .from("delivery_bookings")
    .update({
      provider_status: payload.statusCode,
      ...(payload.riderName ? { rider_name: payload.riderName } : {}),
      ...(payload.riderContact ? { rider_phone: payload.riderContact } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", typedBooking.id);

  if (canTransitionGroupStatus(typedGroup.status, mapped.groupStatus)) {
    await supabase
      .from("delivery_groups")
      .update({ status: mapped.groupStatus })
      .eq("id", typedGroup.id);

    const orderIds = (typedGroup.delivery_group_items ?? []).map((i) => i.meal_order_id);
    if (orderIds.length > 0) {
      await supabase
        .from("meal_orders")
        .update({ status: mapped.orderStatus, updated_at: new Date().toISOString() })
        .in("id", orderIds);
    }
  }

  return { found: true as const, mappedStatus: mapped.groupStatus };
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
