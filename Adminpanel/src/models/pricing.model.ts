import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface RawPricingBand {
  id: string;
  name: string;
  min_meals: number;
  max_meals: number | null;
  rate_per_meal_paise: number;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  is_proposed: boolean;
}

export interface RawSubscriptionPlan {
  id: string;
  code: string;
  name: string;
  is_trial: boolean;
  fixed_meals: number | null;
  fixed_price_paise: number | null;
  is_legacy: boolean;
  is_active: boolean;
}

export async function fetchPricingDataRaw() {
  const supabase = createSupabaseAdminClient();

  const [bandsRes, plansRes, configRes, auditRes] = await Promise.all([
    supabase
      .from("pricing_bands")
      .select(
        "id, name, min_meals, max_meals, rate_per_meal_paise, effective_from, effective_to, is_active, is_proposed",
      )
      .eq("is_active", true)
      .order("min_meals", { ascending: true }),
    supabase
      .from("subscription_plans")
      .select("id, code, name, is_trial, fixed_meals, fixed_price_paise, is_legacy, is_active")
      .order("fixed_meals", { ascending: true }),
    supabase
      .from("business_settings")
      .select("value")
      .eq("key", "pricing_config")
      .maybeSingle(),
    supabase
      .from("audit_logs")
      .select("action, reason, created_at, after_state")
      .eq("entity_type", "pricing_bands")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  if (bandsRes.error) throw new Error(bandsRes.error.message);
  if (plansRes.error) throw new Error(plansRes.error.message);
  if (configRes.error) throw new Error(configRes.error.message);
  if (auditRes.error) throw new Error(auditRes.error.message);

  return {
    bands: (bandsRes.data ?? []) as RawPricingBand[],
    plans: (plansRes.data ?? []) as RawSubscriptionPlan[],
    config: (configRes.data?.value ?? null) as {
      gstPercent?: number;
      effectiveFrom?: string;
      approvedBy?: string;
    } | null,
    auditLogs: (auditRes.data ?? []) as Array<{
      action: string;
      reason: string | null;
      created_at: string;
      after_state: Record<string, unknown> | null;
    }>,
  };
}

export async function createPricingBandInDb(params: {
  minMeals: number;
  maxMeals: number | null;
  ratePerMealPaise: number;
  effectiveFrom: string | null;
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const label = params.maxMeals
    ? `${params.minMeals}–${params.maxMeals} meals`
    : `${params.minMeals}+ meals`;

  const effectiveIso = params.effectiveFrom
    ? new Date(`${params.effectiveFrom}T00:00:00+05:30`).toISOString()
    : new Date().toISOString();

  const { data, error } = await supabase
    .from("pricing_bands")
    .insert({
      name: label,
      min_meals: params.minMeals,
      max_meals: params.maxMeals,
      rate_per_meal_paise: params.ratePerMealPaise,
      effective_from: effectiveIso,
      is_active: true,
      is_proposed: true,
      created_by: params.adminId,
    })
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message ?? "Failed to create pricing band");

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "pricing.add_band",
    entity_type: "pricing_bands",
    entity_id: (data as { id: string }).id,
    reason: params.reason,
    before_state: null,
    after_state: data,
  });

  return data;
}

export async function saveOrPublishPricingInDb(params: {
  mode: "draft" | "publish";
  bands: Array<{ id: string; ratePerMealPaise: number }>;
  trialMealPaise: number;
  gstPercent: number;
  effectiveFrom: string;
  approvedBy: string;
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const isProposed = params.mode === "draft";
  const effectiveIso = params.effectiveFrom
    ? new Date(`${params.effectiveFrom}T00:00:00+05:30`).toISOString()
    : undefined;

  for (const b of params.bands) {
    const updatePayload: Record<string, unknown> = {
      rate_per_meal_paise: b.ratePerMealPaise,
      is_proposed: isProposed,
    };
    if (effectiveIso) {
      updatePayload.effective_from = effectiveIso;
    }
    const { error } = await supabase.from("pricing_bands").update(updatePayload).eq("id", b.id);
    if (error) throw new Error(error.message);
  }

  // Update trial meal plan price if one exists
  await supabase
    .from("subscription_plans")
    .update({ fixed_price_paise: params.trialMealPaise })
    .eq("is_trial", true);

  await supabase.from("business_settings").upsert(
    {
      key: "pricing_config",
      value: {
        gstPercent: params.gstPercent,
        effectiveFrom: params.effectiveFrom,
        approvedBy: params.approvedBy,
      },
      is_demo: false,
      description: "Active GST percentage, effective date, and commercial approver",
      updated_by: params.adminId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: params.mode === "publish" ? "pricing.publish" : "pricing.save_draft",
    entity_type: "pricing_bands",
    entity_id: "rate_card",
    reason: params.reason || (params.mode === "draft" ? "Saved draft rate card" : "Published rate card"),
    before_state: null,
    after_state: {
      mode: params.mode,
      approvedBy: params.approvedBy,
      effectiveFrom: params.effectiveFrom,
      gstPercent: params.gstPercent,
      trialMealPaise: params.trialMealPaise,
    },
  });
}
