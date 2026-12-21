import "server-only";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import {
  autoRenewSchema,
  lifecycleActionSchema,
  swapMealSchema,
} from "@/models/subscription.model";
import { SubscriptionService } from "@/services/subscription.service";
import { AppError, toErrorResponse } from "@/lib/errors";

const uuidSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid ID.");

export const SubscriptionController = {
  async getDashboard() {
    try {
      const user = await requireAuthenticatedUser();
      const data = await SubscriptionService.getDashboard(user.id);
      return { status: 200, body: { ok: true, data } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async swapMeal(rawOrderId: string, rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsedId = uuidSchema.safeParse(rawOrderId);
      if (!parsedId.success) throw new AppError("VALIDATION_ERROR", "Invalid order ID.");

      const parsedBody = swapMealSchema.safeParse(rawBody);
      if (!parsedBody.success) {
        throw new AppError("VALIDATION_ERROR", parsedBody.error.issues[0]?.message ?? "Invalid swap request.");
      }

      const data = await SubscriptionService.swapOrderMeal({
        customerId: user.id,
        orderId: parsedId.data,
        newMealId: parsedBody.data.newMealId,
        expectedVersion: parsedBody.data.expectedVersion,
      });
      return { status: 200, body: { ok: true, data } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async lifecycle(rawSubId: string, rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsedId = uuidSchema.safeParse(rawSubId);
      if (!parsedId.success) throw new AppError("VALIDATION_ERROR", "Invalid subscription ID.");

      const parsedBody = lifecycleActionSchema.safeParse(rawBody);
      if (!parsedBody.success) {
        throw new AppError("VALIDATION_ERROR", parsedBody.error.issues[0]?.message ?? "Invalid request.");
      }

      const data = await SubscriptionService.applyLifecycleAction({
        customerId: user.id,
        subscriptionId: parsedId.data,
        ...parsedBody.data,
      });
      return { status: 200, body: { ok: true, data } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async setAutoRenew(rawSubId: string, rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsedId = uuidSchema.safeParse(rawSubId);
      if (!parsedId.success) throw new AppError("VALIDATION_ERROR", "Invalid subscription ID.");

      const parsedBody = autoRenewSchema.safeParse(rawBody);
      if (!parsedBody.success) {
        throw new AppError("VALIDATION_ERROR", "Invalid auto-renew request.");
      }

      const data = await SubscriptionService.setAutoRenew({
        customerId: user.id,
        subscriptionId: parsedId.data,
        autoRenew: parsedBody.data.autoRenew,
        explicitConsent: parsedBody.data.explicitConsent,
      });
      return { status: 200, body: { ok: true, data } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },
};
