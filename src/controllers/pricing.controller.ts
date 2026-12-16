import "server-only";
import { getCurrentUser, requireAuthenticatedUser } from "@/lib/auth/session";
import {
  createCouponSchema,
  createPricingBandSchema,
  quoteRequestSchema,
} from "@/models/pricing.model";
import { PricingService } from "@/services/pricing.service";
import { AppError, toErrorResponse } from "@/lib/errors";

export const PricingController = {
  async getQuote(rawBody: unknown) {
    try {
      const parsed = quoteRequestSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid plan details.");
      }

      const user = await getCurrentUser();
      const quote = await PricingService.calculateQuote(parsed.data, user?.id ?? null);
      return { status: 200, body: { ok: true, data: quote } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async listAdminPricing() {
    try {
      const user = await requireAuthenticatedUser();
      const data = await PricingService.listAdminPricing(user.id);
      return { status: 200, body: { ok: true, data } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async createPricingBand(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = createPricingBandSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid price band.");
      }
      const result = await PricingService.createPricingBand(user.id, parsed.data);
      return { status: 201, body: { ok: true, data: result } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async createCoupon(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = createCouponSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid coupon.");
      }
      const result = await PricingService.createCoupon(user.id, parsed.data);
      return { status: 201, body: { ok: true, data: result } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },
};
