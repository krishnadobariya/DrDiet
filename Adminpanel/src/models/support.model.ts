import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function listSupportDataRaw() {
  const supabase = createSupabaseAdminClient();

  const [ticketsRes, messagesRes, customersRes, staffRes, auditRes] = await Promise.all([
    supabase
      .from("support_tickets")
      .select(
        `
        id,
        customer_id,
        subscription_id,
        meal_order_id,
        category,
        priority,
        status,
        assigned_to,
        subject,
        created_at,
        updated_at,
        customers ( id, full_name ),
        meal_orders ( id, status ),
        subscriptions ( id, subscription_plans ( name ) )
      `,
      )
      .order("updated_at", { ascending: false }),
    supabase
      .from("support_messages")
      .select("id, ticket_id, sender_id, sender_role, is_internal_note, body, created_at")
      .order("created_at", { ascending: true }),
    supabase.from("customers").select("id, full_name").order("full_name", { ascending: true }),
    supabase.from("staff_users").select("id, full_name").eq("is_active", true),
    supabase
      .from("audit_logs")
      .select("entity_id, action, reason, created_at")
      .eq("entity_type", "support_ticket")
      .order("created_at", { ascending: false }),
  ]);

  if (ticketsRes.error) throw new Error(ticketsRes.error.message);
  if (messagesRes.error) throw new Error(messagesRes.error.message);
  if (customersRes.error) throw new Error(customersRes.error.message);
  if (staffRes.error) throw new Error(staffRes.error.message);
  if (auditRes.error) throw new Error(auditRes.error.message);

  return {
    tickets: (ticketsRes.data ?? []) as unknown as Array<{
      id: string;
      customer_id: string;
      subscription_id: string | null;
      meal_order_id: string | null;
      category: string;
      priority: "low" | "normal" | "high" | "urgent";
      status: string;
      assigned_to: string | null;
      subject: string;
      created_at: string;
      updated_at: string;
      customers: { id: string; full_name: string } | null;
      meal_orders: { id: string; status: string } | null;
      subscriptions: { id: string; subscription_plans: { name: string } | null } | null;
    }>,
    messages: (messagesRes.data ?? []) as Array<{
      id: string;
      ticket_id: string;
      sender_id: string;
      sender_role: string;
      is_internal_note: boolean;
      body: string;
      created_at: string;
    }>,
    customers: (customersRes.data ?? []) as Array<{ id: string; full_name: string }>,
    staffUsers: (staffRes.data ?? []) as Array<{ id: string; full_name: string }>,
    auditLogs: (auditRes.data ?? []) as Array<{
      entity_id: string;
      action: string;
      reason: string | null;
      created_at: string;
    }>,
  };
}

export async function createSupportTicketInDb(params: {
  customerId: string;
  category: string;
  priority: "low" | "normal" | "high" | "urgent";
  subject: string;
  initialMessage: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: ticket, error: tErr } = await supabase
    .from("support_tickets")
    .insert({
      customer_id: params.customerId,
      category: params.category,
      priority: params.priority,
      status: "open",
      assigned_to: params.adminId,
      subject: params.subject.trim(),
    })
    .select("*")
    .single();

  if (tErr || !ticket) throw new Error(tErr?.message ?? "Failed to create support ticket");

  const ticketId = (ticket as { id: string }).id;
  const senderId = params.adminId ?? params.customerId;

  if (params.initialMessage.trim()) {
    await supabase.from("support_messages").insert({
      ticket_id: ticketId,
      sender_id: senderId,
      sender_role: params.adminId ? "admin" : "customer",
      is_internal_note: false,
      body: params.initialMessage.trim(),
    });
  }

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "support.create_ticket",
    entity_type: "support_ticket",
    entity_id: ticketId,
    reason: `Ticket created: ${params.subject.trim()}`,
    before_state: null,
    after_state: ticket,
  });

  return ticket;
}

export async function sendSupportMessageInDb(params: {
  ticketId: string;
  body: string;
  isInternalNote: boolean;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: ticket, error: tErr } = await supabase
    .from("support_tickets")
    .select("id, customer_id, status")
    .eq("id", params.ticketId)
    .single();

  if (tErr || !ticket) throw new Error("Ticket not found");

  let senderId = params.adminId;
  if (!senderId) {
    const { data: firstStaff } = await supabase.from("staff_users").select("id").limit(1).maybeSingle();
    senderId = (firstStaff as { id: string } | null)?.id ?? (ticket as { customer_id: string }).customer_id;
  }

  const { data: msg, error: mErr } = await supabase
    .from("support_messages")
    .insert({
      ticket_id: params.ticketId,
      sender_id: senderId,
      sender_role: "admin",
      is_internal_note: params.isInternalNote,
      body: params.body.trim(),
    })
    .select("*")
    .single();

  if (mErr || !msg) throw new Error(mErr?.message ?? "Failed to send message");

  const nextStatus = params.isInternalNote
    ? (ticket as { status: string }).status
    : "waiting_on_customer";

  await supabase
    .from("support_tickets")
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq("id", params.ticketId);

  return msg;
}

export async function updateSupportTicketInDb(params: {
  ticketId: string;
  status: "open" | "waiting_on_customer" | "resolved";
  category: string;
  priority: "low" | "normal" | "high" | "urgent";
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("support_tickets")
    .select("*")
    .eq("id", params.ticketId)
    .single();

  if (fetchErr || !existing) throw new Error("Ticket not found");

  const { data: updated, error: updateErr } = await supabase
    .from("support_tickets")
    .update({
      status: params.status,
      category: params.category.trim(),
      priority: params.priority,
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.ticketId)
    .select("*")
    .single();

  if (updateErr || !updated) throw new Error(updateErr?.message ?? "Failed to update ticket");

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: params.status === "resolved" ? "support.resolve_ticket" : "support.update_ticket",
    entity_type: "support_ticket",
    entity_id: params.ticketId,
    reason: `Updated ticket status to ${params.status}`,
    before_state: existing,
    after_state: updated,
  });

  return updated;
}

export async function listReviewsRaw() {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("customer_reviews")
    .select(
      "id, rating, comment, moderation_status, created_at, meals ( name ), meal_orders ( id ), customers ( full_name )",
    )
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Array<{
    id: string;
    rating: number;
    comment: string | null;
    moderation_status: "pending" | "approved" | "rejected";
    created_at: string;
    meals: { name: string } | null;
    meal_orders: { id: string } | null;
    customers: { full_name: string } | null;
  }>;
}

export async function moderateReviewInDb(params: {
  reviewId: string;
  moderationStatus: "approved" | "rejected";
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("customer_reviews")
    .select("*")
    .eq("id", params.reviewId)
    .single();

  if (fetchErr || !existing) throw new Error("Review not found");

  const { data: updated, error: updateErr } = await supabase
    .from("customer_reviews")
    .update({ moderation_status: params.moderationStatus })
    .eq("id", params.reviewId)
    .select("*")
    .single();

  if (updateErr || !updated) throw new Error(updateErr?.message ?? "Failed to moderate review");

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "review.moderate",
    entity_type: "customer_review",
    entity_id: params.reviewId,
    reason: params.reason,
    before_state: existing,
    after_state: updated,
  });

  return updated;
}
