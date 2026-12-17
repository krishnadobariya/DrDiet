import "server-only";
import { z } from "zod";
import { isDemoModeActive } from "@/lib/config/env";

export const systemStatusRecordSchema = z.object({
  appName: z.string(),
  environment: z.enum(["development", "test", "production"]),
  timezone: z.literal("Asia/Kolkata"),
  currency: z.literal("INR"),
  demoMode: z.boolean(),
  adapters: z.object({
    payment: z.string(),
    delivery: z.string(),
    pos: z.string(),
    notification: z.string(),
  }),
});

export type SystemStatusRecord = z.infer<typeof systemStatusRecordSchema>;

export const SystemStatusModel = {
  getSnapshot(): SystemStatusRecord {
    const envName =
      process.env.NODE_ENV === "production"
        ? "production"
        : process.env.NODE_ENV === "test"
          ? "test"
          : "development";

    return systemStatusRecordSchema.parse({
      appName: "Dr Diet Subscription Platform",
      environment: envName,
      timezone: "Asia/Kolkata",
      currency: "INR",
      demoMode: isDemoModeActive(),
      adapters: {
        payment: process.env.PAYMENT_PROVIDER ?? "mock",
        delivery: process.env.DELIVERY_PROVIDER ?? "mock",
        pos: process.env.POS_PROVIDER ?? "mock",
        notification: process.env.NOTIFICATION_PROVIDER ?? "in_app",
      },
    });
  },
};
