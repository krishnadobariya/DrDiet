import "server-only";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import {
  adminWalletAdjustSchema,
  requestCancellationSchema,
  reviewCancellationSchema,
} from "@/models/wallet.model";
import { WalletService } from "@/services/wallet.service";
import { AppError, toErrorResponse } from "@/lib/errors";

const uuidSchema = z.string().uuid("Invalid ID.");

export const WalletController = {
  async getMyWallet() {
    try {
      const user = await requireAuthenticatedUser();
      const data = await WalletService.getCustomerWalletAndCancellations(user.id);
      return { status: 200, body: { ok: true, data } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async requestCancellation(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = requestCancellationSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid request.");
      }
      const data = await WalletService.submitCancellationRequest(
        user.id,
        parsed.data.subscriptionId,
        parsed.data.reason
      );
      return { status: 201, body: { ok: true, data } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async listAdminCancellations() {
    try {
      const user = await requireAuthenticatedUser();
      const data = await WalletService.listAdminCancellations(user.id);
      return { status: 200, body: { ok: true, data } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async reviewCancellation(rawId: string, rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsedId = uuidSchema.safeParse(rawId);
      if (!parsedId.success) throw new AppError("VALIDATION_ERROR", "Invalid request ID.");

      const parsedBody = reviewCancellationSchema.safeParse(rawBody);
      if (!parsedBody.success) {
        throw new AppError("VALIDATION_ERROR", parsedBody.error.issues[0]?.message ?? "Invalid review input.");
      }

      const data = await WalletService.reviewCancellation({
        actorUserId: user.id,
        requestId: parsedId.data,
        ...parsedBody.data,
      });
      return { status: 200, body: { ok: true, data } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async adminAdjustWallet(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = adminWalletAdjustSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid wallet adjustment.");
      }

      const data = await WalletService.adminAdjustWallet({
        actorUserId: user.id,
        ...parsed.data,
      });
      return { status: 200, body: { ok: true, data } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },
};
