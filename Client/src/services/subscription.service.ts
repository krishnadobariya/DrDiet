import "server-only";
import { SubscriptionModel } from "@/models/subscription.model";
import { MealModel } from "@/models/meal.model";
import { ProfileModel } from "@/models/profile.model";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isBeforeDispatchCutoff, formatIstDate } from "@/lib/time";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";

/**
 * Pure helper verifying whether an automatic renewal charge may be initiated (AC-09).
 */
export function canInitiateAutoRenewal(subscription: {
  status: string;
  autoRenew: boolean;
  autoRenewConsentAt: string | null;
}): boolean {
  return (
    subscription.status === "active" &&
    subscription.autoRenew === true &&
    subscription.autoRenewConsentAt !== null
  );
}

export const SubscriptionService = {
  async ensureUpcomingOrdersGenerated(subscriptionId: string): Promise<void> {
    try {
      const admin = createSupabaseAdminClient();
      const { data: schedules } = await admin
        .from("subscription_schedules")
        .select("service_date, meal_slot")
        .eq("subscription_id", subscriptionId)
        .eq("status", "scheduled")
        .order("service_date", { ascending: true })
        .limit(6);

      let rows = (schedules ?? []) as Array<{ service_date: string; meal_slot: string }>;
      const uniqueDates = Array.from(new Set(rows.map((s) => s.service_date)));
      for (const d of uniqueDates) {
        await admin.rpc("generate_daily_orders_for_date", { p_service_date: d });
      }

      const { data: existingOrders } = await admin
        .from("meal_orders")
        .select("id")
        .eq("subscription_id", subscriptionId)
        .limit(6);

      if ((existingOrders ?? []).length < 6) {
        const { data: subRow, error: subErr } = await admin
          .from("subscriptions")
          .select("customer_id, outlet_id, address_id, delivery_preference, start_date")
          .eq("id", subscriptionId)
          .maybeSingle();
        if (subErr || !subRow) {
          if (subErr) logger.warn("ensureUpcomingOrdersGenerated sub lookup failed", { error: subErr.message });
          return;
        }

        if (rows.length < 6) {
          const base = new Date(`${subRow.start_date as string}T00:00:00Z`);
          rows = [0, 1, 2, 3, 4, 5].map((offset) => {
            const d = new Date(base.getTime() + offset * 86400000);
            return { service_date: d.toISOString().slice(0, 10), meal_slot: "lunch" };
          });
        }

        const { data: addr } = await admin
          .from("addresses")
          .select("*")
          .eq("id", subRow.address_id as string)
          .maybeSingle();

        const defaultHourBySlot: Record<string, string> = {
          breakfast: "08:00:00+05:30",
          lunch: "12:00:00+05:30",
          snack: "16:00:00+05:30",
          dinner: "19:30:00+05:30",
        };

        const inserts = rows.map((r) => {
          const timePart = defaultHourBySlot[r.meal_slot] ?? "12:00:00+05:30";
          const dispatchMs = new Date(`${r.service_date}T${timePart}`).getTime();
          const cutoffIso = new Date(dispatchMs - 6 * 60 * 60 * 1000).toISOString();
          return {
            subscription_id: subscriptionId,
            customer_id: subRow.customer_id,
            outlet_id: subRow.outlet_id,
            service_date: r.service_date,
            meal_slot: r.meal_slot,
            dispatch_time: new Date(dispatchMs).toISOString(),
            cutoff_at: cutoffIso,
            status: "scheduled",
            delivery_preference: subRow.delivery_preference ?? "separate",
            address_snapshot: addr ?? {},
          };
        });

        const { error: upsertErr } = await admin.from("meal_orders").upsert(inserts, {
          onConflict: "subscription_id,service_date,meal_slot",
          ignoreDuplicates: true,
        });
        if (upsertErr) {
          logger.warn("ensureUpcomingOrdersGenerated upsert failed", { error: upsertErr.message });
        }
      }

      // Assign default compatible meals to any orders missing meal_selections
      const { data: subOrders } = await admin
        .from("meal_orders")
        .select("id, customer_id, meal_slot, meal_selections ( id )")
        .eq("subscription_id", subscriptionId)
        .order("service_date", { ascending: true })
        .limit(12);

      const unassigned = (subOrders ?? []).filter((o) => !o.meal_selections);
      if (unassigned.length > 0) {
        const customerId = unassigned[0]?.customer_id as string;
        const profile = await ProfileModel.getBundle(customerId, null);
        const excludedSet = new Set(profile.selectedAllergenIds);
        const allMeals = await MealModel.listActiveMeals();
        const safeMeals = allMeals.filter(
          (m) => !m.allergens.some((a) => excludedSet.has(a.id))
        );
        const userDietSlug = allMeals.find(
          (m) => m.diet.id === profile.profile.dietaryPreferenceId
        )?.diet.slug;

        const dietFiltered = profile.profile.dietaryPreferenceId
          ? safeMeals.filter((m) => {
              if (userDietSlug === "veg") return m.diet.slug === "veg";
              if (userDietSlug === "egg_inclusive") {
                return m.diet.slug === "veg" || m.diet.slug === "egg_inclusive";
              }
              return true;
            })
          : safeMeals;
        const pool = dietFiltered.length > 0 ? dietFiltered : safeMeals;

        if (pool.length > 0) {
          for (let i = 0; i < unassigned.length; i += 1) {
            const ord = unassigned[i];
            if (!ord) continue;
            const slotMatches = pool.filter(
              (m) => m.category.slug.toLowerCase() === String(ord.meal_slot).toLowerCase()
            );
            const candidates = slotMatches.length >= 2 ? slotMatches : pool;
            const picked = candidates[i % candidates.length];
            if (!picked) continue;

            await admin.from("meal_selections").upsert(
              {
                meal_order_id: ord.id,
                meal_id: picked.id,
                meal_snapshot: {
                  id: picked.id,
                  code: picked.code,
                  name: picked.name,
                  category: picked.category.name,
                  imageUrls: picked.imageUrls,
                },
                allergen_snapshot: picked.allergens.map((a) => a.name),
                nutrition_snapshot: picked.nutrition ?? {},
                selected_by: customerId,
              },
              { onConflict: "meal_order_id", ignoreDuplicates: true }
            );
          }
        }
      }
    } catch (err) {
      logger.warn("ensureUpcomingOrdersGenerated failed", {
        error: err instanceof Error ? err.message : "unknown",
      });
    }
  },

  async getDashboard(customerId: string) {
    const bundle = await SubscriptionModel.getCustomerDashboard(customerId);
    if (
      bundle.subscription?.status === "active" &&
      (bundle.orders.length < 6 || bundle.orders.some((o) => !o.meal))
    ) {
      await this.ensureUpcomingOrdersGenerated(bundle.subscription.id);
      return SubscriptionModel.getCustomerDashboard(customerId);
    }
    return bundle;
  },

  async swapOrderMeal(params: {
    customerId: string;
    orderId: string;
    newMealId: string;
    expectedVersion: number;
    now?: Date;
  }) {
    const order = await SubscriptionModel.getOrderForCustomer(params.customerId, params.orderId);
    if (!order) {
      throw new AppError("NOT_FOUND", "Meal order not found.");
    }

    if (["locked", "in_preparation", "prepared", "dispatched", "delivered", "cancelled"].includes(order.status)) {
      throw new AppError("CUTOFF_LOCKED", "This meal is already locked and cannot be changed.");
    }

    // Rule 10 & AC-06: Check 6-hour cutoff at request time (never rely on cron)
    const dispatchTime = new Date(order.dispatch_time);
    if (!isBeforeDispatchCutoff(dispatchTime, params.now)) {
      throw new AppError(
        "CUTOFF_LOCKED",
        "Meal changes lock 6 hours before dispatch time. Contact support for urgent help."
      );
    }

    // Rule 9 & AC-04: Allergen check before swap
    const [meal, profile] = await Promise.all([
      MealModel.getActiveMealById(params.newMealId),
      ProfileModel.getBundle(params.customerId, null),
    ]);

    if (!meal) {
      throw new AppError("NOT_FOUND", "Selected meal is not available.");
    }

    const excludedSet = new Set(profile.selectedAllergenIds);
    const conflictingAllergen = meal.allergens.find((a) => excludedSet.has(a.id));
    if (conflictingAllergen) {
      throw new AppError(
        "VALIDATION_ERROR",
        `Cannot swap to ${meal.name} because it contains ${conflictingAllergen.name}.`
      );
    }

    // Optimistic concurrency check (AC-05)
    const updated = await SubscriptionModel.updateMealSelectionWithVersion({
      orderId: order.id,
      expectedVersion: params.expectedVersion,
      newMealId: meal.id,
      mealSnapshot: {
        code: meal.code,
        name: meal.name,
        category: meal.category.name,
        imageUrls: meal.imageUrls,
      },
      allergenSnapshot: meal.allergens.map((a) => a.name),
      nutritionSnapshot: meal.nutrition ?? {},
      actorId: params.customerId,
    });

    if (!updated) {
      throw new AppError(
        "CONFLICT",
        "This meal was updated elsewhere. Please refresh and try again."
      );
    }

    return { orderId: order.id, newVersion: params.expectedVersion + 1, mealName: meal.name };
  },

  async setAutoRenew(params: {
    customerId: string;
    subscriptionId: string;
    autoRenew: boolean;
    explicitConsent: boolean;
  }) {
    const sub = await SubscriptionModel.getSubscriptionForCustomer(
      params.customerId,
      params.subscriptionId
    );
    if (!sub) {
      throw new AppError("NOT_FOUND", "Subscription not found.");
    }

    if (params.autoRenew && !params.explicitConsent) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Please confirm consent before turning on automatic renewal."
      );
    }

    const consentAt = params.autoRenew ? new Date().toISOString() : null;
    await SubscriptionModel.updateAutoRenew(sub.id, params.autoRenew, consentAt);
    return { autoRenew: params.autoRenew, consentAt };
  },

  async applyLifecycleAction(params: {
    customerId: string;
    subscriptionId: string;
    action: "pause" | "resume" | "skip" | "upgrade_request" | "downgrade_request";
    orderId?: string;
    startDate?: string;
    endDate?: string;
    reason?: string;
    now?: Date;
  }) {
    const sub = await SubscriptionModel.getSubscriptionForCustomer(
      params.customerId,
      params.subscriptionId
    );
    if (!sub) {
      throw new AppError("NOT_FOUND", "Subscription not found.");
    }

    const admin = createSupabaseAdminClient();
    const todayIst = formatIstDate(params.now ?? new Date());

    if (params.action === "pause") {
      if (sub.status !== "active") {
        throw new AppError("VALIDATION_ERROR", "Only active subscriptions can be paused.");
      }
      await admin
        .from("subscriptions")
        .update({ status: "paused", updated_at: new Date().toISOString() })
        .eq("id", sub.id);

      await SubscriptionModel.recordLifecycleAction({
        subscriptionId: sub.id,
        actionType: "pause",
        startDate: params.startDate ?? todayIst,
        endDate: params.endDate,
        status: "applied_demo",
        reason: params.reason ?? "Customer paused subscription (DEMO policy)",
        actorId: params.customerId,
      });
      return { status: "paused" };
    }

    if (params.action === "resume") {
      if (sub.status !== "paused") {
        throw new AppError("VALIDATION_ERROR", "Only paused subscriptions can be resumed.");
      }
      await admin
        .from("subscriptions")
        .update({ status: "active", updated_at: new Date().toISOString() })
        .eq("id", sub.id);

      await SubscriptionModel.recordLifecycleAction({
        subscriptionId: sub.id,
        actionType: "resume",
        startDate: params.startDate ?? todayIst,
        status: "applied_demo",
        reason: params.reason ?? "Customer resumed subscription",
        actorId: params.customerId,
      });
      return { status: "active" };
    }

    if (params.action === "skip") {
      if (!params.orderId) {
        throw new AppError("VALIDATION_ERROR", "Please select a meal order to skip.");
      }
      const order = await SubscriptionModel.getOrderForCustomer(params.customerId, params.orderId);
      if (!order) {
        throw new AppError("NOT_FOUND", "Meal order not found.");
      }
      if (["skipped", "cancelled", "delivered"].includes(order.status)) {
        throw new AppError("VALIDATION_ERROR", "This meal cannot be skipped.");
      }
      if (!isBeforeDispatchCutoff(new Date(order.dispatch_time), params.now)) {
        throw new AppError(
          "CUTOFF_LOCKED",
          "Skip is blocked within 6 hours of dispatch time."
        );
      }

      await admin
        .from("meal_orders")
        .update({ status: "skipped", updated_at: new Date().toISOString() })
        .eq("id", order.id);

      const snapshotRaw = sub.subscription_pricing_snapshots;
      const finalPaidPaise = Array.isArray(snapshotRaw)
        ? (snapshotRaw[0]?.final_paid_paise ?? 0)
        : (snapshotRaw?.final_paid_paise ?? 0);
      const creditedPaise =
        finalPaidPaise > 0 && sub.total_meals_purchased > 0
          ? Math.round(finalPaidPaise / sub.total_meals_purchased)
          : 0;

      if (creditedPaise > 0) {
        await admin
          .from("wallets")
          .upsert({ customer_id: params.customerId }, { onConflict: "customer_id" });

        const { data: wallet } = await admin
          .from("wallets")
          .select("id")
          .eq("customer_id", params.customerId)
          .maybeSingle();

        if (wallet?.id) {
          const serviceDateIst = formatIstDate(new Date(order.dispatch_time));
          await admin.rpc("post_wallet_transaction", {
            p_wallet_id: wallet.id,
            p_direction: "credit",
            p_amount_paise: creditedPaise,
            p_source: "cancellation_credit",
            p_source_id: order.id,
            p_reason: `Skipped meal refund (${serviceDateIst})`,
            p_idempotency_key: `skip_meal_credit_${order.id}`,
            p_actor_id: params.customerId,
          });
        }

        if (sub.meals_remaining > 0) {
          await admin
            .from("subscriptions")
            .update({
              meals_remaining: Math.max(0, sub.meals_remaining - 1),
              updated_at: new Date().toISOString(),
            })
            .eq("id", sub.id);
        }
      }

      await SubscriptionModel.recordLifecycleAction({
        subscriptionId: sub.id,
        actionType: "skip",
        startDate: todayIst,
        status: "applied_demo",
        reason: params.reason ?? `Skipped order ${order.id}`,
        actorId: params.customerId,
      });
      return { skippedOrderId: order.id, creditedPaise };
    }

    // Upgrade / Downgrade: capture request only until proration rules (D-07) are approved
    await SubscriptionModel.recordLifecycleAction({
      subscriptionId: sub.id,
      actionType: params.action,
      startDate: todayIst,
      status: "pending_review",
      reason: params.reason ?? "Customer requested plan change",
      actorId: params.customerId,
    });
    return { requestCaptured: true, status: "pending_review" };
  },
};
