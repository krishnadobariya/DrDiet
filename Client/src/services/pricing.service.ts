import "server-only";
import {
  PricingModel,
  type CouponRecord,
  type CreateCouponInput,
  type CreatePricingBandInput,
  type PricingBandRecord,
  type QuoteRequestInput,
} from "@/models/pricing.model";
import { AppError } from "@/lib/errors";
import { assertPaise } from "@/lib/money";
import { requireStaffPermission } from "@/services/authorization.service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface PriceQuoteResult {
  outletId: string;
  outletName: string;
  locality: string;
  scheduledDates: string[];
  actualDeliveryDays: number;
  mealsPerDay: number;
  totalMeals: number;
  bandId: string;
  bandName: string;
  isProposedRate: boolean;
  ratePerMealPaise: number;
  basePricePaise: number;
  couponId: string | null;
  couponCode: string | null;
  couponDiscountPaise: number;
  taxPaise: number;
  deliveryFeePaise: number;
  finalPayablePaise: number;
}

/**
 * Generates actual scheduled delivery dates (YYYY-MM-DD) starting from startDate,
 * picking only dates whose ISO weekday (1=Mon..7=Sun) is in allowedWeekdays.
 * Rule 4 & AC-01: Never equate calendar duration with delivery days.
 */
export function calculateScheduledDeliveryDates(params: {
  startDate: string;
  deliveryDaysCount: number;
  selectedWeekdays: number[];
}): string[] {
  const { startDate, deliveryDaysCount, selectedWeekdays } = params;
  const weekdaySet = new Set(selectedWeekdays);
  if (weekdaySet.size === 0) {
    throw new AppError("VALIDATION_ERROR", "Select at least one delivery weekday.");
  }

  const [y, m, d] = startDate.split("-").map(Number);
  if (!y || !m || !d) {
    throw new AppError("VALIDATION_ERROR", "Invalid start date.");
  }

  const cursor = new Date(Date.UTC(y, m - 1, d));
  const dates: string[] = [];
  let safetyCounter = 0;

  while (dates.length < deliveryDaysCount && safetyCounter < 730) {
    const jsDay = cursor.getUTCDay(); // 0=Sun..6=Sat
    const isoWeekday = jsDay === 0 ? 7 : jsDay; // 1=Mon..7=Sun
    if (weekdaySet.has(isoWeekday)) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    safetyCounter += 1;
  }

  return dates;
}

/**
 * Selects the single volume pricing band matching totalMeals (non-marginal).
 */
export function selectVolumeBand(bands: PricingBandRecord[], totalMeals: number): PricingBandRecord {
  const match = bands.find(
    (b) => totalMeals >= b.minMeals && (b.maxMeals === null || totalMeals <= b.maxMeals)
  );
  if (!match) {
    throw new AppError("VALIDATION_ERROR", `No pricing band configured for ${totalMeals} meals.`);
  }
  return match;
}

/**
 * Computes coupon discount in integer paise after validating eligibility.
 */
export function evaluateCouponDiscount(params: {
  coupon: CouponRecord;
  basePricePaise: number;
  customerUsageCount: number;
  now?: Date;
}): number {
  const { coupon, basePricePaise, customerUsageCount, now = new Date() } = params;
  assertPaise(basePricePaise, "basePricePaise");

  if (!coupon.isActive) {
    throw new AppError("VALIDATION_ERROR", `Coupon ${coupon.code} is not active.`);
  }

  const nowMs = now.getTime();
  if (nowMs < new Date(coupon.validFrom).getTime()) {
    throw new AppError("VALIDATION_ERROR", `Coupon ${coupon.code} is not valid yet.`);
  }
  if (coupon.validTo && nowMs > new Date(coupon.validTo).getTime()) {
    throw new AppError("VALIDATION_ERROR", `Coupon ${coupon.code} has expired.`);
  }

  if (coupon.totalUsageLimit !== null && coupon.usageCount >= coupon.totalUsageLimit) {
    throw new AppError("VALIDATION_ERROR", `Coupon ${coupon.code} has reached its usage limit.`);
  }

  if (customerUsageCount >= coupon.perCustomerLimit) {
    throw new AppError("VALIDATION_ERROR", `You have already used coupon ${coupon.code}.`);
  }

  if (basePricePaise < coupon.minOrderPaise) {
    throw new AppError(
      "VALIDATION_ERROR",
      `Minimum order of ₹${(coupon.minOrderPaise / 100).toFixed(0)} required for ${coupon.code}.`
    );
  }

  let discountPaise = 0;
  if (coupon.discountType === "fixed") {
    discountPaise = coupon.discountValue;
  } else {
    discountPaise = Math.round((basePricePaise * coupon.discountValue) / 100);
    if (coupon.maxDiscountPaise !== null) {
      discountPaise = Math.min(discountPaise, coupon.maxDiscountPaise);
    }
  }

  return Math.min(discountPaise, basePricePaise);
}

