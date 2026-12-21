import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import {
  addMealToScheduleInDb,
  addServiceZoneInDb,
  copyLastWeekMenuInDb,
  markMealUnavailableInDb,
  publishWeekMenuInDb,
  removeMealFromScheduleInDb,
  restoreMealAvailabilityInDb,
  saveDispatchAndConfigInDb,
  toggleServiceZoneInDb,
} from "@/models/menus.model";
import { getMenusPageData } from "@/services/menus.service";

const querySchema = z.object({
  weekStart: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  outletId: uuidLikeSchema.nullable().optional(),
});

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add_meal"),
    outletId: uuidLikeSchema,
    serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    mealSlot: z.enum(["breakfast", "lunch", "dinner", "snack"]),
    mealId: uuidLikeSchema,
    isPublished: z.boolean().default(false),
  }),
  z.object({
    action: z.literal("remove_meal"),
    scheduleId: uuidLikeSchema,
  }),
  z.object({
    action: z.literal("publish_week"),
    outletId: uuidLikeSchema.nullable(),
    weekStartIst: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    weekEndIst: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  z.object({
    action: z.literal("copy_last_week"),
    outletId: uuidLikeSchema.nullable(),
    weekStartIst: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
  z.object({
    action: z.literal("save_schedule"),
    outletId: uuidLikeSchema,
    breakfastDispatch: z.string().min(1),
    lunchDispatch: z.string().min(1),
    breakfastWindow: z.string().min(1),
    lunchWindow: z.string().min(1),
    cutoffText: z.string().min(1),
    deliveryWeekdays: z.string().min(1),
  }),
  z.object({
    action: z.literal("add_zone"),
    outletId: uuidLikeSchema,
    locality: z.string().trim().min(1, "Area name is required").max(120),
    pinCode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code"),
  }),
  z.object({
    action: z.literal("toggle_zone"),
    zoneId: uuidLikeSchema,
    isServiceable: z.boolean(),
  }),
  z.object({
    action: z.literal("mark_unavailable"),
    outletId: uuidLikeSchema,
    mealId: uuidLikeSchema,
    serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    reason: z.string().trim().min(1, "Reason is required").max(300),
  }),
  z.object({
    action: z.literal("restore_availability"),
    availabilityId: uuidLikeSchema,
  }),
]);

async function getOptionalAdminUserId(): Promise<string | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function handleGetMenus(rawWeekStart: string | null, rawOutletId: string | null) {
  const parsed = querySchema.safeParse({
    weekStart: rawWeekStart || null,
    outletId: rawOutletId && rawOutletId !== "all" ? rawOutletId : null,
  });

  return getMenusPageData({
    weekStart: parsed.success ? (parsed.data.weekStart ?? null) : null,
    outletId: parsed.success ? (parsed.data.outletId ?? null) : null,
  });
}

export async function handleMenusAction(body: unknown) {
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid menus action payload");
  }

  const adminId = await getOptionalAdminUserId();
  const payload = parsed.data;

  switch (payload.action) {
    case "add_meal":
      return addMealToScheduleInDb(payload);
    case "remove_meal":
      await removeMealFromScheduleInDb(payload.scheduleId);
      return { removed: true };
    case "publish_week":
      await publishWeekMenuInDb({ ...payload, adminId });
      return { published: true };
    case "copy_last_week": {
      const count = await copyLastWeekMenuInDb(payload);
      return { copiedCount: count };
    }
    case "save_schedule":
      await saveDispatchAndConfigInDb({ ...payload, adminId });
      return { saved: true };
    case "add_zone":
      return addServiceZoneInDb(payload);
    case "toggle_zone":
      return toggleServiceZoneInDb(payload.zoneId, payload.isServiceable);
    case "mark_unavailable":
      return markMealUnavailableInDb({ ...payload, adminId });
    case "restore_availability":
      await restoreMealAvailabilityInDb(payload.availabilityId);
      return { restored: true };
  }
}
