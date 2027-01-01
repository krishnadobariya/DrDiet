import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getIstDateString } from "@/lib/time";

export async function listCustomersRaw(outletId: string | null) {
  const supabase = createSupabaseAdminClient();
  const todayIst = getIstDateString();

  const [
    customersRes,
    profilesRes,
    prefsRes,
    allergensRes,
    restrictionsRes,
    addressesRes,
    subsRes,
    cancelsRes,
    ordersRes,
    paymentsRes,
    walletsRes,
    walletTxRes,
    ticketsRes,
    deletedSettingRes,
    outletsRes,
    zonesRes,
  ] = await Promise.all([
    supabase
      .from("customers")
      .select("id, full_name, email, phone, status, created_at, outlet_id, city")
      .neq("status", "deleted")
      .order("created_at", { ascending: false }),
    supabase
      .from("customer_profiles")
      .select("customer_id, spice_level, nutrition_goals ( name ), dietary_preferences ( name )"),
    supabase
      .from("customer_preferences")
      .select("customer_id, disliked_ingredients"),
    supabase
      .from("customer_allergens")
      .select("customer_id, allergens ( name )"),
    supabase
      .from("customer_ingredient_restrictions")
      .select("customer_id, restriction_type, ingredients ( name )"),
    supabase
      .from("addresses")
      .select("customer_id, line1, line2, locality, city, state, pin_code, is_default")
      .is("deleted_at", null),
    supabase
      .from("subscriptions")
      .select(
        "id, customer_id, outlet_id, status, total_meals_purchased, meals_remaining, created_at, outlets ( name ), subscription_plans ( name ), nutrition_goals ( name )",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("cancellation_requests")
      .select("id, customer_id, status, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("meal_orders")
      .select("customer_id, service_date, meal_slot, status")
      .gte("service_date", todayIst)
      .not("status", "in", "(cancelled,skipped)")
      .order("service_date", { ascending: true }),
    supabase
      .from("payments")
      .select("customer_id, amount_paise, paid_at")
      .order("paid_at", { ascending: false }),
    supabase.from("wallets").select("id, customer_id"),
    supabase.from("wallet_transactions").select("wallet_id, direction, amount_paise"),
    supabase
      .from("support_tickets")
      .select("id, customer_id, subject, status, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("business_settings")
      .select("value")
      .eq("key", "deleted_customer_ids")
      .maybeSingle(),
    supabase.from("outlets").select("id, name, city").eq("is_active", true),
    supabase.from("service_zones").select("pin_code, outlet_id"),
  ]);

  let customersData = customersRes.data as unknown as Array<{
    id: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    status: "active" | "suspended" | "inactive";
    created_at: string;
    outlet_id?: string | null;
    city?: string | null;
  }> | null;

  if (customersRes.error) {
    if (customersRes.error.message.includes("outlet_id") || customersRes.error.message.includes("city")) {
      const fb = await supabase
        .from("customers")
        .select("id, full_name, email, phone, status, created_at")
        .neq("status", "deleted")
        .order("created_at", { ascending: false });
      if (fb.error) throw new Error(fb.error.message);
      customersData = fb.data as typeof customersData;
    } else {
      throw new Error(customersRes.error.message);
    }
  }
  if (profilesRes.error) throw new Error(profilesRes.error.message);
  if (prefsRes.error) throw new Error(prefsRes.error.message);
  if (allergensRes.error) throw new Error(allergensRes.error.message);
  if (restrictionsRes.error) throw new Error(restrictionsRes.error.message);
  if (addressesRes.error) throw new Error(addressesRes.error.message);
  if (subsRes.error) throw new Error(subsRes.error.message);
  if (cancelsRes.error) throw new Error(cancelsRes.error.message);
  if (ordersRes.error) throw new Error(ordersRes.error.message);
  if (paymentsRes.error) throw new Error(paymentsRes.error.message);
  if (walletsRes.error) throw new Error(walletsRes.error.message);
  if (walletTxRes.error) throw new Error(walletTxRes.error.message);
  if (ticketsRes.error) throw new Error(ticketsRes.error.message);
  if (deletedSettingRes.error) throw new Error(deletedSettingRes.error.message);

  const deletedIds = new Set<string>(
    Array.isArray((deletedSettingRes.data?.value as { ids?: unknown } | null)?.ids)
      ? ((deletedSettingRes.data?.value as { ids: string[] }).ids)
      : [],
  );

  const outletRows = (outletsRes.data ?? []) as Array<{ id: string; name: string; city: string }>;
  const outletNameById = new Map(outletRows.map((o) => [o.id, o.name]));
  const zoneOutletByPin = new Map(
    ((zonesRes.data ?? []) as Array<{ pin_code: string; outlet_id: string }>).map((z) => [
      z.pin_code,
      z.outlet_id,
    ]),
  );

  const subs = (subsRes.data ?? []) as unknown as Array<{
    id: string;
    customer_id: string;
    outlet_id: string;
    status: string;
    total_meals_purchased: number;
    meals_remaining: number;
    created_at: string;
    subscription_plans: { name: string } | null;
    nutrition_goals: { name: string } | null;
    outlets: { name: string } | null;
  }>;

  const addrRows = (addressesRes.data ?? []) as Array<{
    customer_id: string;
    line1: string;
    line2: string | null;
    locality: string;
    city: string;
    state: string;
    pin_code: string;
    is_default: boolean;
  }>;

  const normalizeCity = (c?: string | null) => {
    const lower = (c ?? "").trim().toLowerCase();
    return lower === "bangalore" ? "bengaluru" : lower;
  };

  let customers = (customersData ?? [])
    .filter((c) => !deletedIds.has(c.id))
    .map((c) => {
      const latestSub = subs.find((s) => s.customer_id === c.id);
      const custAddrs = addrRows.filter((a) => a.customer_id === c.id);
      const primaryAddr = custAddrs.find((a) => a.is_default) ?? custAddrs[0];
      const cityKey = normalizeCity(c.city ?? primaryAddr?.city);
      const cityOutlet = cityKey
        ? outletRows.find((o) => normalizeCity(o.city) === cityKey)
        : undefined;

      const resolvedOutletId =
        c.outlet_id ??
        latestSub?.outlet_id ??
        (primaryAddr?.pin_code ? zoneOutletByPin.get(primaryAddr.pin_code) ?? null : null) ??
        cityOutlet?.id ??
        null;

      const resolvedOutletName =
        (resolvedOutletId ? outletNameById.get(resolvedOutletId) : null) ??
        latestSub?.outlets?.name ??
        "—";

      return {
        ...c,
        resolved_outlet_id: resolvedOutletId,
        resolved_outlet_name: resolvedOutletName,
      };
    });

  if (outletId) {
    customers = customers.filter((c) => c.resolved_outlet_id === outletId);
  }

  return {
    customers,
    profiles: (profilesRes.data ?? []) as unknown as Array<{
      customer_id: string;
      spice_level: string | null;
      nutrition_goals: { name: string } | null;
      dietary_preferences: { name: string } | null;
    }>,
    preferences: (prefsRes.data ?? []) as unknown as Array<{
      customer_id: string;
      disliked_ingredients: string[] | null;
    }>,
    allergens: (allergensRes.data ?? []) as unknown as Array<{
      customer_id: string;
      allergens: { name: string } | null;
    }>,
    restrictions: (restrictionsRes.data ?? []) as unknown as Array<{
      customer_id: string;
      restriction_type: string;
      ingredients: { name: string } | null;
    }>,
    addresses: (addressesRes.data ?? []) as Array<{
      customer_id: string;
      line1: string;
      line2: string | null;
      locality: string;
      city: string;
      state: string;
      pin_code: string;
      is_default: boolean;
    }>,
    subscriptions: subs,
    cancellations: (cancelsRes.data ?? []) as Array<{
      id: string;
      customer_id: string;
      status: string;
      created_at: string;
    }>,
    upcomingOrders: (ordersRes.data ?? []) as Array<{
      customer_id: string;
      service_date: string;
      meal_slot: string;
      status: string;
    }>,
    payments: (paymentsRes.data ?? []) as Array<{
      customer_id: string;
      amount_paise: number;
      paid_at: string;
    }>,
    wallets: (walletsRes.data ?? []) as Array<{ id: string; customer_id: string }>,
    walletTransactions: (walletTxRes.data ?? []) as Array<{
      wallet_id: string;
      direction: "credit" | "debit";
      amount_paise: number;
    }>,
    tickets: (ticketsRes.data ?? []) as Array<{
      id: string;
      customer_id: string;
      subject: string;
      status: string;
      created_at: string;
    }>,
  };
}

export async function updateCustomerStatusInDb(params: {
  customerId: string;
  status: "active" | "suspended" | "inactive";
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("customers")
    .select("*")
    .eq("id", params.customerId)
    .single();

  if (fetchErr || !existing) throw new Error("Customer not found");

  const dbStatus: "active" | "suspended" =
    params.status === "active" ? "active" : "suspended";

  const { data: updated, error: updateErr } = await supabase
    .from("customers")
    .update({ status: dbStatus, updated_at: new Date().toISOString() })
    .eq("id", params.customerId)
    .select("*")
    .single();

  if (updateErr || !updated) throw new Error(updateErr?.message ?? "Failed to update customer");

  const actionName =
    params.status === "suspended"
      ? "customer.suspend"
      : params.status === "inactive"
        ? "customer.deactivate"
        : "customer.reactivate";

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: actionName,
    entity_type: "customer",
    entity_id: params.customerId,
    reason: params.reason,
    before_state: existing,
    after_state: updated,
  });

  return updated;
}

export async function softDeleteCustomerInDb(params: {
  customerId: string;
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("customers")
    .select("*")
    .eq("id", params.customerId)
    .single();

  if (fetchErr || !existing) throw new Error("Customer not found");

  const { error: deleteErr } = await supabase
    .from("customers")
    .delete()
    .eq("id", params.customerId);

  if (deleteErr) {
    if (deleteErr.message.includes("foreign key") || deleteErr.code === "23503") {
      await supabase
        .from("customers")
        .update({ status: "suspended", updated_at: new Date().toISOString() })
        .eq("id", params.customerId);

      const { data: settingRow } = await supabase
        .from("business_settings")
        .select("value")
        .eq("key", "deleted_customer_ids")
        .maybeSingle();

      const existingIds = Array.isArray((settingRow?.value as { ids?: unknown } | null)?.ids)
        ? ((settingRow?.value as { ids: string[] }).ids)
        : [];
      const nextIds = Array.from(new Set([...existingIds, params.customerId]));

      await supabase.from("business_settings").upsert(
        {
          key: "deleted_customer_ids",
          value: { ids: nextIds },
          is_demo: false,
          description: "Soft-deleted customer IDs hidden from active customer lists",
          updated_by: params.adminId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" },
      );

      await supabase.from("audit_logs").insert({
        actor_id: params.adminId,
        actor_role: "admin",
        action: "customer.soft_delete",
        entity_type: "customer",
        entity_id: params.customerId,
        reason: params.reason,
        before_state: existing,
        after_state: { ...existing, status: "suspended", soft_deleted: true },
      });

      return existing;
    }
    throw new Error(deleteErr.message);
  }

  await supabase.auth.admin.deleteUser(params.customerId).catch(() => null);

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "customer.delete",
    entity_type: "customer",
    entity_id: params.customerId,
    reason: params.reason,
    before_state: existing,
    after_state: null,
  });

  return existing;
}

export async function createManualCustomerInDb(params: {
  fullName: string;
  phone: string;
  email: string | null;
  outletId: string | null;
  line1: string;
  locality: string;
  city: string;
  state: string;
  pinCode: string;
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const cleanPhone = params.phone.trim();
  const normalizedPhone = cleanPhone.startsWith("+")
    ? cleanPhone
    : cleanPhone.replace(/\D/g, "").length === 10
      ? `+91${cleanPhone.replace(/\D/g, "")}`
      : cleanPhone;

  const cleanEmail = params.email?.trim().toLowerCase() || null;

  let resolvedOutletId = params.outletId;
  if (!resolvedOutletId && params.pinCode.trim()) {
    const { data: zone } = await supabase
      .from("service_zones")
      .select("outlet_id")
      .eq("pin_code", params.pinCode.trim())
      .limit(1)
      .maybeSingle();
    resolvedOutletId = (zone?.outlet_id as string | undefined) ?? null;
  }
  if (!resolvedOutletId && params.city.trim()) {
    const cityNorm =
      params.city.trim().toLowerCase() === "bangalore" ? "Bengaluru" : params.city.trim();
    const { data: outlet } = await supabase
      .from("outlets")
      .select("id")
      .eq("is_active", true)
      .ilike("city", cityNorm)
      .limit(1)
      .maybeSingle();
    resolvedOutletId = (outlet?.id as string | undefined) ?? null;
  }

  const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
    ...(cleanEmail ? { email: cleanEmail, email_confirm: true } : {}),
    ...(normalizedPhone ? { phone: normalizedPhone, phone_confirm: true } : {}),
    user_metadata: { full_name: params.fullName.trim() },
  });

  if (authErr || !authData.user) {
    throw new Error(authErr?.message ?? "Failed to create customer auth account");
  }

  const userId = authData.user.id;

  const { data: customer, error: custErr } = await supabase
    .from("customers")
    .upsert(
      {
        id: userId,
        full_name: params.fullName.trim(),
        email: cleanEmail,
        phone: normalizedPhone,
        status: "active",
        ...(resolvedOutletId ? { outlet_id: resolvedOutletId } : {}),
      },
      { onConflict: "id" },
    )
    .select("id, full_name, email, phone, status")
    .single();

  if (custErr || !customer) {
    throw new Error(custErr?.message ?? "Failed to save customer record");
  }

  if (params.line1.trim() && params.pinCode.trim()) {
    await supabase.from("addresses").insert({
      customer_id: userId,
      label: "Home",
      recipient_name: params.fullName.trim(),
      phone: normalizedPhone,
      line1: params.line1.trim(),
      locality: params.locality.trim() || params.city.trim(),
      city: params.city.trim() || "Bangalore",
      state: params.state.trim() || "Karnataka",
      pin_code: params.pinCode.trim(),
      is_default: true,
    });
  }

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "customer.create_manual",
    entity_type: "customer",
    entity_id: userId,
    reason: params.reason,
    before_state: null,
    after_state: customer,
  });

  return customer;
}
