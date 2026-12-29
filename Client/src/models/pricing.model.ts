import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const quoteRequestSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format."),
  deliveryDaysCount: z.number().int().min(1).max(180),
  mealsPerDay: z.number().int().min(1).max(6),
  weekdays: z.array(z.number().int().min(1).max(7)).min(1, "Select at least one delivery weekday."),
  pinCode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit PIN code."),
  couponCode: z.string().trim().max(40).optional(),
  deliveryPreference: z.enum(["separate", "consolidated"]).default("separate"),
});

export const createPricingBandSchema = z.object({
  name: z.string().trim().min(2).max(80),
  minMeals: z.number().int().min(1),
  maxMeals: z.number().int().min(1).nullable(),
  ratePerMealPaise: z.number().int().min(100),
  effectiveFrom: z.string().datetime().optional(),
  reason: z.string().trim().min(3).max(250),
});

export const createCouponSchema = z.object({
  code: z.string().trim().min(2).max(32).transform((v) => v.toUpperCase()),
  discountType: z.enum(["fixed", "percentage"]),
  discountValue: z.number().int().min(1),
  minOrderPaise: z.number().int().min(0).default(0),
  maxDiscountPaise: z.number().int().min(0).nullable().default(null),
  validFrom: z.string().datetime().optional(),
  validTo: z.string().datetime().nullable().default(null),
  totalUsageLimit: z.number().int().min(1).nullable().default(null),
  perCustomerLimit: z.number().int().min(1).default(1),
  reason: z.string().trim().min(3).max(250),
});

export type QuoteRequestInput = z.infer<typeof quoteRequestSchema>;
export type CreatePricingBandInput = z.infer<typeof createPricingBandSchema>;
export type CreateCouponInput = z.infer<typeof createCouponSchema>;

export interface PricingBandRecord {
  id: string;
  name: string;
  minMeals: number;
  maxMeals: number | null;
  ratePerMealPaise: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  isActive: boolean;
  isProposed: boolean;
}

export interface CouponRecord {
  id: string;
  code: string;
  outletId?: string | null;
  discountType: "fixed" | "percentage";
  discountValue: number;
  minOrderPaise: number;
  maxDiscountPaise: number | null;
  validFrom: string;
  validTo: string | null;
  totalUsageLimit: number | null;
  perCustomerLimit: number;
  usageCount: number;
  isActive: boolean;
}

export interface ServiceZoneMatch {
  outletId: string;
  outletName: string;
  pinCode: string;
  locality: string;
  availableWeekdays: number[];
}

