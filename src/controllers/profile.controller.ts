import "server-only";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { createAddressSchema, updateProfileSchema } from "@/models/profile.model";
import { ProfileService } from "@/services/profile.service";
import { AppError, toErrorResponse } from "@/lib/errors";

const idSchema = z.string().uuid("Invalid address ID.");

export const ProfileController = {
  async getMyProfile() {
    try {
      const user = await requireAuthenticatedUser();
      const bundle = await ProfileService.getProfile(user.id, user.email, user.phone);
      return { status: 200, body: { ok: true, data: bundle } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async updateMyProfile(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = updateProfileSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid profile input.");
      }
      const bundle = await ProfileService.updateProfile(user.id, user.email, parsed.data, user.phone);
      return { status: 200, body: { ok: true, data: bundle } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async addAddress(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = createAddressSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid address.");
      }
      const result = await ProfileService.addAddress(user.id, parsed.data);
      return { status: 201, body: { ok: true, data: result } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async updateAddress(rawId: string, rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const id = idSchema.safeParse(rawId);
      if (!id.success) {
        throw new AppError("VALIDATION_ERROR", "Invalid address ID.");
      }
      const parsed = createAddressSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError(
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message ?? "Invalid address."
        );
      }
      await ProfileService.updateAddress(user.id, id.data, parsed.data);
      return { status: 200, body: { ok: true } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async removeAddress(rawId: string) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = idSchema.safeParse(rawId);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", "Invalid address ID.");
      }
      await ProfileService.removeAddress(user.id, parsed.data);
      return { status: 200, body: { ok: true } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },
};
