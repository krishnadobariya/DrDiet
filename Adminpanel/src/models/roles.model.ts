import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface RawRoleRow {
  code: string;
  name: string;
  description: string | null;
}

export interface RawStaffUserRow {
  id: string;
  full_name: string;
  email: string;
  is_active: boolean;
  staff_outlet_assignments: Array<{
    role_code: string;
    outlet_id: string | null;
  }>;
}

export async function fetchRolesAndStaffRaw() {
  const supabase = createSupabaseAdminClient();

  const [rolesRes, staffRes, outletsRes, settingsRes] = await Promise.all([
    supabase
      .from("roles")
      .select("code, name, description")
      .neq("code", "customer"),
    supabase
      .from("staff_users")
      .select("id, full_name, email, is_active, staff_outlet_assignments ( role_code, outlet_id )")
      .order("full_name", { ascending: true }),
    supabase
      .from("outlets")
      .select("id, name")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("business_settings")
      .select("key, value")
      .eq("key", "role_permissions_config")
      .maybeSingle(),
  ]);

  if (rolesRes.error) throw new Error(rolesRes.error.message);
  if (staffRes.error) throw new Error(staffRes.error.message);
  if (outletsRes.error) throw new Error(outletsRes.error.message);
  if (settingsRes.error) throw new Error(settingsRes.error.message);

  return {
    roles: (rolesRes.data ?? []) as RawRoleRow[],
    staffUsers: (staffRes.data ?? []) as unknown as RawStaffUserRow[],
    outlets: (outletsRes.data ?? []) as Array<{ id: string; name: string }>,
    rolePermissionsSetting: (settingsRes.data?.value ?? null) as Record<string, unknown> | null,
  };
}

export async function createStaffUserInDb(params: {
  fullName: string;
  email: string;
  roleCode: string;
  outletId: string | null;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();

  const { data: staff, error: staffErr } = await supabase
    .from("staff_users")
    .insert({
      full_name: params.fullName,
      email: params.email.toLowerCase(),
      is_active: true,
    })
    .select("id, full_name, email")
    .single();

  if (staffErr) throw new Error(staffErr.message);

  const { error: assignErr } = await supabase.from("staff_outlet_assignments").insert({
    staff_user_id: staff.id,
    role_code: params.roleCode,
    outlet_id: params.outletId,
  });

  if (assignErr) throw new Error(assignErr.message);

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "super_admin",
    action: "create_staff_user",
    entity_type: "staff_users",
    entity_id: staff.id,
    reason: `Assigned ${params.roleCode}${params.outletId ? ` (outlet ${params.outletId})` : " (all outlets)"}`,
    after_state: {
      full_name: staff.full_name,
      email: staff.email,
      role_code: params.roleCode,
      outlet_id: params.outletId,
    },
  });

  return staff;
}

export async function toggleStaffUserActiveInDb(params: {
  staffUserId: string;
  isActive: boolean;
  adminId: string | null;
}) {
  const supabase = createSupabaseAdminClient();

  const { error } = await supabase
    .from("staff_users")
    .update({ is_active: params.isActive, updated_at: new Date().toISOString() })
    .eq("id", params.staffUserId);

  if (error) throw new Error(error.message);

  await supabase.from("audit_logs").insert({
    actor_id: params.adminId,
    actor_role: "super_admin",
    action: params.isActive ? "activate_staff_user" : "deactivate_staff_user",
    entity_type: "staff_users",
    entity_id: params.staffUserId,
    reason: `Staff status changed to ${params.isActive ? "Active" : "Inactive"}`,
  });
}
