import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function fetchSettingsPageRaw() {
  const supabase = createSupabaseAdminClient();

  const [auditRes, settingsRes, outletsRes, staffRes] = await Promise.all([
    supabase
      .from("audit_logs")
      .select("id, actor_id, actor_role, action, entity_type, entity_id, reason, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("business_settings")
      .select("key, value")
      .in("key", ["business_rules_config", "notification_templates", "pricing_config", "menu_schedule_config"]),
    supabase
      .from("outlets")
      .select("id, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("staff_users")
      .select("id, full_name, email, is_active, staff_outlet_assignments ( role_code, outlet_id )")
      .order("full_name", { ascending: true }),
  ]);

  if (auditRes.error) throw new Error(auditRes.error.message);
  if (settingsRes.error) throw new Error(settingsRes.error.message);
  if (outletsRes.error) throw new Error(outletsRes.error.message);
  if (staffRes.error) throw new Error(staffRes.error.message);

  return {
    auditLogs: (auditRes.data ?? []) as Array<{
      id: string;
      actor_id: string | null;
      actor_role: string;
      action: string;
      entity_type: string;
      entity_id: string;
      reason: string | null;
      created_at: string;
    }>,
    settings: (settingsRes.data ?? []) as Array<{
      key: string;
      value: Record<string, unknown>;
    }>,
    outlets: (outletsRes.data ?? []) as Array<{ id: string; name: string }>,
    staffUsers: (staffRes.data ?? []) as unknown as Array<{
      id: string;
      full_name: string;
      email: string;
      is_active: boolean;
      staff_outlet_assignments: Array<{ role_code: string; outlet_id: string | null }>;
    }>,
  };
}

export async function saveBusinessRulesInDb(params: {
  cutoffText: string;
  cancellationFeePaise: number;
  gstPercent: number;
  deliveryDays: string;
  pauseLimit: string;
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const value = {
    cutoffText: params.cutoffText,
    cancellationFeePaise: params.cancellationFeePaise,
    gstPercent: params.gstPercent,
    deliveryDays: params.deliveryDays,
    pauseLimit: params.pauseLimit,
  };

  const { error } = await supabase.from("business_settings").upsert(
    {
      key: "business_rules_config",
      value,
      is_demo: false,
      description: "Global operational business rules",
      updated_by: params.adminId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );
  if (error) throw new Error(error.message);

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "settings.update_business_rules",
    entity_type: "business_settings",
    entity_id: "business_rules_config",
    reason: params.reason,
    before_state: null,
    after_state: value,
  });

  return value;
}

export async function saveNotificationTemplatesInDb(params: {
  templates: Array<{ id: string; name: string; channel: string }>;
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("business_settings").upsert(
    {
      key: "notification_templates",
      value: { templates: params.templates },
      is_demo: false,
      description: "Customer notification channel configuration",
      updated_by: params.adminId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );
  if (error) throw new Error(error.message);

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "settings.update_notifications",
    entity_type: "business_settings",
    entity_id: "notification_templates",
    reason: params.reason,
    before_state: null,
    after_state: { templates: params.templates },
  });
}

export async function fetchOutletsPageRaw() {
  const supabase = createSupabaseAdminClient();
  const [outletsRes, zonesRes, dispatchRes] = await Promise.all([
    supabase
      .from("outlets")
      .select("id, code, name, address, city, state, pin_code, phone, is_active, created_at")
      .order("name", { ascending: true }),
    supabase
      .from("service_zones")
      .select("id, outlet_id, locality, pin_code, is_serviceable")
      .order("locality", { ascending: true }),
    supabase
      .from("dispatch_schedules")
      .select("id, outlet_id, meal_slot, dispatch_time_local, is_active"),
  ]);

  if (outletsRes.error) throw new Error(outletsRes.error.message);
  if (zonesRes.error) throw new Error(zonesRes.error.message);
  if (dispatchRes.error) throw new Error(dispatchRes.error.message);

  return {
    outlets: (outletsRes.data ?? []) as Array<{
      id: string;
      code: string;
      name: string;
      address: string;
      city: string;
      state: string;
      pin_code: string;
      phone: string;
      is_active: boolean;
    }>,
    zones: (zonesRes.data ?? []) as Array<{
      id: string;
      outlet_id: string;
      locality: string;
      pin_code: string;
      is_serviceable: boolean;
    }>,
    dispatches: (dispatchRes.data ?? []) as Array<{
      id: string;
      outlet_id: string;
      meal_slot: string;
      dispatch_time_local: string;
    }>,
  };
}

export async function createOutletInDb(params: {
  name: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  phone: string;
  lunchDispatch: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const codeSlug = params.name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 12);
  const code = `${codeSlug || "OUTLET"}-${Date.now().toString(36).toUpperCase().slice(-4)}`;

  const { data: created, error } = await supabase
    .from("outlets")
    .insert({
      code,
      name: params.name.trim(),
      address: params.address.trim() || params.name.trim(),
      city: params.city.trim() || "Bangalore",
      state: params.state.trim() || "Karnataka",
      pin_code: params.pinCode.trim() || "560001",
      phone: params.phone.trim() || "+91 80000 00000",
      is_active: true,
    })
    .select("*")
    .single();

  if (error || !created) throw new Error(error?.message ?? "Failed to create outlet");

  const outletId = (created as { id: string }).id;
  if (/^\d{2}:\d{2}/.test(params.lunchDispatch)) {
    await supabase.from("dispatch_schedules").insert({
      outlet_id: outletId,
      meal_slot: "lunch",
      dispatch_time_local: `${params.lunchDispatch.slice(0, 5)}:00`,
      is_active: true,
    });
  }

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "outlet.create",
    entity_type: "outlet",
    entity_id: outletId,
    reason: `Created outlet ${params.name.trim()}`,
    before_state: null,
    after_state: created,
  });

  return created;
}