export const PricingModel = {
  async listEffectiveBands(atIso: string = new Date().toISOString()): Promise<PricingBandRecord[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("pricing_bands")
      .select("id, name, min_meals, max_meals, rate_per_meal_paise, effective_from, effective_to, is_active, is_proposed")
      .eq("is_active", true)
      .lte("effective_from", atIso)
      .order("min_meals", { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? [])
      .filter((row) => !row.effective_to || row.effective_to > atIso)
      .map((row) => ({
        id: row.id as string,
        name: row.name as string,
        minMeals: row.min_meals as number,
        maxMeals: (row.max_meals as number | null) ?? null,
        ratePerMealPaise: row.rate_per_meal_paise as number,
        effectiveFrom: row.effective_from as string,
        effectiveTo: (row.effective_to as string | null) ?? null,
        isActive: Boolean(row.is_active),
        isProposed: Boolean(row.is_proposed),
      }));
  },

  async findServiceZoneByPin(pinCode: string): Promise<ServiceZoneMatch | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("service_zones")
      .select("outlet_id, pin_code, locality, available_weekdays, outlets ( id, name, is_active )")
      .eq("pin_code", pinCode)
      .eq("is_serviceable", true)
      .limit(1)
      .maybeSingle();

    if (!error && data) {
      const outlet = data.outlets as unknown as { id: string; name: string; is_active: boolean } | null;
      if (outlet && outlet.is_active) {
        return {
          outletId: outlet.id,
          outletName: outlet.name,
          pinCode: data.pin_code as string,
          locality: data.locality as string,
          availableWeekdays: (data.available_weekdays as number[]) ?? [1, 2, 3, 4, 5, 6],
        };
      }
    }

    // Fallback: allow any valid 6-digit PIN code by routing to the first active outlet
    const { data: fallbackOutlet } = await supabase
      .from("outlets")
      .select("id, name, is_active")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (!fallbackOutlet) {
      return null;
    }

    return {
      outletId: fallbackOutlet.id as string,
      outletName: fallbackOutlet.name as string,
      pinCode,
      locality: "Serviceable Area",
      availableWeekdays: [0, 1, 2, 3, 4, 5, 6],
    };
  },

  async findCouponByCode(code: string): Promise<CouponRecord | null> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("coupons")
      .select("*")
      .eq("code", code.trim().toUpperCase())
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return {
      id: data.id as string,
      code: data.code as string,
      outletId: (data.outlet_id as string | null) ?? null,
      discountType: data.discount_type as "fixed" | "percentage",
      discountValue: data.discount_value as number,
      minOrderPaise: data.min_order_paise as number,
      maxDiscountPaise: (data.max_discount_paise as number | null) ?? null,
      validFrom: data.valid_from as string,
      validTo: (data.valid_to as string | null) ?? null,
      totalUsageLimit: (data.total_usage_limit as number | null) ?? null,
      perCustomerLimit: data.per_customer_limit as number,
      usageCount: data.usage_count as number,
      isActive: Boolean(data.is_active),
    };
  },

  async countCustomerCouponUsage(couponId: string, customerId: string): Promise<number> {
    const admin = createSupabaseAdminClient();
    const { count } = await admin
      .from("coupon_redemptions")
      .select("id", { count: "exact", head: true })
      .eq("coupon_id", couponId)
      .eq("customer_id", customerId);
    return count ?? 0;
  },

  async listAllBandsAdmin(): Promise<PricingBandRecord[]> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("pricing_bands")
      .select("*")
      .order("min_meals", { ascending: true });
    if (error) throw new Error(error.message);

    return (data ?? []).map((row) => ({
      id: row.id as string,
      name: row.name as string,
      minMeals: row.min_meals as number,
      maxMeals: (row.max_meals as number | null) ?? null,
      ratePerMealPaise: row.rate_per_meal_paise as number,
      effectiveFrom: row.effective_from as string,
      effectiveTo: (row.effective_to as string | null) ?? null,
      isActive: Boolean(row.is_active),
      isProposed: Boolean(row.is_proposed),
    }));
  },

  async listAllCouponsAdmin(): Promise<CouponRecord[]> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("coupons")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    return (data ?? []).map((data) => ({
      id: data.id as string,
      code: data.code as string,
      discountType: data.discount_type as "fixed" | "percentage",
      discountValue: data.discount_value as number,
      minOrderPaise: data.min_order_paise as number,
      maxDiscountPaise: (data.max_discount_paise as number | null) ?? null,
      validFrom: data.valid_from as string,
      validTo: (data.valid_to as string | null) ?? null,
      totalUsageLimit: (data.total_usage_limit as number | null) ?? null,
      perCustomerLimit: data.per_customer_limit as number,
      usageCount: data.usage_count as number,
      isActive: Boolean(data.is_active),
    }));
  },

  async createPricingBand(actorId: string, input: CreatePricingBandInput): Promise<string> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("pricing_bands")
      .insert({
        name: input.name,
        min_meals: input.minMeals,
        max_meals: input.maxMeals,
        rate_per_meal_paise: input.ratePerMealPaise,
        effective_from: input.effectiveFrom ?? new Date().toISOString(),
        is_active: true,
        is_proposed: false,
        created_by: actorId,
      })
      .select("id")
      .single();

    if (error || !data) throw new Error(error?.message ?? "Failed to create pricing band.");
    return data.id as string;
  },

  async createCoupon(input: CreateCouponInput): Promise<string> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("coupons")
      .insert({
        code: input.code,
        discount_type: input.discountType,
        discount_value: input.discountValue,
        min_order_paise: input.minOrderPaise,
        max_discount_paise: input.maxDiscountPaise,
        valid_from: input.validFrom ?? new Date().toISOString(),
        valid_to: input.validTo,
        total_usage_limit: input.totalUsageLimit,
        per_customer_limit: input.perCustomerLimit,
        is_active: true,
      })
      .select("id")
      .single();

    if (error || !data) throw new Error(error?.message ?? "Failed to create coupon.");
    return data.id as string;
  },
};
