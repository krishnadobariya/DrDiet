import "server-only";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const uuidLikeSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid ID.");

export const rateMealSchema = z.object({
  stars: z.number().int().min(1).max(5),
  tags: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
  comment: z.string().trim().max(400).optional(),
  mealId: uuidLikeSchema.nullable().optional(),
});

export const markNotificationReadSchema = z.object({
  notificationId: uuidLikeSchema.optional(),
  all: z.boolean().optional(),
});

export const adminSendNotificationSchema = z.object({
  customerId: uuidLikeSchema,
  category: z.enum(["Orders", "Plan", "Offers"]),
  icon: z.enum(["truck", "clock", "renew", "swap", "wallet"]).default("truck"),
  title: z.string().trim().min(2).max(120),
  body: z.string().trim().min(2).max(400),
});

export interface MealRatingItem {
  id: string;
  customerId: string;
  mealOrderId: string | null;
  mealId: string | null;
  stars: number;
  tags: string[];
  comment: string | null;
  createdAt: string;
}

export interface CustomerNotificationItem {
  id: string;
  category: "Orders" | "Plan" | "Offers";
  icon: "truck" | "clock" | "renew" | "swap" | "wallet";
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface ReferralRecord {
  id: string;
  referrerCustomerId: string;
  referralCode: string;
  referredLabel: string | null;
  status: "pending" | "completed" | "rewarded";
  rewardPaise: number;
  createdAt: string;
}

export interface ReferralSummary {
  referralCode: string;
  joinedCount: number;
  pendingCount: number;
  earnedPaise: number;
  records: ReferralRecord[];
}

export const EngagementModel = {
  async upsertRating(params: {
    customerId: string;
    orderId: string;
    mealId: string | null;
    stars: number;
    tags: string[];
    comment?: string;
  }): Promise<MealRatingItem> {
    const supabase = await createSupabaseServerClient();
    const { data: existing } = await supabase
      .from("meal_ratings")
      .select("id")
      .eq("customer_id", params.customerId)
      .eq("meal_order_id", params.orderId)
      .maybeSingle();

    const payload = {
      customer_id: params.customerId,
      meal_order_id: params.orderId,
      meal_id: params.mealId,
      stars: params.stars,
      tags: params.tags,
      comment: params.comment ?? null,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = existing
      ? await supabase
          .from("meal_ratings")
          .update(payload)
          .eq("id", existing.id)
          .select("id, customer_id, meal_order_id, meal_id, stars, tags, comment, created_at")
          .single()
      : await supabase
          .from("meal_ratings")
          .insert(payload)
          .select("id, customer_id, meal_order_id, meal_id, stars, tags, comment, created_at")
          .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Could not save rating.");
    }

    if (params.mealId) {
      const admin = createSupabaseAdminClient();
      const reviewComment = [
        params.tags.length > 0 ? params.tags.join(", ") : "",
        params.comment?.trim() ?? "",
      ]
        .filter(Boolean)
        .join(" — ");

      await admin.from("customer_reviews").upsert(
        {
          customer_id: params.customerId,
          meal_order_id: params.orderId,
          meal_id: params.mealId,
          rating: params.stars,
          comment: reviewComment || null,
          moderation_status: "pending",
        },
        { onConflict: "meal_order_id" }
      );
    }

    return {
      id: data.id,
      customerId: data.customer_id,
      mealOrderId: data.meal_order_id,
      mealId: data.meal_id,
      stars: data.stars,
      tags: Array.isArray(data.tags) ? data.tags : [],
      comment: data.comment,
      createdAt: data.created_at,
    };
  },

  async listCustomerRatings(customerId: string): Promise<MealRatingItem[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("meal_ratings")
      .select("id, customer_id, meal_order_id, meal_id, stars, tags, comment, created_at")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false });

    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id,
      customerId: row.customer_id,
      mealOrderId: row.meal_order_id,
      mealId: row.meal_id,
      stars: row.stars,
      tags: Array.isArray(row.tags) ? row.tags : [],
      comment: row.comment,
      createdAt: row.created_at,
    }));
  },

  async listAdminRatings(): Promise<MealRatingItem[]> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("meal_ratings")
      .select("id, customer_id, meal_order_id, meal_id, stars, tags, comment, created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id,
      customerId: row.customer_id,
      mealOrderId: row.meal_order_id,
      mealId: row.meal_id,
      stars: row.stars,
      tags: Array.isArray(row.tags) ? row.tags : [],
      comment: row.comment,
      createdAt: row.created_at,
    }));
  },

  async listNotifications(customerId: string): Promise<CustomerNotificationItem[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("customer_notifications")
      .select("id, category, icon, title, body, is_read, created_at")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id,
      category: row.category as CustomerNotificationItem["category"],
      icon: row.icon as CustomerNotificationItem["icon"],
      title: row.title,
      body: row.body,
      isRead: Boolean(row.is_read),
      createdAt: row.created_at,
    }));
  },

  async markNotificationsRead(customerId: string, notificationId?: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("customer_notifications")
      .update({ is_read: true })
      .eq("customer_id", customerId);

    if (notificationId) {
      query = query.eq("id", notificationId);
    }

    await query;
  },

  async createNotificationAdmin(input: z.infer<typeof adminSendNotificationSchema>): Promise<void> {
    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("customer_notifications").insert({
      customer_id: input.customerId,
      category: input.category,
      icon: input.icon,
      title: input.title,
      body: input.body,
    });
    if (error) {
      throw new Error(error.message);
    }
  },

  async listReferrals(customerId: string): Promise<ReferralRecord[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("referrals")
      .select("id, referrer_customer_id, referral_code, referred_label, status, reward_paise, created_at")
      .eq("referrer_customer_id", customerId)
      .order("created_at", { ascending: false });

    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id,
      referrerCustomerId: row.referrer_customer_id,
      referralCode: row.referral_code,
      referredLabel: row.referred_label,
      status: row.status as ReferralRecord["status"],
      rewardPaise: row.reward_paise,
      createdAt: row.created_at,
    }));
  },

  async listAdminReferrals(): Promise<ReferralRecord[]> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("referrals")
      .select("id, referrer_customer_id, referral_code, referred_label, status, reward_paise, created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id,
      referrerCustomerId: row.referrer_customer_id,
      referralCode: row.referral_code,
      referredLabel: row.referred_label,
      status: row.status as ReferralRecord["status"],
      rewardPaise: row.reward_paise,
      createdAt: row.created_at,
    }));
  },

  async updateReferralStatusAdmin(referralId: string, status: "completed" | "rewarded"): Promise<void> {
    const admin = createSupabaseAdminClient();
    const { error } = await admin
      .from("referrals")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", referralId);
    if (error) {
      throw new Error(error.message);
    }
  },
};
