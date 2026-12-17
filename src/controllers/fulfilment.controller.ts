import "server-only";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { AppError, toErrorResponse } from "@/lib/errors";
import { uuidLikeSchema } from "@/models/engagement.model";
import { adminUpdateOrderSchema } from "@/models/fulfilment.model";
import { FulfilmentService } from "@/services/fulfilment.service";

export const FulfilmentController = {
  async adminListOrders(statusFilter?: string) {
    try {
      const user = await requireAuthenticatedUser();
      const orders = await FulfilmentService.listOrdersAdmin(user.id, statusFilter);
      return { status: 200, body: { ok: true, data: { orders } } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async adminUpdateOrder(rawOrderId: string, rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const orderId = uuidLikeSchema.safeParse(rawOrderId);
      if (!orderId.success) {
        throw new AppError("VALIDATION_ERROR", "Invalid order ID.");
      }
      const parsed = adminUpdateOrderSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid order update.");
      }
      await FulfilmentService.updateOrderAdmin(user.id, orderId.data, parsed.data);
      return { status: 200, body: { ok: true } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },
};
