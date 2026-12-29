import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface RawCouponRow {
  id: string;
  code: string;
  outlet_id: string | null;
  outlets: { name: string } | null;
  discount_type: "fixed" | "percentage";
  discount_value: number;
  min_order_paise: number;
  max_discount_paise: number | null;
  valid_from: string;
  valid_to: string | null;
  total_usage_limit: number | null;
  per_customer_limit: number;
  usage_count: number;
  is_active: boolean;
  created_at: string;
}

export async function listCouponsRaw(outletId: string | null = null): Promise<RawCouponRow[]> {
  const supabase = createSupabaseAdminClient();
  let query = supabase
    .from("coupons")
    .select(
      "id, code, outlet_id, outlets ( name ), discount_type, discount_value, min_order_paise, max_discount_paise, valid_from, valid_to, total_usage_limit, per_customer_limit, usage_count, is_active, created_at",
    )
    .order("created_at", { ascending: false });

  if (outletId) {
    query = query.or(`outlet_id.eq.${outletId},outlet_id.is.null`);
  }

  const { data, error } = await query;

  if (error) {
    if (error.message.includes("schema cache") || error.message.includes("outlet_id")) {
      const fallback = await supabase
        .from("coupons")
        .select(
          "id, code, discount_type, discount_value, min_order_paise, max_discount_paise, valid_from, valid_to, total_usage_limit, per_customer_limit, usage_count, is_active, created_at",
        )
        .order("created_at", { ascending: false });
      if (fallback.error) throw new Error(`Failed to fetch coupons: ${fallback.error.message}`);
      return ((fallback.data ?? []) as Array<Omit<RawCouponRow, "outlet_id" | "outlets">>).map(
        (r) => ({ ...r, outlet_id: null, outlets: null }),
      );
    }
    throw new Error(`Failed to fetch coupons: ${error.message}`);
  }
  return (data ?? []) as unknown as RawCouponRow[];
}

export async function createCouponInDb(params: {
  code: string;
  outletId: string | null;
  discountType: "fixed" | "percentage";
  discountValue: number;
  minOrderPaise: number;
  maxDiscountPaise: number | null;
  validFrom: string;
  validTo: string | null;
  totalUsageLimit: number | null;
  perCustomerLimit: number;
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("coupons")
    .insert({
      code: params.code.trim().toUpperCase(),
      outlet_id: params.outletId,
      discount_type: params.discountType,
      discount_value: params.discountValue,
      min_order_paise: params.minOrderPaise,
      max_discount_paise: params.maxDiscountPaise,
      valid_from: params.validFrom,
      valid_to: params.validTo,
      total_usage_limit: params.totalUsageLimit,
      per_customer_limit: params.perCustomerLimit,
      is_active: true,
    })
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message ?? "Failed to create coupon");

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: "coupon.create",
    entity_type: "coupon",
    entity_id: (data as { id: string }).id,
    reason: params.reason,
    before_state: null,
    after_state: data,
  });

  return data;
}

export async function updateCouponInDb(params: {
  id: string;
  code: string;
  outletId: string | null;
  discountType: "fixed" | "percentage";
  discountValue: number;
  minOrderPaise: number;
  maxDiscountPaise: number | null;
  validFrom: string;
  validTo: string | null;
  totalUsageLimit: number | null;
  perCustomerLimit: number;
  isActive: boolean;
  reason: string;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await supabase
    .from("coupons")
    .select("*")
    .eq("id", params.id)
    .single();

  if (fetchErr || !existing) throw new Error("Coupon not found");

  const { data: updated, error: updateErr } = await supabase
    .from("coupons")
    .update({
      code: params.code.trim().toUpperCase(),
      outlet_id: params.outletId,
      discount_type: params.discountType,
      discount_value: params.discountValue,
      min_order_paise: params.minOrderPaise,
      max_discount_paise: params.maxDiscountPaise,
      valid_from: params.validFrom,
      valid_to: params.validTo,
      total_usage_limit: params.totalUsageLimit,
      per_customer_limit: params.perCustomerLimit,
      is_active: params.isActive,
    })
    .eq("id", params.id)
    .select("*")
    .single();

  if (updateErr || !updated) throw new Error(updateErr?.message ?? "Failed to update coupon");

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "admin",
    action: params.isActive ? "coupon.update" : "coupon.deactivate",
    entity_type: "coupon",
    entity_id: params.id,
    reason: params.reason,
    before_state: existing,
    after_state: updated,
  });

  return updated;
}
