import "server-only";
import { fetchRolesAndStaffRaw } from "@/models/roles.model";

export interface ShellRoleDto {
  code: string;
  label: string;
  description: string;
  userName: string;
  staffUserId: string | null;
  assignedOutletId: string | null;
  assignedOutletName: string | null;
  defaultHref: string;
  defaultLabel: string;
  allowedHrefs: string[];
  canSwitchOutlet: boolean;
}

export interface StaffMemberDto {
  id: string;
  fullName: string;
  email: string;
  isActive: boolean;
  roleCode: string;
  roleLabel: string;
  outletId: string | null;
  outletName: string;
}

export interface RoleMatrixRowDto {
  area: string;
  support: string;
  kitchen: string;
  dispatch: string;
  operations: string;
  finance: string;
  business_admin: string;
  super_admin: string;
}

const ALL_ADMIN_HREFS = [
  "/",
  "/cancellations",
  "/subscriptions",
  "/orders",
  "/meals",
  "/menus",
  "/pricing",
  "/coupons",
  "/customers",
  "/payments",
  "/support",
  "/delivery",
  "/settings/outlets",
  "/settings",
  "/reports",
  "/kitchen",
];

const DEFAULT_ROLE_ACCESS: Record<
  string,
  {
    order: number;
    defaultHref: string;
    defaultLabel: string;
    allowedHrefs: string[];
    canSwitchOutlet: boolean;
  }
> = {
  business_admin: {
    order: 1,
    defaultHref: "/",
    defaultLabel: "Overview",
    allowedHrefs: ALL_ADMIN_HREFS,
    canSwitchOutlet: true,
  },
  operations: {
    order: 2,
    defaultHref: "/",
    defaultLabel: "Overview",
    allowedHrefs: [
      "/",
      "/subscriptions",
      "/orders",
      "/menus",
      "/customers",
      "/delivery",
      "/kitchen",
      "/reports",
    ],
    canSwitchOutlet: true,
  },
  support: {
    order: 3,
    defaultHref: "/support",
    defaultLabel: "Support",
    allowedHrefs: ["/customers", "/subscriptions", "/orders", "/delivery", "/support"],
    canSwitchOutlet: false,
  },
  kitchen: {
    order: 4,
    defaultHref: "/kitchen",
    defaultLabel: "Kitchen",
    allowedHrefs: ["/orders", "/kitchen"],
    canSwitchOutlet: false,
  },
  dispatch: {
    order: 5,
    defaultHref: "/delivery",
    defaultLabel: "Delivery",
    allowedHrefs: ["/orders", "/delivery", "/customers"],
    canSwitchOutlet: false,
  },
  finance: {
    order: 6,
    defaultHref: "/payments",
    defaultLabel: "Payments & wallet",
    allowedHrefs: ["/cancellations", "/subscriptions", "/customers", "/payments", "/reports"],
    canSwitchOutlet: false,
  },
  super_admin: {
    order: 7,
    defaultHref: "/",
    defaultLabel: "Overview",
    allowedHrefs: ALL_ADMIN_HREFS,
    canSwitchOutlet: true,
  },
};

export const DEFAULT_ROLE_MATRIX: RoleMatrixRowDto[] = [
  { area: "Customers", support: "View", kitchen: "—", dispatch: "Limited", operations: "View", finance: "View", business_admin: "View", super_admin: "Full" },
  { area: "Health details", support: "View", kitchen: "Allergies", dispatch: "—", operations: "View", finance: "—", business_admin: "View", super_admin: "Full" },
  { area: "Subscriptions", support: "View", kitchen: "—", dispatch: "—", operations: "Edit", finance: "View", business_admin: "Edit", super_admin: "Full" },
  { area: "Cancellation approval", support: "—", kitchen: "—", dispatch: "—", operations: "—", finance: "Approve", business_admin: "Approve", super_admin: "Full" },
  { area: "Daily orders", support: "View", kitchen: "Edit", dispatch: "View", operations: "Edit", finance: "—", business_admin: "View", super_admin: "Full" },
  { area: "Delivery", support: "View", kitchen: "—", dispatch: "Edit", operations: "Edit", finance: "—", business_admin: "View", super_admin: "Full" },
  { area: "Payments and wallet", support: "—", kitchen: "—", dispatch: "—", operations: "—", finance: "Edit", business_admin: "View", super_admin: "Full" },
  { area: "Catalogue and pricing", support: "—", kitchen: "—", dispatch: "—", operations: "View", finance: "—", business_admin: "Edit", super_admin: "Full" },
  { area: "Roles and settings", support: "—", kitchen: "—", dispatch: "—", operations: "—", finance: "—", business_admin: "—", super_admin: "Full" },
];

