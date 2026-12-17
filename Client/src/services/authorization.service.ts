import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppError } from "@/lib/errors";
import type { StaffRole } from "@/models/database.types";

export interface StaffContext {
  userId: string;
  roles: StaffRole[];
  outletIds: string[];
  isGlobal: boolean;
}

/**
 * Returns the staff context for a user if they are an active staff member, or null otherwise.
 * Never reads from user-editable metadata.
 */
export async function getStaffContext(userId: string): Promise<StaffContext | null> {
  const admin = createSupabaseAdminClient();
  const { data: staff, error: staffErr } = await admin
    .from("staff_users")
    .select("id, is_active")
    .eq("id", userId)
    .maybeSingle();

  if (staffErr || !staff || !staff.is_active) {
    return null;
  }

  const { data: assignments } = await admin
    .from("staff_outlet_assignments")
    .select("role_code, outlet_id")
    .eq("staff_user_id", userId);

  const roles = (assignments ?? []).map((a) => a.role_code as StaffRole);
  if (roles.length === 0) {
    return null;
  }

  const outletIds = (assignments ?? [])
    .map((a) => a.outlet_id)
    .filter((id): id is string => typeof id === "string");
  const isGlobal = (assignments ?? []).some((a) => a.outlet_id === null);

  return { userId, roles, outletIds, isGlobal };
}

/**
 * Loads staff roles and outlet scope from server-controlled tables (never user_metadata).
 * Logs a security event in audit_logs and throws FORBIDDEN if the caller lacks the required permission.
 */
export async function requireStaffPermission(params: {
  userId: string;
  permission: string;
  outletId?: string;
  entityType: string;
  entityId: string;
}): Promise<StaffContext> {
  const admin = createSupabaseAdminClient();

  const { data: staff, error: staffErr } = await admin
    .from("staff_users")
    .select("id, is_active")
    .eq("id", params.userId)
    .maybeSingle();

  if (staffErr || !staff || !staff.is_active) {
    await logDeniedSecurityAction({
      actorId: params.userId,
      actorRole: "unknown",
      action: `denied:${params.permission}`,
      entityType: params.entityType,
      entityId: params.entityId,
      reason: "User is not an active staff member",
    });
    throw new AppError("FORBIDDEN", "You do not have permission to perform this action.");
  }

  const { data: assignments } = await admin
    .from("staff_outlet_assignments")
    .select("role_code, outlet_id")
    .eq("staff_user_id", params.userId);

  const roles = (assignments ?? []).map((a) => a.role_code as StaffRole);
  const outletIds = (assignments ?? [])
    .map((a) => a.outlet_id)
    .filter((id): id is string => typeof id === "string");
  const isGlobal = (assignments ?? []).some((a) => a.outlet_id === null);

  const { data: permitted } = await admin.rpc("has_staff_permission", {
    p_user_id: params.userId,
    p_permission: params.permission,
  });

  if (!permitted) {
    await logDeniedSecurityAction({
      actorId: params.userId,
      actorRole: roles.join(",") || "none",
      action: `denied:${params.permission}`,
      entityType: params.entityType,
      entityId: params.entityId,
      reason: `Missing permission: ${params.permission}`,
    });
    throw new AppError("FORBIDDEN", "You do not have permission to perform this action.");
  }

  if (params.outletId && !isGlobal && !outletIds.includes(params.outletId)) {
    await logDeniedSecurityAction({
      actorId: params.userId,
      actorRole: roles.join(",") || "none",
      action: `denied:outlet_scope:${params.permission}`,
      entityType: params.entityType,
      entityId: params.entityId,
      reason: `Outlet ${params.outletId} outside staff assignment`,
    });
    throw new AppError("FORBIDDEN", "You do not have access to this kitchen outlet.");
  }

  return {
    userId: params.userId,
    roles,
    outletIds,
    isGlobal,
  };
}

async function logDeniedSecurityAction(entry: {
  actorId: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  reason: string;
}) {
  const admin = createSupabaseAdminClient();
  await admin.from("audit_logs").insert({
    actor_id: entry.actorId,
    actor_role: entry.actorRole,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId,
    reason: entry.reason,
  });
}
