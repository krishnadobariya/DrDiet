import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  saveCitySchema,
  sendMobileOtpSchema,
  sendOtpSchema,
  verifyMobileOtpSchema,
  verifyOtpSchema,
} from "@/controllers/auth.controller";
import { MockTwilioOtpAdapter } from "@/integrations/auth/smsOtp.provider";
import { createAddressSchema, updateProfileSchema } from "@/models/profile.model";
import { NUTRITION_DISCLAIMER_TEXT } from "@/services/profile.service";

describe("Phase 3 auth & profile validation", () => {
  it("validates mobile OTP schemas, 3-attempt countdown, and DEMO 111111 Twilio mock", async () => {
    expect(sendMobileOtpSchema.safeParse({ phone: "9621824345" }).success).toBe(true);
    expect(sendMobileOtpSchema.safeParse({ phone: "12345" }).success).toBe(false);

    expect(verifyMobileOtpSchema.safeParse({ phone: "9621824345", token: "111111" }).success).toBe(true);
    expect(verifyMobileOtpSchema.safeParse({ phone: "9621824345", token: "111" }).success).toBe(false);
    expect(saveCitySchema.safeParse({ city: "Bangalore" }).success).toBe(true);

    const adapter = new MockTwilioOtpAdapter();
    expect(await adapter.sendOtp("+919621824345")).toEqual({ sent: true, demo: true });
    expect(await adapter.verifyOtp("+919621824345", "999999")).toEqual({
      valid: false,
      attemptsLeft: 2,
    });
    expect(await adapter.verifyOtp("+919621824345", "111111")).toEqual({
      valid: true,
      attemptsLeft: 3,
    });
  });

  it("validates email OTP schemas", () => {
    expect(sendOtpSchema.safeParse({ email: "user@example.com" }).success).toBe(true);
    expect(sendOtpSchema.safeParse({ email: "not-an-email" }).success).toBe(false);

    expect(verifyOtpSchema.safeParse({ email: "user@example.com", token: "123456" }).success).toBe(true);
    expect(verifyOtpSchema.safeParse({ email: "user@example.com", token: "12" }).success).toBe(false);
  });

  it("validates profile update and 6-digit Indian PIN codes", () => {
    const validProfile = updateProfileSchema.safeParse({
      fullName: "Asha Rao",
      phone: "+91 9876543210",
      allergenIds: [],
      acceptDisclaimer: true,
    });
    expect(validProfile.success).toBe(true);

    const badPin = createAddressSchema.safeParse({
      label: "Home",
      recipientName: "Asha Rao",
      phone: "9876543210",
      line1: "42 MG Road",
      locality: "Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "5600",
    });
    expect(badPin.success).toBe(false);

    const goodPin = createAddressSchema.safeParse({
      label: "Home",
      recipientName: "Asha Rao",
      phone: "9876543210",
      line1: "42 MG Road",
      locality: "Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560038",
    });
    expect(goodPin.success).toBe(true);
  });

  it("includes the required nutrition disclaimer text", () => {
    expect(NUTRITION_DISCLAIMER_TEXT).toContain("not medical diagnosis");
  });
});
