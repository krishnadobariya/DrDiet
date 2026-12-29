import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import {
  addPinToOutletInDb,
  createOutletInDb,
  saveBusinessRulesInDb,
  saveNotificationTemplatesInDb,
  updateOutletInDb,
} from "@/models/settings.model";
import {
  createRoleInDb,
  createStaffUserInDb,
  toggleStaffUserActiveInDb,
  updateRolePermissionsInDb,
} from "@/models/roles.model";
import { getOutletsPageData, getSettingsPageData } from "@/services/settings.service";

const settingsActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save_rules"),
    cutoffText: z.string().trim().min(1),
    cancellationFeeRupees: z.number().int().min(0),
    gstPercent: z.number().int().min(0).max(28),
    deliveryDays: z.string().trim().min(1),
    pauseLimit: z.string().trim().min(1),
    reason: z.string().trim().min(1, "A reason is required for the audit log").max(500),
  }),
  z.object({
    action: z.literal("save_notifications"),
    templates: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        channel: z.string().min(1),
      }),
    ),
    reason: z.string().trim().min(1).default("Updated notification template channels"),
  }),
  z.object({
    action: z.literal("add_staff_user"),
    fullName: z.string().trim().min(2, "Full name is required").max(120),
    email: z.string().trim().email("Enter a valid email address"),
    roleCode: z.string().trim().min(1, "Role is required"),
    outletId: uuidLikeSchema.nullable().optional(),
  }),
  z.object({
    action: z.literal("toggle_staff_user"),
    staffUserId: uuidLikeSchema,
    isActive: z.boolean(),
  }),
  z.object({
    action: z.literal("create_role"),
    code: z
      .string()
      .trim()
      .min(2, "Role code must be at least 2 characters")
      .max(40)
      .regex(/^[a-z0-9_]+$/i, "Role code can only contain letters, numbers, and underscores"),
    name: z.string().trim().min(2, "Role name is required").max(80),
    description: z.string().trim().max(240).default(""),
    allowedHrefs: z.array(z.string().min(1)).min(1, "Select at least one section"),
    canSwitchOutlet: z.boolean().default(false),
    defaultHref: z.string().min(1).default("/"),
    defaultLabel: z.string().min(1).default("Overview"),
  }),
  z.object({
    action: z.literal("update_role_permissions"),
    roleCode: z.string().trim().min(1),
    name: z.string().trim().min(2, "Role name is required").max(80),
    description: z.string().trim().max(240).default(""),
    allowedHrefs: z.array(z.string().min(1)).min(1, "Select at least one section"),
    canSwitchOutlet: z.boolean().default(false),
    defaultHref: z.string().min(1).default("/"),
    defaultLabel: z.string().min(1).default("Overview"),
  }),
]);

const outletsActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_outlet"),
    name: z.string().trim().min(1, "Outlet name is required"),
    address: z.string().default(""),
    city: z.string().default("Bangalore"),
    state: z.string().default("Karnataka"),
    pinCode: z.string().default("560001"),
    phone: z.string().default(""),
    lunchDispatch: z.string().default("11:30"),
  }),
  z.object({
    action: z.literal("update_outlet"),
    id: uuidLikeSchema,
    name: z.string().trim().min(1),
    phone: z.string().default(""),
    address: z.string().default(""),
    breakfastDispatch: z.string().default("08:00"),
    lunchDispatch: z.string().default("11:30"),
    isActive: z.boolean(),
    reason: z.string().trim().min(1, "Reason is required for the audit log"),
  }),
  z.object({
    action: z.literal("add_pin"),
    outletId: uuidLikeSchema,
    locality: z.string().trim().min(1, "Area name is required"),
    pinCode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code"),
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

export async function handleGetSettings() {
  return getSettingsPageData();
}

export async function handleSettingsAction(body: unknown) {
  const parsed = settingsActionSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid settings payload");
  }
  const adminId = await getOptionalAdminUserId();
  if (parsed.data.action === "save_rules") {
    return saveBusinessRulesInDb({
      cutoffText: parsed.data.cutoffText,
      cancellationFeePaise: parsed.data.cancellationFeeRupees * 100,
      gstPercent: parsed.data.gstPercent,
      deliveryDays: parsed.data.deliveryDays,
      pauseLimit: parsed.data.pauseLimit,
      reason: parsed.data.reason,
      adminId,
    });
  }
  if (parsed.data.action === "add_staff_user") {
    return createStaffUserInDb({
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      roleCode: parsed.data.roleCode,
      outletId: parsed.data.outletId ?? null,
      adminId,
    });
  }
  if (parsed.data.action === "toggle_staff_user") {
    await toggleStaffUserActiveInDb({
      staffUserId: parsed.data.staffUserId,
      isActive: parsed.data.isActive,
      adminId,
    });
    return { updated: true };
  }
  if (parsed.data.action === "create_role") {
    return createRoleInDb({
      code: parsed.data.code,
      name: parsed.data.name,
      description: parsed.data.description,
      allowedHrefs: parsed.data.allowedHrefs,
      canSwitchOutlet: parsed.data.canSwitchOutlet,
      defaultHref: parsed.data.defaultHref,
      defaultLabel: parsed.data.defaultLabel,
      adminId,
    });
  }
  if (parsed.data.action === "update_role_permissions") {
    return updateRolePermissionsInDb({
      roleCode: parsed.data.roleCode,
      name: parsed.data.name,
      description: parsed.data.description,
      allowedHrefs: parsed.data.allowedHrefs,
      canSwitchOutlet: parsed.data.canSwitchOutlet,
      defaultHref: parsed.data.defaultHref,
      defaultLabel: parsed.data.defaultLabel,
      adminId,
    });
  }
  await saveNotificationTemplatesInDb({
    templates: parsed.data.templates,
    reason: parsed.data.reason,
    adminId,
  });
  return { saved: true };
}

export async function handleGetOutlets() {
  return getOutletsPageData();
}

export async function handleOutletsAction(body: unknown) {
  const parsed = outletsActionSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid outlet payload");
  }
  const adminId = await getOptionalAdminUserId();
  const payload = parsed.data;
  switch (payload.action) {
    case "create_outlet":
      return createOutletInDb({ ...payload, adminId });
    case "update_outlet":
      return updateOutletInDb({ ...payload, adminId });
    case "add_pin":
      return addPinToOutletInDb({ ...payload, adminId });
  }
}
