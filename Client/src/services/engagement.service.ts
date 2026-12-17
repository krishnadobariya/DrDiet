import "server-only";
import {
  EngagementModel,
  type CustomerNotificationItem,
  type MealRatingItem,
  type ReferralSummary,
  type adminSendNotificationSchema,
} from "@/models/engagement.model";
import { requireStaffPermission } from "@/services/authorization.service";
import type { z } from "zod";

export const EngagementService = {
  async submitMealRating(params: {
    customerId: string;
    orderId: string;
    mealId: string | null;
    stars: number;
    tags: string[];
    comment?: string;
  }): Promise<MealRatingItem> {
    return EngagementModel.upsertRating(params);
  },

  async getCustomerRatings(customerId: string): Promise<MealRatingItem[]> {
    return EngagementModel.listCustomerRatings(customerId);
  },

  async listNotifications(customerId: string): Promise<CustomerNotificationItem[]> {
    return EngagementModel.listNotifications(customerId);
  },

  async markNotificationsRead(customerId: string, notificationId?: string): Promise<void> {
    await EngagementModel.markNotificationsRead(customerId, notificationId);
  },

  async getReferralSummary(customerId: string, customerName: string): Promise<ReferralSummary> {
    const firstWord =
      customerName
        .trim()
        .split(/\s+/)[0]
        ?.replace(/[^a-zA-Z0-9]/g, "")
        .toUpperCase() || "DRDIET";
    const referralCode = `${firstWord.slice(0, 8)}500`;
    const records = await EngagementModel.listReferrals(customerId);

    const joinedCount = records.filter((r) => r.status === "completed" || r.status === "rewarded").length;
    const pendingCount = records.filter((r) => r.status === "pending").length;
    const earnedPaise = records
      .filter((r) => r.status === "rewarded")
      .reduce((acc, r) => acc + r.rewardPaise, 0);

    return {
      referralCode,
      joinedCount,
      pendingCount,
      earnedPaise,
      records,
    };
  },

  async listAdminRatings(actorUserId: string) {
    await requireStaffPermission({
      userId: actorUserId,
      permission: "catalogue.manage",
      entityType: "meal_rating",
      entityId: "list",
    });
    return EngagementModel.listAdminRatings();
  },

  async sendAdminNotification(
    actorUserId: string,
    input: z.infer<typeof adminSendNotificationSchema>
  ) {
    await requireStaffPermission({
      userId: actorUserId,
      permission: "catalogue.manage",
      entityType: "customer_notification",
      entityId: input.customerId,
    });
    await EngagementModel.createNotificationAdmin(input);
  },

  async listAdminReferrals(actorUserId: string) {
    await requireStaffPermission({
      userId: actorUserId,
      permission: "wallet.adjust",
      entityType: "referral",
      entityId: "list",
    });
    return EngagementModel.listAdminReferrals();
  },

  async markReferralRewarded(actorUserId: string, referralId: string) {
    await requireStaffPermission({
      userId: actorUserId,
      permission: "wallet.adjust",
      entityType: "referral",
      entityId: referralId,
    });
    await EngagementModel.updateReferralStatusAdmin(referralId, "rewarded");
  },
};