export async function getDynamicRolesAndStaff(): Promise<{
  roles: ShellRoleDto[];
  staffUsers: StaffMemberDto[];
  roleMatrix: RoleMatrixRowDto[];
}> {
  const raw = await fetchRolesAndStaffRaw();
  const outletNameMap = new Map(raw.outlets.map((o) => [o.id, o.name]));
  const roleLabelMap = new Map(raw.roles.map((r) => [r.code, r.name]));

  const customAccessMap = (
    raw.rolePermissionsSetting &&
    typeof raw.rolePermissionsSetting.access === "object" &&
    raw.rolePermissionsSetting.access !== null
      ? raw.rolePermissionsSetting.access
      : {}
  ) as Record<
    string,
    {
      allowedHrefs?: string[];
      canSwitchOutlet?: boolean;
      defaultHref?: string;
      defaultLabel?: string;
    }
  >;

  const activeStaff = raw.staffUsers.filter((s) => s.is_active);

  const roles: ShellRoleDto[] = raw.roles
    .map((r) => {
      const defaults = DEFAULT_ROLE_ACCESS[r.code] ?? {
        order: 99,
        defaultHref: "/",
        defaultLabel: "Overview",
        allowedHrefs: ["/"],
        canSwitchOutlet: false,
      };
      const custom = customAccessMap[r.code];
      const matchedStaff = activeStaff.find((s) =>
        s.staff_outlet_assignments.some((a) => a.role_code === r.code)
      );
      const assignment = matchedStaff?.staff_outlet_assignments.find(
        (a) => a.role_code === r.code
      );
      const assignedOutletId = assignment?.outlet_id ?? null;

      return {
        code: r.code,
        label: r.name,
        description: r.description ?? "",
        userName: matchedStaff?.full_name ?? r.name,
        staffUserId: matchedStaff?.id ?? null,
        assignedOutletId,
        assignedOutletName: assignedOutletId
          ? (outletNameMap.get(assignedOutletId) ?? "Assigned Outlet")
          : null,
        defaultHref: custom?.defaultHref ?? defaults.defaultHref,
        defaultLabel: custom?.defaultLabel ?? defaults.defaultLabel,
        allowedHrefs:
          Array.isArray(custom?.allowedHrefs) && custom.allowedHrefs.length > 0
            ? custom.allowedHrefs
            : defaults.allowedHrefs,
        canSwitchOutlet:
          typeof custom?.canSwitchOutlet === "boolean"
            ? custom.canSwitchOutlet
            : defaults.canSwitchOutlet,
        _order: defaults.order,
      };
    })
    .sort((a, b) => a._order - b._order)
    .map(({ _order: _unused, ...rest }) => {
      void _unused;
      return rest;
    });

  const staffUsers: StaffMemberDto[] = raw.staffUsers.map((s) => {
    const primary = s.staff_outlet_assignments[0];
    const roleCode = primary?.role_code ?? "support";
    const outletId = primary?.outlet_id ?? null;
    return {
      id: s.id,
      fullName: s.full_name,
      email: s.email,
      isActive: s.is_active,
      roleCode,
      roleLabel: roleLabelMap.get(roleCode) ?? roleCode,
      outletId,
      outletName: outletId ? (outletNameMap.get(outletId) ?? "Unknown outlet") : "All Outlets",
    };
  });

  const customMatrix = raw.rolePermissionsSetting?.matrix;
  const roleMatrix = Array.isArray(customMatrix)
    ? (customMatrix as RoleMatrixRowDto[])
    : DEFAULT_ROLE_MATRIX;

  return {
    roles,
    staffUsers,
    roleMatrix,
  };
}
