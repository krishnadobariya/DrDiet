import "server-only";
import { fetchOutletsPageRaw, fetchSettingsPageRaw } from "@/models/settings.model";
import {
  getDynamicRolesAndStaff,
  type RoleMatrixRowDto,
  type ShellRoleDto,
  type StaffMemberDto,
} from "@/services/roles.service";

export interface AuditEntryDto {
  id: string;
  when: string;
  who: string;
  action: string;
  reason: string;
}

export interface NotificationTemplateDto {
  id: string;
  name: string;
  channel: string;
}

export interface SettingsPageDataDto {
  businessRules: {
    cutoffText: string;
    cancellationFeeRupees: number;
    gstPercent: number;
    deliveryDays: string;
    pauseLimit: string;
  };
  outletsSummary: string;
  notificationTemplates: NotificationTemplateDto[];
  auditLog: AuditEntryDto[];
  staffCount: number;
  roleMatrix: RoleMatrixRowDto[];
  roles: ShellRoleDto[];
  staffUsers: StaffMemberDto[];
  outlets: Array<{ id: string; name: string }>;
}

export interface OutletItemDto {
  id: string;
  code: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  breakfastDispatch: string;
  lunchDispatch: string;
  areas: Array<{ id: string; area: string; pincode: string }>;
  active: boolean;
}

const DEFAULT_TEMPLATES: NotificationTemplateDto[] = [
  { id: "nt-1", name: "Payment successful", channel: "In-app" },
  { id: "nt-2", name: "Payment failed", channel: "In-app" },
  { id: "nt-3", name: "Renewal reminder", channel: "In-app" },
  { id: "nt-4", name: "Cancellation approved", channel: "In-app" },
  { id: "nt-5", name: "Cancellation rejected", channel: "In-app" },
  { id: "nt-6", name: "Out for delivery", channel: "In-app" },
  { id: "nt-7", name: "Delivery failed", channel: "In-app" },
];

function formatAuditTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export async function getSettingsPageData(): Promise<SettingsPageDataDto> {
  const [raw, dynamicRoles] = await Promise.all([
    fetchSettingsPageRaw(),
    getDynamicRolesAndStaff(),
  ]);
  const staffMap = new Map(raw.staffUsers.map((s) => [s.id, s.full_name]));

  const rulesSetting = raw.settings.find((s) => s.key === "business_rules_config")?.value ?? {};
  const pricingSetting = raw.settings.find((s) => s.key === "pricing_config")?.value ?? {};
  const menuSetting = raw.settings.find((s) => s.key === "menu_schedule_config")?.value ?? {};
  const notifSetting = raw.settings.find((s) => s.key === "notification_templates")?.value ?? {};

  const savedTemplates = Array.isArray(notifSetting.templates)
    ? (notifSetting.templates as NotificationTemplateDto[])
    : DEFAULT_TEMPLATES;

  const auditLog: AuditEntryDto[] = raw.auditLogs.map((log) => ({
    id: log.id,
    when: formatAuditTime(log.created_at),
    who: log.actor_id ? (staffMap.get(log.actor_id) ?? "Admin") : "Admin",
    action: `${log.action} (${log.entity_type})`,
    reason: log.reason ?? "—",
  }));

  return {
    businessRules: {
      cutoffText:
        (rulesSetting.cutoffText as string) ??
        (menuSetting.cutoffText as string) ??
        "6 hours before dispatch",
      cancellationFeeRupees:
        typeof rulesSetting.cancellationFeePaise === "number"
          ? Math.round(rulesSetting.cancellationFeePaise / 100)
          : 200,
      gstPercent:
        typeof rulesSetting.gstPercent === "number"
          ? rulesSetting.gstPercent
          : typeof pricingSetting.gstPercent === "number"
            ? pricingSetting.gstPercent
            : 5,
      deliveryDays:
        (rulesSetting.deliveryDays as string) ??
        (menuSetting.deliveryWeekdays as string) ??
        "Mon–Fri",
      pauseLimit: (rulesSetting.pauseLimit as string) ?? "Not set",
    },
    outletsSummary:
      raw.outlets.length > 0 ? raw.outlets.map((o) => o.name).join(", ") : "No active outlets",
    notificationTemplates: savedTemplates,
    auditLog,
    staffCount: raw.staffUsers.length,
    roleMatrix: dynamicRoles.roleMatrix,
    roles: dynamicRoles.roles,
    staffUsers: dynamicRoles.staffUsers,
    outlets: raw.outlets,
  };
}

export async function getOutletsPageData(): Promise<OutletItemDto[]> {
  const raw = await fetchOutletsPageRaw();
  return raw.outlets.map((o) => {
    const areas = raw.zones
      .filter((z) => z.outlet_id === o.id)
      .map((z) => ({ id: z.id, area: z.locality, pincode: z.pin_code }));

    const bfast = raw.dispatches.find(
      (d) => d.outlet_id === o.id && d.meal_slot === "breakfast",
    );
    const lunch = raw.dispatches.find(
      (d) => d.outlet_id === o.id && d.meal_slot === "lunch",
    );

    return {
      id: o.id,
      code: o.code,
      name: o.name,
      phone: o.phone,
      address: o.address,
      city: o.city,
      state: o.state,
      pinCode: o.pin_code,
      breakfastDispatch: bfast?.dispatch_time_local?.slice(0, 5) ?? "08:00",
      lunchDispatch: lunch?.dispatch_time_local?.slice(0, 5) ?? "11:30",
      areas,
      active: o.is_active,
    };
  });
}
