import "server-only";
import { SubscriptionModel } from "@/models/subscription.model";
import { MealModel } from "@/models/meal.model";
import { ProfileModel } from "@/models/profile.model";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isBeforeDispatchCutoff, formatIstDate } from "@/lib/time";
import { AppError } from "@/lib/errors";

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
  async getDashboard(customerId: string) {
    return SubscriptionModel.getCustomerDashboard(customerId);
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
      mealSnapshot: { code: meal.code, name: meal.name, category: meal.category.name },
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

      await SubscriptionModel.recordLifecycleAction({
        subscriptionId: sub.id,
        actionType: "skip",
        startDate: todayIst,
        status: "applied_demo",
        reason: params.reason ?? `Skipped order ${order.id}`,
        actorId: params.customerId,
      });
      return { skippedOrderId: order.id };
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
