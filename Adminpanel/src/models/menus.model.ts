import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { addDaysToIstDate, getIstDateString } from "@/lib/time";

export interface MenuScheduleRow {
  id: string;
  outlet_id: string;
  service_date: string;
  meal_slot: "breakfast" | "lunch" | "dinner" | "snack";
  meal_id: string;
  is_published: boolean;
  meals: {
    id: string;
    name: string;
    dietary_preferences: { name: string } | null;
    meal_allergens: Array<{ allergens: { name: string } | null }>;
    meal_availability: Array<{
      outlet_id: string;
      service_date: string | null;
      daily_stock_limit: number | null;
      is_available: boolean;
    }>;
  } | null;
}

export interface ServiceZoneRow {
  id: string;
  outlet_id: string;
  pin_code: string;
  locality: string;
  is_serviceable: boolean;
  available_weekdays: number[];
}

export interface DispatchScheduleRow {
  id: string;
  outlet_id: string;
  meal_slot: "breakfast" | "lunch" | "dinner" | "snack";
  dispatch_time_local: string;
  is_active: boolean;
}

export interface UnavailableMealRow {
  id: string;
  meal_id: string;
  outlet_id: string;
  service_date: string | null;
  daily_stock_limit: number | null;
  is_available: boolean;
  meals: { id: string; name: string } | null;
}

export async function fetchMenusDataRaw(params: {
  outletId: string | null;
  weekStartIst: string;
  weekEndIst: string;
}) {
  const supabase = createSupabaseAdminClient();

  const { data: outletsData, error: outletsErr } = await supabase
    .from("outlets")
    .select("id, name")
    .eq("is_active", true)
    .order("name", { ascending: true });
  if (outletsErr) throw new Error(outletsErr.message);

  const outlets = (outletsData ?? []) as Array<{ id: string; name: string }>;
  const effectiveOutletId = params.outletId ?? outlets[0]?.id ?? null;

  let schedulesQuery = supabase
    .from("menu_schedules")
    .select(
      `
      id,
      outlet_id,
      service_date,
      meal_slot,
      meal_id,
      is_published,
      meals (
        id,
        name,
        dietary_preferences ( name ),
        meal_allergens ( allergens ( name ) ),
        meal_availability ( outlet_id, service_date, daily_stock_limit, is_available )
      )
    `,
    )
    .gte("service_date", params.weekStartIst)
    .lte("service_date", params.weekEndIst);

  if (params.outletId) {
    schedulesQuery = schedulesQuery.eq("outlet_id", params.outletId);
  }

  let zonesQuery = supabase
    .from("service_zones")
    .select("id, outlet_id, pin_code, locality, is_serviceable, available_weekdays")
    .order("locality", { ascending: true });
  if (params.outletId) {
    zonesQuery = zonesQuery.eq("outlet_id", params.outletId);
  }

  let dispatchQuery = supabase
    .from("dispatch_schedules")
    .select("id, outlet_id, meal_slot, dispatch_time_local, is_active");
  if (effectiveOutletId) {
    dispatchQuery = dispatchQuery.eq("outlet_id", effectiveOutletId);
  }

  let unavailQuery = supabase
    .from("meal_availability")
    .select("id, meal_id, outlet_id, service_date, daily_stock_limit, is_available, meals ( id, name )")
    .eq("is_available", false)
    .gte("service_date", params.weekStartIst)
    .lte("service_date", params.weekEndIst);
  if (params.outletId) {
    unavailQuery = unavailQuery.eq("outlet_id", params.outletId);
  }

  const [schedulesRes, zonesRes, dispatchRes, unavailRes, activeMealsRes, configRes] =
    await Promise.all([
      schedulesQuery,
      zonesQuery,
      dispatchQuery,
      unavailQuery,
      supabase
        .from("meals")
        .select("id, name")
        .neq("status", "archived")
        .order("name", { ascending: true }),
      supabase
        .from("business_settings")
        .select("value")
        .eq("key", "menu_schedule_config")
        .maybeSingle(),
    ]);

  if (schedulesRes.error) throw new Error(schedulesRes.error.message);
  if (zonesRes.error) throw new Error(zonesRes.error.message);
  if (dispatchRes.error) throw new Error(dispatchRes.error.message);
  if (unavailRes.error) throw new Error(unavailRes.error.message);
  if (activeMealsRes.error) throw new Error(activeMealsRes.error.message);
  if (configRes.error) throw new Error(configRes.error.message);

  return {
    outlets,
    effectiveOutletId,
    schedules: (schedulesRes.data ?? []) as unknown as MenuScheduleRow[],
    zones: (zonesRes.data ?? []) as ServiceZoneRow[],
    dispatchSchedules: (dispatchRes.data ?? []) as DispatchScheduleRow[],
    unavailableRows: (unavailRes.data ?? []) as unknown as UnavailableMealRow[],
    activeMeals: (activeMealsRes.data ?? []) as Array<{ id: string; name: string }>,
    scheduleConfig: (configRes.data?.value ?? null) as {
      breakfastWindow?: string;
      lunchWindow?: string;
      cutoffText?: string;
      deliveryWeekdays?: string;
    } | null,
  };
}

