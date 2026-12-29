import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import { createCouponInDb, updateCouponInDb } from "@/models/coupons.model";
import { getCouponsList } from "@/services/coupons.service";

const createCouponSchema = z.object({
  code: z.string().trim().min(2, "Coupon code is required").max(32),
  outletId: uuidLikeSchema.nullable().optional().default(null),
  discountType: z.enum(["fixed", "percentage"]),
  discountValue: z.number().int().min(1),
  minOrderPaise: z.number().int().min(0).default(0),
  maxDiscountPaise: z.number().int().min(0).nullable().default(null),
  validFromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  validToDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  totalUsageLimit: z.number().int().min(1).nullable().default(null),
  perCustomerLimit: z.number().int().min(1).default(1),
  reason: z.string().trim().min(1, "A reason is required").max(500),
});

const updateCouponSchema = createCouponSchema.extend({
  id: uuidLikeSchema,
  isActive: z.boolean(),
});

async function getOptionalAdminUserId(): Promise<string | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function handleListCoupons(rawOutletId?: string | null) {
  const parsedOutlet =
    rawOutletId && rawOutletId !== "all" ? uuidLikeSchema.safeParse(rawOutletId) : null;
  const outletId = parsedOutlet?.success ? parsedOutlet.data : null;
  return getCouponsList(outletId);
}

export async function handleCreateCoupon(body: unknown) {
  const parsed = createCouponSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid coupon payload");
  }
  if (parsed.data.discountType === "percentage" && parsed.data.discountValue > 100) {
    throw new Error("Percentage discount cannot exceed 100%");
  }

  const adminId = await getOptionalAdminUserId();
  return createCouponInDb({
    code: parsed.data.code,
    outletId: parsed.data.outletId ?? null,
    discountType: parsed.data.discountType,
    discountValue: parsed.data.discountValue,
    minOrderPaise: parsed.data.minOrderPaise,
    maxDiscountPaise: parsed.data.maxDiscountPaise,
    validFrom: new Date(`${parsed.data.validFromDate}T00:00:00+05:30`).toISOString(),
    validTo: parsed.data.validToDate
      ? new Date(`${parsed.data.validToDate}T23:59:59+05:30`).toISOString()
      : null,
    totalUsageLimit: parsed.data.totalUsageLimit,
    perCustomerLimit: parsed.data.perCustomerLimit,
    reason: parsed.data.reason,
    adminId,
  });
}

export async function handleUpdateCoupon(body: unknown) {
  const parsed = updateCouponSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid coupon update payload");
  }
  if (parsed.data.discountType === "percentage" && parsed.data.discountValue > 100) {
    throw new Error("Percentage discount cannot exceed 100%");
  }

  const adminId = await getOptionalAdminUserId();
  return updateCouponInDb({
    id: parsed.data.id,
    code: parsed.data.code,
    outletId: parsed.data.outletId ?? null,
    discountType: parsed.data.discountType,
    discountValue: parsed.data.discountValue,
    minOrderPaise: parsed.data.minOrderPaise,
    maxDiscountPaise: parsed.data.maxDiscountPaise,
    validFrom: new Date(`${parsed.data.validFromDate}T00:00:00+05:30`).toISOString(),
    validTo: parsed.data.validToDate
      ? new Date(`${parsed.data.validToDate}T23:59:59+05:30`).toISOString()
      : null,
    totalUsageLimit: parsed.data.totalUsageLimit,
    perCustomerLimit: parsed.data.perCustomerLimit,
    isActive: parsed.data.isActive,
    reason: parsed.data.reason,
    adminId,
  });
}
