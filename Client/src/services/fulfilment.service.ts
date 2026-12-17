import "server-only";
import type { z } from "zod";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import {
  ALLOWED_ORDER_TRANSITIONS,
  FulfilmentModel,
  type OrderPartnerDetails,
  type OrderStatus,
  type adminUpdateOrderSchema,
} from "@/models/fulfilment.model";
import { requireStaffPermission } from "@/services/authorization.service";

export const FulfilmentService = {
  async listOrdersAdmin(actorUserId: string, statusFilter?: string) {
    await requireStaffPermission({
      userId: actorUserId,
      permission: "catalogue.manage",
      entityType: "meal_order",
      entityId: "list",
    });
    return FulfilmentModel.listOrdersAdmin(statusFilter);
  },

  async updateOrderAdmin(
    actorUserId: string,
    orderId: string,
    input: z.infer<typeof adminUpdateOrderSchema>
  ) {
    await requireStaffPermission({
      userId: actorUserId,
      permission: "catalogue.manage",
      entityType: "meal_order",
      entityId: orderId,
    });

    const existing = await FulfilmentModel.getOrderForAdmin(orderId);
    if (!existing) {
      throw new AppError("NOT_FOUND", "Order not found.");
    }

    if (input.status && input.status !== existing.status) {
      const allowed = ALLOWED_ORDER_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(input.status)) {
        throw new AppError(
          "CONFLICT",
          `Cannot transition order from ${existing.status} to ${input.status}.`
        );
      }
    }

    await FulfilmentModel.updateOrderAdmin(orderId, {
      status: input.status as OrderStatus | undefined,
      deliveryPartnerName: input.deliveryPartnerName,
      deliveryPartnerPhone: input.deliveryPartnerPhone,
    });

    logger.info("Admin updated meal_order fulfilment", {
      actorUserId,
      orderId,
      beforeStatus: existing.status,
      afterStatus: input.status ?? existing.status,
      reason: input.reason,
    });
  },

  async getOrderPartnerDetails(orderId: string): Promise<OrderPartnerDetails> {
    return FulfilmentModel.getOrderPartnerDetails(orderId);
  },
};