export async function addMealToScheduleInDb(params: {
  outletId: string;
  serviceDate: string;
  mealSlot: "breakfast" | "lunch" | "dinner" | "snack";
  mealId: string;
  isPublished: boolean;
}) {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("menu_schedules")
    .upsert(
      {
        outlet_id: params.outletId,
        service_date: params.serviceDate,
        meal_slot: params.mealSlot,
        meal_id: params.mealId,
        is_published: params.isPublished,
      },
      { onConflict: "outlet_id,service_date,meal_slot,meal_id" },
    )
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function removeMealFromScheduleInDb(scheduleId: string) {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("menu_schedules").delete().eq("id", scheduleId);
  if (error) throw new Error(error.message);
}

export async function publishWeekMenuInDb(params: {
  outletId: string | null;
  weekStartIst: string;
  weekEndIst: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  let query = supabase
    .from("menu_schedules")
    .update({ is_published: true })
    .gte("service_date", params.weekStartIst)
    .lte("service_date", params.weekEndIst);
  if (params.outletId) {
    query = query.eq("outlet_id", params.outletId);
  }
  const { error } = await query;
  if (error) throw new Error(error.message);

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "menu.publish_week",
    entity_type: "menu_schedules",
    entity_id: `${params.weekStartIst}_${params.weekEndIst}`,
    reason: `Published menu for ${params.weekStartIst} to ${params.weekEndIst}`,
    before_state: null,
    after_state: { is_published: true, outlet_id: params.outletId },
  });
}

export async function copyLastWeekMenuInDb(params: {
  outletId: string | null;
  weekStartIst: string;
}) {
  const supabase = createSupabaseAdminClient();
  const prevStart = addDaysToIstDate(params.weekStartIst, -7);
  const prevEnd = addDaysToIstDate(params.weekStartIst, -1);

  let prevQuery = supabase
    .from("menu_schedules")
    .select("outlet_id, service_date, meal_slot, meal_id")
    .gte("service_date", prevStart)
    .lte("service_date", prevEnd);
  if (params.outletId) {
    prevQuery = prevQuery.eq("outlet_id", params.outletId);
  }

  const { data: prevRows, error: fetchErr } = await prevQuery;
  if (fetchErr) throw new Error(fetchErr.message);

  if (!prevRows || prevRows.length === 0) {
    throw new Error("No menu items found in the previous week to copy.");
  }

  const inserts = prevRows.map((r) => {
    const row = r as {
      outlet_id: string;
      service_date: string;
      meal_slot: string;
      meal_id: string;
    };
    return {
      outlet_id: row.outlet_id,
      service_date: addDaysToIstDate(row.service_date, 7),
      meal_slot: row.meal_slot,
      meal_id: row.meal_id,
      is_published: false,
    };
  });

  const { error: upsertErr } = await supabase
    .from("menu_schedules")
    .upsert(inserts, { onConflict: "outlet_id,service_date,meal_slot,meal_id" });
  if (upsertErr) throw new Error(upsertErr.message);

  return inserts.length;
}

export async function saveDispatchAndConfigInDb(params: {
  outletId: string;
  breakfastDispatch: string;
  lunchDispatch: string;
  breakfastWindow: string;
  lunchWindow: string;
  cutoffText: string;
  deliveryWeekdays: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();

  const slots: Array<{ slot: "breakfast" | "lunch"; time: string }> = [
    { slot: "breakfast", time: params.breakfastDispatch },
    { slot: "lunch", time: params.lunchDispatch },
  ];

  for (const s of slots) {
    if (/^\d{2}:\d{2}/.test(s.time)) {
      await supabase.from("dispatch_schedules").upsert(
        {
          outlet_id: params.outletId,
          meal_slot: s.slot,
          dispatch_time_local: s.time.length === 5 ? `${s.time}:00` : s.time,
          is_active: true,
        },
        { onConflict: "outlet_id,meal_slot" },
      );
    }
  }

  await supabase.from("business_settings").upsert(
    {
      key: "menu_schedule_config",
      value: {
        breakfastWindow: params.breakfastWindow,
        lunchWindow: params.lunchWindow,
        cutoffText: params.cutoffText,
        deliveryWeekdays: params.deliveryWeekdays,
      },
      is_demo: false,
      description: "Menu delivery windows, cutoff, and active weekdays",
      updated_by: params.adminId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );
}

export async function addServiceZoneInDb(params: {
  outletId: string;
  locality: string;
  pinCode: string;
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
  if (error) throw new Error(error.message);
  return data;
}

export async function toggleServiceZoneInDb(zoneId: string, isServiceable: boolean) {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("service_zones")
    .update({ is_serviceable: isServiceable })
    .eq("id", zoneId)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function markMealUnavailableInDb(params: {
  outletId: string;
  mealId: string;
  serviceDate: string;
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("meal_availability")
    .upsert(
      {
        meal_id: params.mealId,
        outlet_id: params.outletId,
        service_date: params.serviceDate,
        is_available: false,
      },
      { onConflict: "meal_id,outlet_id,service_date" },
    )
    .select("*")
    .single();
  if (error) throw new Error(error.message);

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "menu.mark_unavailable",
    entity_type: "meal_availability",
    entity_id: (data as { id: string }).id,
    reason: params.reason,
    before_state: null,
    after_state: data,
  });
  return data;
}

export async function restoreMealAvailabilityInDb(availabilityId: string) {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("meal_availability")
    .delete()
    .eq("id", availabilityId);
  if (error) throw new Error(error.message);
}

export function getMondayOfIstWeek(baseDateStr?: string | null): string {
  const target = baseDateStr && /^\d{4}-\d{2}-\d{2}$/.test(baseDateStr)
    ? baseDateStr
    : getIstDateString();
  const dt = new Date(`${target}T12:00:00+05:30`);
  const day = dt.getUTCDay(); // 0=Sun, 1=Mon...
  const diffToMon = day === 0 ? -6 : 1 - day;
  return addDaysToIstDate(target, diffToMon);
}