export async function updateOutletInDb(params: {
  id: string;
  name: string;
  phone: string;
  address: string;
  breakfastDispatch: string;
  lunchDispatch: string;
  isActive: boolean;
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("outlets")
    .select("*")
    .eq("id", params.id)
    .single();

  if (fetchErr || !existing) throw new Error("Outlet not found");

  const { data: updated, error: updateErr } = await supabase
    .from("outlets")
    .update({
      name: params.name.trim(),
      phone: params.phone.trim(),
      address: params.address.trim(),
      is_active: params.isActive,
    })
    .eq("id", params.id)
    .select("*")
    .single();

  if (updateErr || !updated) throw new Error(updateErr?.message ?? "Failed to update outlet");

  for (const [slot, time] of [
    ["breakfast", params.breakfastDispatch],
    ["lunch", params.lunchDispatch],
  ] as const) {
    if (/^\d{2}:\d{2}/.test(time)) {
      await supabase.from("dispatch_schedules").upsert(
        {
          outlet_id: params.id,
          meal_slot: slot,
          dispatch_time_local: `${time.slice(0, 5)}:00`,
          is_active: true,
        },
        { onConflict: "outlet_id,meal_slot" },
      );
    }
  }

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "outlet.update",
    entity_type: "outlet",
    entity_id: params.id,
    reason: params.reason,
    before_state: existing,
    after_state: updated,
  });

  return updated;
}

export async function addPinToOutletInDb(params: {
  outletId: string;
  locality: string;
  pinCode: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("service_zones")
    .upsert(
      {
        outlet_id: params.outletId,
        locality: params.locality.trim(),
        pin_code: params.pinCode.trim(),
        is_serviceable: true,
      },
      { onConflict: "outlet_id,pin_code" },
    )
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message ?? "Failed to add PIN code");

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "service_zone.add",
    entity_type: "service_zone",
    entity_id: (data as { id: string }).id,
    reason: `Added PIN ${params.pinCode} (${params.locality})`,
    before_state: null,
    after_state: data,
  });

  return data;
}
