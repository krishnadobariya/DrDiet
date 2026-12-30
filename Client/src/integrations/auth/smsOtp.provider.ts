import "server-only";
import { logger } from "@/lib/logger";

export interface SmsOtpProvider {
  readonly providerName: "mock_twilio" | "twilio";
  sendOtp(phoneE164: string): Promise<{ sent: boolean; demo: boolean }>;
  verifyOtp(phoneE164: string, code: string): Promise<{
    valid: boolean;
    attemptsLeft: number;
  }>;
}

export const DEMO_STATIC_MOBILE_OTP = "111111";
export const MAX_OTP_ATTEMPTS = 3;

const attemptMap = new Map<string, number>();

/**
 * DEMO Mobile OTP adapter (Twilio-ready).
 * Uses static OTP "111111" in non-production until live Twilio Verify is connected.
 * Tracks up to 3 wrong attempts per OTP send.
 */
export class MockTwilioOtpAdapter implements SmsOtpProvider {
  public readonly providerName = "mock_twilio" as const;

  async sendOtp(phoneE164: string): Promise<{ sent: boolean; demo: boolean }> {
    if (process.env.NODE_ENV === "production" && process.env.ENABLE_DEMO_SMS_OTP !== "true") {
      throw new Error("FATAL: MockTwilioOtpAdapter cannot be used in production.");
    }
    attemptMap.set(phoneE164, MAX_OTP_ATTEMPTS);
    logger.info("DEMO Mobile OTP sent (Twilio mock)", { phoneLast4: phoneE164.slice(-4) });
    return { sent: true, demo: true };
  }

  async verifyOtp(
    phoneE164: string,
    code: string
  ): Promise<{ valid: boolean; attemptsLeft: number }> {
    if (process.env.NODE_ENV === "production" && process.env.ENABLE_DEMO_SMS_OTP !== "true") {
      throw new Error("FATAL: MockTwilioOtpAdapter cannot be used in production.");
    }

    const remaining = attemptMap.get(phoneE164) ?? MAX_OTP_ATTEMPTS;
    if (remaining <= 0) {
      return { valid: false, attemptsLeft: 0 };
    }

    if (code.trim() === DEMO_STATIC_MOBILE_OTP) {
      attemptMap.delete(phoneE164);
      return { valid: true, attemptsLeft: MAX_OTP_ATTEMPTS };
    }

    const nextRemaining = Math.max(0, remaining - 1);
    attemptMap.set(phoneE164, nextRemaining);
    return { valid: false, attemptsLeft: nextRemaining };
  }
}

export function getSmsOtpProvider(): SmsOtpProvider {
  const mode = process.env.SMS_OTP_PROVIDER ?? "mock";
  if (mode === "mock") {
    return new MockTwilioOtpAdapter();
  }
  throw new Error("Live Twilio adapter is not configured yet. Set Twilio credentials first.");
}
