import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";

const uuidLike = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid UUID.");

export const swapMealSchema = z.object({
  newMealId: uuidLike,
  expectedVersion: z.number().int().min(1),
});

export const lifecycleActionSchema = z.object({
  action: z.enum(["pause", "resume", "skip", "upgrade_request", "downgrade_request"]),
  orderId: uuidLike.optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  reason: z.string().trim().max(250).optional(),
});

export const autoRenewSchema = z.object({
  autoRenew: z.boolean(),
  explicitConsent: z.boolean().default(false),
});

export interface DashboardOrderItem {
  id: string;
  serviceDate: string;
  mealSlot: string;
  dispatchTime: string;
  cutoffAt: string;
  status: string;
  deliveryPreference: string;
  version: number;
  meal: {
    id: string;
    name: string;
    caloriesKcal: number | null;
    proteinG: number | null;
    imageUrl: string | null;
  } | null;
}

export interface DashboardBundle {
  subscription: {
    id: string;
    status: string;
    mealsPurchased: number;
    mealsRemaining: number;
    startDate: string;
    endDate: string;
    deliveryPreference: string;
    autoRenew: boolean;
    autoRenewConsentAt: string | null;
    bandName: string | null;
    finalPaidPaise: number | null;
  } | null;
  orders: DashboardOrderItem[];
}

export const SubscriptionModel = {
  async getCustomerDashboard(customerId: string): Promise<DashboardBundle> {
    const supabase = await createSupabaseServerClient();

    const { data: sub } = await supabase
      .from("subscriptions")
      .select(
        "id, status, total_meals_purchased, meals_remaining, start_date, end_date, delivery_preference, auto_renew, auto_renew_consent_at, subscription_pricing_snapshots ( band_name, final_paid_paise )"
      )
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!sub) {
      return { subscription: null, orders: [] };
    }

    const snap = sub.subscription_pricing_snapshots as unknown as
      | { band_name: string; final_paid_paise: number }
      | null;

    const { data: orders, error: ordersErr } = await supabase
      .from("meal_orders")
      .select(
        "id, service_date, meal_slot, dispatch_time, cutoff_at, status, delivery_preference, version, meal_selections ( meal_id, meal_snapshot, nutrition_snapshot, meals ( image_urls ) )"
      )
      .eq("subscription_id", sub.id)
      .order("service_date", { ascending: true })
      .limit(28);

    if (ordersErr) {
      logger.warn("getCustomerDashboard meal_orders query failed", { error: ordersErr.message });
    }

    const mappedOrders: DashboardOrderItem[] = (orders ?? []).map((o) => {
      const sel = o.meal_selections as unknown as {
        meal_id: string;
        meal_snapshot: { name?: string; imageUrls?: string[] };
        nutrition_snapshot: { caloriesKcal?: number; proteinG?: number };
        meals?: { image_urls?: string[] } | null;
      } | null;

      return {
        id: o.id as string,
        serviceDate: o.service_date as string,
        mealSlot: o.meal_slot as string,
        dispatchTime: o.dispatch_time as string,
        cutoffAt: o.cutoff_at as string,
        status: o.status as string,
        deliveryPreference: o.delivery_preference as string,
        version: o.version as number,
        meal: sel
          ? {
              id: sel.meal_id,
              name: sel.meal_snapshot?.name ?? "Selected Meal",
              caloriesKcal: sel.nutrition_snapshot?.caloriesKcal ?? null,
              proteinG: sel.nutrition_snapshot?.proteinG ?? null,
              imageUrl:
                sel.meal_snapshot?.imageUrls?.[0] ?? sel.meals?.image_urls?.[0] ?? null,
            }
          : null,
      };
    });

    return {
      subscription: {
        id: sub.id as string,
        status: sub.status as string,
        mealsPurchased: sub.total_meals_purchased as number,
        mealsRemaining: sub.meals_remaining as number,
        startDate: sub.start_date as string,
        endDate: sub.end_date as string,
        deliveryPreference: sub.delivery_preference as string,
        autoRenew: Boolean(sub.auto_renew),
        autoRenewConsentAt: (sub.auto_renew_consent_at as string | null) ?? null,
        bandName: snap?.band_name ?? null,
        finalPaidPaise: snap?.final_paid_paise ?? null,
      },
      orders: mappedOrders,
    };
  },

  async getOrderForCustomer(customerId: string, orderId: string) {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("meal_orders")
      .select("id, customer_id, subscription_id, dispatch_time, cutoff_at, status, version")
      .eq("id", orderId)
      .eq("customer_id", customerId)
      .maybeSingle();
    return data as {
      id: string;
      customer_id: string;
      subscription_id: string;
      dispatch_time: string;
      cutoff_at: string;
      status: string;
      version: number;
    } | null;
  },

  async updateMealSelectionWithVersion(params: {
    orderId: string;
    expectedVersion: number;
    newMealId: string;
    mealSnapshot: Record<string, unknown>;
    allergenSnapshot: string[];
    nutritionSnapshot: Record<string, unknown>;
    actorId: string;
  }): Promise<boolean> {
    const admin = createSupabaseAdminClient();

    const { data: updatedOrder, error: verErr } = await admin
      .from("meal_orders")
      .update({
        version: params.expectedVersion + 1,
        status: "confirmed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.orderId)
      .eq("version", params.expectedVersion)
      .select("id")
      .maybeSingle();

    if (verErr || !updatedOrder) {
      return false;
    }

    await admin.from("meal_selections").upsert(
      {
        meal_order_id: params.orderId,
        meal_id: params.newMealId,
        meal_snapshot: params.mealSnapshot,
        allergen_snapshot: params.allergenSnapshot,
        nutrition_snapshot: params.nutritionSnapshot,
        selected_by: params.actorId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "meal_order_id" }
    );

    return true;
  },

  async getSubscriptionForCustomer(customerId: string, subscriptionId: string) {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("subscriptions")
      .select(
        "id, customer_id, status, total_meals_purchased, meals_remaining, auto_renew, subscription_pricing_snapshots ( final_paid_paise )"
      )
      .eq("id", subscriptionId)
      .eq("customer_id", customerId)
      .maybeSingle();
    return data as {
      id: string;
      customer_id: string;
      status: string;
      total_meals_purchased: number;
      meals_remaining: number;
      auto_renew: boolean;
      subscription_pricing_snapshots:
        | { final_paid_paise: number }
        | Array<{ final_paid_paise: number }>
        | null;
    } | null;
  },

  async updateAutoRenew(subscriptionId: string, autoRenew: boolean, consentAt: string | null) {
    const admin = createSupabaseAdminClient();
    await admin
      .from("subscriptions")
      .update({
        auto_renew: autoRenew,
        auto_renew_consent_at: consentAt,
        updated_at: new Date().toISOString(),
      })
      .eq("id", subscriptionId);
  },

  async recordLifecycleAction(params: {
    subscriptionId: string;
    actionType: "pause" | "skip" | "resume" | "upgrade_request" | "downgrade_request";
    startDate: string;
    endDate?: string;
    status: string;
    reason?: string;
    actorId: string;
  }) {
    const admin = createSupabaseAdminClient();
    await admin.from("subscription_pause_skip_records").insert({
      subscription_id: params.subscriptionId,
      action_type: params.actionType,
      start_date: params.startDate,
      end_date: params.endDate ?? null,
      status: params.status,
      reason: params.reason ?? null,
      actor_id: params.actorId,
    });
  },
};
