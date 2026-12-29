import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

const serverEnvSchema = publicEnvSchema.extend({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SUPABASE_SECRET_KEY: z.string().min(1),
  PAYMENT_PROVIDER: z.enum(["mock", "razorpay", "cashfree"]).default("mock"),
  CASHFREE_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
  CASHFREE_APP_ID: z.string().optional(),
  CASHFREE_SECRET_KEY: z.string().optional(),
  CASHFREE_API_VERSION: z.string().default("2023-08-01"),
  DELIVERY_PROVIDER: z.enum(["mock", "pidge", "uengage"]).default("mock"),
  UENGAGE_BASE_URL: z.string().url().default("https://riderapi-staging.uengage.in"),
  UENGAGE_ACCESS_TOKEN: z.string().optional(),
  UENGAGE_STORE_ID: z.string().optional(),
  POS_PROVIDER: z.enum(["mock", "petpooja", "disabled"]).default("mock"),
  NOTIFICATION_PROVIDER: z.enum(["in_app", "mock"]).default("in_app"),
  ENABLE_CONSOLIDATED_DELIVERY_BOOKING: z
    .enum(["true", "false"])
    .default("false")
    .transform((val) => val === "true"),
  MOCK_WEBHOOK_SECRET: z.string().min(8).default("dev_mock_webhook_secret_change_me"),
  CRON_SECRET: z.string().min(8).default("dev_cron_secret_change_me"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Validates public browser-safe environment variables.
 */
export function getPublicEnv(): PublicEnv {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
}

/**
 * Validates server-only environment variables and enforces production safety guards.
 * Production startup MUST fail if mock payment or mock delivery adapters are enabled.
 */
export function getServerEnv(): ServerEnv {
  const env = serverEnvSchema.parse({
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    PAYMENT_PROVIDER: process.env.PAYMENT_PROVIDER,
    CASHFREE_ENV: process.env.CASHFREE_ENV,
    CASHFREE_APP_ID: process.env.CASHFREE_APP_ID,
    CASHFREE_SECRET_KEY: process.env.CASHFREE_SECRET_KEY,
    CASHFREE_API_VERSION: process.env.CASHFREE_API_VERSION,
    DELIVERY_PROVIDER: process.env.DELIVERY_PROVIDER,
    UENGAGE_BASE_URL: process.env.UENGAGE_BASE_URL,
    UENGAGE_ACCESS_TOKEN: process.env.UENGAGE_ACCESS_TOKEN,
    UENGAGE_STORE_ID: process.env.UENGAGE_STORE_ID,
    POS_PROVIDER: process.env.POS_PROVIDER,
    NOTIFICATION_PROVIDER: process.env.NOTIFICATION_PROVIDER,
    ENABLE_CONSOLIDATED_DELIVERY_BOOKING: process.env.ENABLE_CONSOLIDATED_DELIVERY_BOOKING,
    MOCK_WEBHOOK_SECRET: process.env.MOCK_WEBHOOK_SECRET,
    CRON_SECRET: process.env.CRON_SECRET,
  });

  if (env.PAYMENT_PROVIDER === "cashfree") {
    if (!env.CASHFREE_APP_ID || !env.CASHFREE_SECRET_KEY) {
      throw new Error(
        "FATAL: CASHFREE_APP_ID and CASHFREE_SECRET_KEY are required when PAYMENT_PROVIDER=cashfree."
      );
    }
  }

  if (env.NODE_ENV === "production") {
    if (env.PAYMENT_PROVIDER === "mock") {
      throw new Error("FATAL: PAYMENT_PROVIDER=mock is forbidden in production.");
    }
    if (env.DELIVERY_PROVIDER === "mock") {
      throw new Error("FATAL: DELIVERY_PROVIDER=mock is forbidden in production.");
    }
  }

  return env;
}

/**
 * Returns true when any mock provider is active (safe to call on server without throwing if env is unconfigured).
 */
export function isDemoModeActive(): boolean {
  const payment = process.env.PAYMENT_PROVIDER ?? "mock";
  const delivery = process.env.DELIVERY_PROVIDER ?? "mock";
  const pos = process.env.POS_PROVIDER ?? "mock";
  return payment === "mock" || delivery === "mock" || pos === "mock";
}
