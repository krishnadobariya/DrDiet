import "server-only";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { AuthService } from "@/services/auth.service";
import { AppError, toErrorResponse } from "@/lib/errors";
import { logger } from "@/lib/logger";

export const sendOtpSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export const verifyOtpSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  token: z.string().trim().min(6, "Please enter the 6-digit code.").max(8),
  fullName: z.string().trim().max(100).optional(),
});

export const sendMobileOtpSchema = z.object({
  phone: z.string().trim().regex(/^\d{10}$/, "Please enter a valid 10-digit mobile number."),
});

export const verifyMobileOtpSchema = z.object({
  phone: z.string().trim().regex(/^\d{10}$/, "Please enter a valid 10-digit mobile number."),
  token: z.string().trim().regex(/^\d{6}$/, "Please enter the 6-digit OTP."),
  fullName: z.string().trim().max(100).optional(),
});

export const saveCitySchema = z.object({
  city: z.string().trim().min(2, "Please select your city.").max(80),
});

export const AuthController = {
  async sendMobileOtp(rawBody: unknown) {
    try {
      const parsed = sendMobileOtpSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid mobile number.");
      }
      const result = await AuthService.sendMobileOtp(parsed.data.phone);
      return { status: 200, body: { ok: true, ...result } };
    } catch (error) {
      logger.warn("Send mobile OTP failed", { error: error instanceof Error ? error.message : "unknown" });
      return toErrorResponse(error);
    }
  },

  async verifyMobileOtp(rawBody: unknown) {
    try {
      const parsed = verifyMobileOtpSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid OTP.");
      }
      const result = await AuthService.verifyMobileOtp(parsed.data);
      return { status: 200, body: { ok: true, user: result } };
    } catch (error) {
      logger.warn("Verify mobile OTP failed", { error: error instanceof Error ? error.message : "unknown" });
      return toErrorResponse(error);
    }
  },

  async saveCity(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = saveCitySchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Please select a city.");
      }
      const data = await AuthService.saveCustomerCity(user.id, parsed.data.city);
      return { status: 200, body: { ok: true, data } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async sendOtp(rawBody: unknown) {
    try {
      const parsed = sendOtpSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid email.");
      }

      const result = await AuthService.sendEmailOtp(parsed.data.email);
      return { status: 200, body: { ok: true, ...result } };
    } catch (error) {
      logger.warn("Send OTP failed", { error: error instanceof Error ? error.message : "unknown" });
      return toErrorResponse(error);
    }
  },

  async verifyOtp(rawBody: unknown) {
    try {
      const parsed = verifyOtpSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid code.");
      }

      const result = await AuthService.verifyEmailOtp(parsed.data);
      return { status: 200, body: { ok: true, user: result } };
    } catch (error) {
      logger.warn("Verify OTP failed", { error: error instanceof Error ? error.message : "unknown" });
      return toErrorResponse(error);
    }
  },

  async logout() {
    try {
      await AuthService.logout();
      return { status: 200, body: { ok: true } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },
};