export const PricingService = {
  async calculateQuote(
    input: QuoteRequestInput,
    customerId?: string | null
  ): Promise<PriceQuoteResult> {
    const zone = await PricingModel.findServiceZoneByPin(input.pinCode);
    if (!zone) {
      throw new AppError(
        "UNSERVICEABLE",
        `Sorry, we do not deliver to PIN code ${input.pinCode} yet. Please try another address.`
      );
    }

    const allowedWeekdays = input.weekdays.filter((w) => zone.availableWeekdays.includes(w));
    if (allowedWeekdays.length === 0) {
      throw new AppError(
        "UNSERVICEABLE",
        `PIN code ${input.pinCode} does not have delivery on your selected weekdays.`
      );
    }

    const scheduledDates = calculateScheduledDeliveryDates({
      startDate: input.startDate,
      deliveryDaysCount: input.deliveryDaysCount,
      selectedWeekdays: allowedWeekdays,
    });

    const totalMeals = scheduledDates.length * input.mealsPerDay;
    const bands = await PricingModel.listEffectiveBands();
    const band = selectVolumeBand(bands, totalMeals);

    const basePricePaise = totalMeals * band.ratePerMealPaise;
    let couponId: string | null = null;
    let couponCode: string | null = null;
    let couponDiscountPaise = 0;

    if (input.couponCode && input.couponCode.trim().length > 0) {
      const coupon = await PricingModel.findCouponByCode(input.couponCode);
      if (!coupon) {
        throw new AppError("VALIDATION_ERROR", `Coupon "${input.couponCode}" is invalid.`);
      }
      if (coupon.outletId && coupon.outletId !== zone.outletId) {
        throw new AppError(
          "VALIDATION_ERROR",
          `Coupon ${coupon.code} is not valid for ${zone.outletName}.`
        );
      }
      const customerUsage = customerId
        ? await PricingModel.countCustomerCouponUsage(coupon.id, customerId)
        : 0;
      couponDiscountPaise = evaluateCouponDiscount({
        coupon,
        basePricePaise,
        customerUsageCount: customerUsage,
      });
      couponId = coupon.id;
      couponCode = coupon.code;
    }

    // Rule 6: Add no tax or delivery fee unless configured
    const taxPaise = 0;
    const deliveryFeePaise = 0;
    const finalPayablePaise = Math.max(0, basePricePaise - couponDiscountPaise + taxPaise + deliveryFeePaise);

    return {
      outletId: zone.outletId,
      outletName: zone.outletName,
      locality: zone.locality,
      scheduledDates,
      actualDeliveryDays: scheduledDates.length,
      mealsPerDay: input.mealsPerDay,
      totalMeals,
      bandId: band.id,
      bandName: band.name,
      isProposedRate: band.isProposed,
      ratePerMealPaise: band.ratePerMealPaise,
      basePricePaise,
      couponId,
      couponCode,
      couponDiscountPaise,
      taxPaise,
      deliveryFeePaise,
      finalPayablePaise,
    };
  },

  async listAdminPricing(actorUserId: string) {
    await requireStaffPermission({
      userId: actorUserId,
      permission: "pricing.manage",
      entityType: "pricing",
      entityId: "list",
    });

    const [bands, coupons] = await Promise.all([
      PricingModel.listAllBandsAdmin(),
      PricingModel.listAllCouponsAdmin(),
    ]);

    return { bands, coupons };
  },

  async createPricingBand(actorUserId: string, input: CreatePricingBandInput): Promise<{ id: string }> {
    const staff = await requireStaffPermission({
      userId: actorUserId,
      permission: "pricing.manage",
      entityType: "pricing_band",
      entityId: input.name,
    });

    const id = await PricingModel.createPricingBand(actorUserId, input);
    const admin = createSupabaseAdminClient();
    await admin.from("audit_logs").insert({
      actor_id: actorUserId,
      actor_role: staff.roles.join(","),
      action: "pricing_band.create",
      entity_type: "pricing_band",
      entity_id: id,
      reason: input.reason,
      after_state: input,
    });

    return { id };
  },

  async createCoupon(actorUserId: string, input: CreateCouponInput): Promise<{ id: string }> {
    const staff = await requireStaffPermission({
      userId: actorUserId,
      permission: "pricing.manage",
      entityType: "coupon",
      entityId: input.code,
    });

    const id = await PricingModel.createCoupon(input);
    const admin = createSupabaseAdminClient();
    await admin.from("audit_logs").insert({
      actor_id: actorUserId,
      actor_role: staff.roles.join(","),
      action: "coupon.create",
      entity_type: "coupon",
      entity_id: id,
      reason: input.reason,
      after_state: input,
    });

    return { id };
  },
};
