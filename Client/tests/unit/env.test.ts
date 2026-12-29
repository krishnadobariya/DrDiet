import { afterEach, describe, expect, it } from "vitest";
import { getServerEnv } from "@/lib/config/env";

describe("env production safety guard", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("throws if PAYMENT_PROVIDER=mock in production", () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "production",
      NEXT_PUBLIC_APP_URL: "https://drdiet.example.com",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
      SUPABASE_SECRET_KEY: "sb_secret_test",
      PAYMENT_PROVIDER: "mock",
      DELIVERY_PROVIDER: "pidge",
    };

    expect(() => getServerEnv()).toThrow(/PAYMENT_PROVIDER=mock/);
  });

  it("throws if DELIVERY_PROVIDER=mock in production", () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "production",
      NEXT_PUBLIC_APP_URL: "https://drdiet.example.com",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
      SUPABASE_SECRET_KEY: "sb_secret_test",
      PAYMENT_PROVIDER: "razorpay",
      DELIVERY_PROVIDER: "mock",
    };

    expect(() => getServerEnv()).toThrow(/DELIVERY_PROVIDER=mock/);
  });

  it("throws if PAYMENT_PROVIDER=cashfree without Cashfree keys", () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "development",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
      SUPABASE_SECRET_KEY: "sb_secret_test",
      PAYMENT_PROVIDER: "cashfree",
      DELIVERY_PROVIDER: "mock",
    };

    expect(() => getServerEnv()).toThrow(/CASHFREE_APP_ID/);
  });
});
