import "server-only";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { AppError, toErrorResponse } from "@/lib/errors";
import {
  adminSendNotificationSchema,
  markNotificationReadSchema,
  rateMealSchema,
  uuidLikeSchema,
} from "@/models/engagement.model";
import { EngagementService } from "@/services/engagement.service";
import { ProfileService } from "@/services/profile.service";

export const EngagementController = {
  async rateOrder(rawOrderId: string, rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const orderId = uuidLikeSchema.safeParse(rawOrderId);
      if (!orderId.success) {
        throw new AppError("VALIDATION_ERROR", "Invalid order ID.");
      }
      const parsed = rateMealSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid rating.");
      }
      const rating = await EngagementService.submitMealRating({
        customerId: user.id,
        orderId: orderId.data,
        mealId: parsed.data.mealId ?? null,
        stars: parsed.data.stars,
        tags: parsed.data.tags,
        comment: parsed.data.comment,
      });
      return { status: 200, body: { ok: true, data: rating } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async listNotifications() {
    try {
      const user = await requireAuthenticatedUser();
      const notifications = await EngagementService.listNotifications(user.id);
      return { status: 200, body: { ok: true, data: { notifications } } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async markNotificationsRead(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = markNotificationReadSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", "Invalid notification request.");
      }
      await EngagementService.markNotificationsRead(user.id, parsed.data.notificationId);
      return { status: 200, body: { ok: true } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async getReferrals() {
    try {
      const user = await requireAuthenticatedUser();
      const profile = await ProfileService.getProfile(user.id, user.email, user.phone);
      const summary = await EngagementService.getReferralSummary(
        user.id,
        profile.customer.fullName
      );
      return { status: 200, body: { ok: true, data: summary } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async adminListRatings() {
    try {
      const user = await requireAuthenticatedUser();
      const ratings = await EngagementService.listAdminRatings(user.id);
      return { status: 200, body: { ok: true, data: { ratings } } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async adminSendNotification(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = adminSendNotificationSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid payload.");
      }
      await EngagementService.sendAdminNotification(user.id, parsed.data);
      return { status: 201, body: { ok: true } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async adminListReferrals() {
    try {
      const user = await requireAuthenticatedUser();
      const referrals = await EngagementService.listAdminReferrals(user.id);
      return { status: 200, body: { ok: true, data: { referrals } } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async adminRewardReferral(rawReferralId: string) {
    try {
      const user = await requireAuthenticatedUser();
      const referralId = uuidLikeSchema.safeParse(rawReferralId);
      if (!referralId.success) {
        throw new AppError("VALIDATION_ERROR", "Invalid referral ID.");
      }
      await EngagementService.markReferralRewarded(user.id, referralId.data);
      return { status: 200, body: { ok: true } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },
};
