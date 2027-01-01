"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";
import { FormModal } from "@/components/FormModal";
import { showAdminToast } from "@/components/AdminToast";
import { useAdminShell } from "@/components/AdminOutletContext";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  NotificationTemplateDto,
  SettingsPageDataDto,
} from "@/services/settings.service";
import type { ShellRoleDto } from "@/services/roles.service";

const ADMIN_SECTION_OPTIONS: Array<{ href: string; label: string }> = [
  { href: "/", label: "Overview" },
  { href: "/cancellations", label: "Cancellation approvals" },
  { href: "/subscriptions", label: "Subscriptions" },
  { href: "/orders", label: "Daily orders" },
  { href: "/meals", label: "Catalogue" },
  { href: "/menus", label: "Menus" },
  { href: "/pricing", label: "Pricing" },
  { href: "/coupons", label: "Coupons" },
  { href: "/customers", label: "Customers" },
  { href: "/payments", label: "Payments & wallet" },
  { href: "/support", label: "Support" },
  { href: "/delivery", label: "Delivery" },
  { href: "/settings/outlets", label: "Outlets" },
  { href: "/reports", label: "Reports" },
  { href: "/kitchen", label: "Kitchen" },
  { href: "/settings", label: "Settings & audit" },
];

interface SettingsViewProps {
  initialData: SettingsPageDataDto;
}

export function SettingsView({ initialData }: SettingsViewProps) {
  const { refreshShellMeta } = useAdminShell();
  const [data, setData] = useState<SettingsPageDataDto>(initialData);
  const [cutoffText, setCutoffText] = useState(initialData.businessRules.cutoffText);
  const [cancelFee, setCancelFee] = useState(
    String(initialData.businessRules.cancellationFeeRupees),
  );
  const [gstPercent, setGstPercent] = useState(String(initialData.businessRules.gstPercent));
  const [deliveryDays, setDeliveryDays] = useState(initialData.businessRules.deliveryDays);
  const [pauseLimit, setPauseLimit] = useState(initialData.businessRules.pauseLimit);
  const [rulesReason, setRulesReason] = useState("");
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [confirmRulesOpen, setConfirmRulesOpen] = useState(false);

  const [auditSearch, setAuditSearch] = useState("");
  const [editingTemplate, setEditingTemplate] = useState<NotificationTemplateDto | null>(null);
  const [templateChannel, setTemplateChannel] = useState("");
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffRoleCode, setStaffRoleCode] = useState(
    initialData.roles[0]?.code ?? "business_admin",
  );
  const [staffOutletId, setStaffOutletId] = useState<string>("");
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<ShellRoleDto | null>(null);
  const [roleName, setRoleName] = useState("");
  const [roleCodeInput, setRoleCodeInput] = useState("");
  const [roleDesc, setRoleDesc] = useState("");
  const [roleAllowedHrefs, setRoleAllowedHrefs] = useState<string[]>(["/"]);
  const [roleCanSwitchOutlet, setRoleCanSwitchOutlet] = useState(false);
  const [busy, setBusy] = useState(false);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as SettingsPageDataDto;
      setData(json);
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null =
      null;
    try {
      const supabase = createSupabaseBrowserClient();
      const handleRealtime = () => {
        void refreshSettings();
      };
      channel = supabase
        .channel("admin-settings-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "audit_logs" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "business_settings" }, handleRealtime)
        .subscribe();
    } catch {
      // Ignore realtime init errors
    }
    return () => {
      if (channel) {
        try {
          const supabase = createSupabaseBrowserClient();
          void supabase.removeChannel(channel);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [refreshSettings]);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return data.auditLog;
    return data.auditLog.filter(
      (a) =>
        a.who.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q),
    );
  }, [data.auditLog, auditSearch]);

  const saveBusinessRules = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_rules",
          cutoffText: cutoffText.trim(),
          cancellationFeeRupees: Math.max(0, Number.parseInt(cancelFee, 10) || 0),
          gstPercent: Math.min(28, Math.max(0, Number.parseInt(gstPercent, 10) || 0)),
          deliveryDays: deliveryDays.trim(),
          pauseLimit: pauseLimit.trim(),
          reason: rulesReason.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to save business rules");

      setConfirmRulesOpen(false);
      setRulesReason("");
      setRulesError(null);
      showAdminToast("Business rules saved", "Recorded in Supabase business_settings & audit_logs.");
      await refreshSettings();
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Failed to save rules", "error");
    } finally {
      setBusy(false);
    }
  };

  const openNewRoleModal = () => {
    setEditingRole(null);
    setRoleName("");
    setRoleCodeInput("");
    setRoleDesc("");
    setRoleAllowedHrefs(["/", "/orders"]);
    setRoleCanSwitchOutlet(false);
    setRoleModalOpen(true);
  };

  const openEditRoleModal = (role: ShellRoleDto) => {
    setEditingRole(role);
    setRoleName(role.label);
    setRoleCodeInput(role.code);
    setRoleDesc(role.description);
    setRoleAllowedHrefs(role.allowedHrefs.length > 0 ? role.allowedHrefs : ["/"]);
    setRoleCanSwitchOutlet(role.canSwitchOutlet);
    setRoleModalOpen(true);
  };

  const toggleRoleHref = (href: string) => {
    setRoleAllowedHrefs((prev) =>
      prev.includes(href) ? prev.filter((h) => h !== href) : [...prev, href],
    );
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (roleAllowedHrefs.length === 0) {
      showAdminToast("Select at least one section", "Choose at least one page for this role.");
      return;
    }

    const firstAllowed = ADMIN_SECTION_OPTIONS.find((opt) => roleAllowedHrefs.includes(opt.href));
    const defaultHref = firstAllowed?.href ?? roleAllowedHrefs[0] ?? "/";
    const defaultLabel = firstAllowed?.label ?? "Overview";

    setBusy(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingRole
            ? {
                action: "update_role_permissions",
                roleCode: editingRole.code,
                name: roleName.trim(),
                description: roleDesc.trim(),
                allowedHrefs: roleAllowedHrefs,
                canSwitchOutlet: roleCanSwitchOutlet,
                defaultHref,
                defaultLabel,
              }
            : {
                action: "create_role",
                code: roleCodeInput.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_"),
                name: roleName.trim(),
                description: roleDesc.trim(),
                allowedHrefs: roleAllowedHrefs,
                canSwitchOutlet: roleCanSwitchOutlet,
                defaultHref,
                defaultLabel,
              },
        ),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to save role");

      setRoleModalOpen(false);
      showAdminToast(
        editingRole ? "Permissions updated" : "Role created",
        `${roleName.trim()} saved and active in Adminpanel.`,
      );
      await Promise.all([refreshSettings(), refreshShellMeta()]);
    } catch (err) {
      showAdminToast("Failed to save role", err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  const saveTemplateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate || busy) return;
    setBusy(true);
    try {
      const updated = data.notificationTemplates.map((t) =>
        t.id === editingTemplate.id ? { ...t, channel: templateChannel } : t,
      );
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_notifications",
          templates: updated,
          reason: `Updated ${editingTemplate.name} channel to ${templateChannel}`,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to save notification template");

      setEditingTemplate(null);
      showAdminToast("Notification template updated", `${editingTemplate.name}: ${templateChannel}`);
      await refreshSettings();
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Failed to save template", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleAddStaffUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_staff_user",
          fullName: staffName.trim(),
          email: staffEmail.trim(),
          roleCode: staffRoleCode,
          outletId: staffOutletId || null,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to add staff user");

      setAddUserOpen(false);
      setStaffName("");
      setStaffEmail("");
      setStaffOutletId("");
      showAdminToast("Staff user added", "Saved to Supabase staff_users & role assignments.");
      await Promise.all([refreshSettings(), refreshShellMeta()]);
    } catch (err) {
      showAdminToast("Failed to add staff user", err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStaffActive = async (staffUserId: string, nextActive: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_staff_user",
          staffUserId,
          isActive: nextActive,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to update staff status");
      showAdminToast("Staff updated", `Status set to ${nextActive ? "Active" : "Inactive"}.`);
      await Promise.all([refreshSettings(), refreshShellMeta()]);
    } catch (err) {
      showAdminToast("Update failed", err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  const handleExportAudit = () => {
    if (filteredAudit.length === 0) {
      showAdminToast("No audit entries", "Nothing to export.");
      return;
    }
    const headers = ["When", "Who", "Action", "Reason"];
    const rows = filteredAudit.map((a) => [a.when, a.who, a.action, a.reason]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `drdiet-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showAdminToast("Audit log exported", `${filteredAudit.length} entries downloaded.`);
  };

  return (
    <div className="grid w-full grid-cols-1 items-start gap-3.5 lg:grid-cols-[1fr_320px]">
      {/* Left Column */}
      <div className="space-y-3.5">
        {/* Roles and permissions */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold text-[#1a1818]">Roles and permissions</h2>
              <span className="rounded-full bg-[#dcfce7] px-2.5 py-0.5 text-[10.5px] font-medium text-[#15803d]">
                Active ({data.staffCount} staff)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openNewRoleModal}
                className="cursor-pointer rounded-full bg-[#414c3c] px-3.5 py-1 text-[11.5px] font-medium text-white hover:bg-[#343d30]"
              >
                + New role
              </button>
              <button
                type="button"
                onClick={() => setAddUserOpen(true)}
                className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1 text-[11.5px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
              >
                + Add user
              </button>
              <Link
                href="/settings/outlets"
                className="rounded-full border border-[#d6cfc0] px-3.5 py-1 text-[11.5px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
              >
                Manage outlets →
              </Link>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                  <th className="pb-2">Area</th>
                  <th className="pb-2">Support</th>
                  <th className="pb-2">Kitchen</th>
                  <th className="pb-2">Dispatch</th>
                  <th className="pb-2">Operations</th>
                  <th className="pb-2">Finance</th>
                  <th className="pb-2">Business</th>
                  <th className="pb-2">Super</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {data.roleMatrix.map((r) => (
                  <tr key={r.area}>
                    <td className="py-2 font-medium text-[#1a1818]">{r.area}</td>
                    <td className="py-2 text-[#5a6554]">{r.support}</td>
                    <td className="py-2 text-[#5a6554]">{r.kitchen}</td>
                    <td className="py-2 text-[#5a6554]">{r.dispatch}</td>
                    <td className="py-2 text-[#5a6554]">{r.operations}</td>
                    <td className="py-2 text-[#5a6554]">{r.finance}</td>
                    <td className="py-2 text-[#5a6554]">{r.business_admin}</td>
                    <td className="py-2 font-semibold text-[#1a1818]">{r.super_admin}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 border-t border-[#ebe0c9] pt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8d887e]">
              Roles &amp; access ({data.roles.length})
            </p>
            <div className="mt-2 divide-y divide-[#ebe0c9]/60">
              {data.roles.map((role) => (
                <div
                  key={role.code}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-[12px]"
                >
                  <div>
                    <span className="font-medium text-[#1a1818]">{role.label}</span>
                    <span className="ml-2 rounded bg-[#f8f4ec] px-1.5 py-0.5 font-mono text-[10.5px] text-[#5a6554]">
                      {role.code}
                    </span>
                    {role.description ? (
                      <span className="ml-2 text-[11px] text-[#7b7b7b]">{role.description}</span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#f2f5f1] px-2.5 py-0.5 text-[10.5px] font-medium text-[#414c3c]">
                      {role.allowedHrefs.length} sections
                    </span>
                    <span className="rounded-full bg-[#f8f4ec] px-2.5 py-0.5 text-[10.5px] font-medium text-[#5a6554]">
                      {role.canSwitchOutlet ? "All outlets" : "Assigned outlet"}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditRoleModal(role)}
                      className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3 py-0.5 text-[11px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
                    >
                      Edit permissions
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {data.staffUsers.length > 0 ? (
            <div className="mt-4 border-t border-[#ebe0c9] pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8d887e]">
                Assigned staff ({data.staffUsers.length})
              </p>
              <div className="mt-2 divide-y divide-[#ebe0c9]/60">
                {data.staffUsers.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-[12px]"
                  >
                    <div>
                      <span className="font-medium text-[#1a1818]">{u.fullName}</span>
                      <span className="ml-2 text-[#7b7b7b]">{u.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#f8f4ec] px-2.5 py-0.5 text-[11px] font-medium text-[#414c3c]">
                        {u.roleLabel}
                      </span>
                      <span className="text-[11px] text-[#7b7b7b]">{u.outletName}</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleStaffActive(u.id, !u.isActive)}
                        className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${
                          u.isActive
                            ? "bg-[#dcfce7] text-[#15803d]"
                            : "bg-[#f3f4f6] text-[#6b7280]"
                        }`}
                      >
                        {u.isActive ? "Active" : "Inactive"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {/* Live Audit Log */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#1a1818]">Audit log</h2>
            <div className="flex items-center gap-2">
              <input
                type="search"
                aria-label="Search audit log"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search audit log"
                className="h-8 w-[185px] rounded-xl border border-[#e2ddd0] bg-[#fcfaf6] px-3 text-[12px] focus:border-[#414c3c] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={handleExportAudit}
                className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-3.5 py-1 text-[11.5px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
              >
                Export
              </button>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto">
            {filteredAudit.length === 0 ? (
              <p className="py-6 text-center text-[12px] text-[#7b7b7b]">
                No audit log entries recorded yet.
              </p>
            ) : (
              <table className="w-full min-w-[540px] text-left text-[12px]">
                <thead>
                  <tr className="border-b border-[#ebe0c9] text-[10.5px] font-medium text-[#8d887e]">
                    <th className="pb-2">When</th>
                    <th className="pb-2">Who</th>
                    <th className="pb-2">Action</th>
                    <th className="pb-2">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebe0c9]/70">
                  {filteredAudit.slice(0, 25).map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-2 text-[#7b7b7b]">{entry.when}</td>
                      <td className="py-2 font-medium text-[#1a1818]">{entry.who}</td>
                      <td className="py-2 text-[#1a1818]">{entry.action}</td>
                      <td className="py-2 text-[#5a6554]">{entry.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <p className="mt-2.5 text-[10.5px] text-[#8d887e]">
            Entries cannot be edited or deleted.
          </p>
        </section>
      </div>

      {/* Right Column */}
      <aside className="space-y-3.5">
        {/* Business rules */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white p-4">
          <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Business rules</h2>
          <div className="mt-3 space-y-2.5">
            <div>
              <label className="block text-[10.5px] text-[#7b7b7b]">
                Change and cancel cut-off
              </label>
              <input
                type="text"
                value={cutoffText}
                onChange={(e) => setCutoffText(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Cancellation fee (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={cancelFee}
                  onChange={(e) => setCancelFee(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">GST (%)</label>
                <input
                  type="number"
                  min={0}
                  max={28}
                  value={gstPercent}
                  onChange={(e) => setGstPercent(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Delivery days</label>
                <input
                  type="text"
                  value={deliveryDays}
                  onChange={(e) => setDeliveryDays(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Pause limit</label>
                <input
                  type="text"
                  value={pauseLimit}
                  onChange={(e) => setPauseLimit(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] text-[#7b7b7b]">Outlets</span>
                <Link
                  href="/settings/outlets"
                  className="text-[10.5px] font-medium text-[#414c3c] hover:underline"
                >
                  Manage outlets →
                </Link>
              </div>
              <input
                type="text"
                readOnly
                value={data.outletsSummary}
                className="mt-0.5 w-full rounded-lg border border-[#e2ddd0] bg-[#fcfaf6] px-2.5 py-1.5 text-[12px] text-[#5a6554]"
              />
            </div>

            <div>
              <label className="block text-[10.5px] text-[#7b7b7b]">Reason for change</label>
              <input
                type="text"
                value={rulesReason}
                onChange={(e) => {
                  setRulesReason(e.target.value);
                  if (rulesError) setRulesError(null);
                }}
                placeholder="Add a reason for the audit log"
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
              />
              {rulesError ? (
                <p className="mt-1 text-[11px] font-medium text-[#dc2626]">{rulesError}</p>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (!rulesReason.trim()) {
                    setRulesError("A reason is required for the audit log.");
                    return;
                  }
                  setConfirmRulesOpen(true);
                }}
                className="cursor-pointer rounded-full bg-[#414c3c] py-2 text-[12px] font-medium text-white hover:bg-[#343d30] disabled:opacity-50"
              >
                Save rules
              </button>
              <Link
                href="/menus"
                className="rounded-full border border-[#d6cfc0] py-2 text-center text-[12px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
              >
                Manage zones
              </Link>
            </div>
          </div>
        </section>

        {/* Notification templates */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white p-4">
          <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Notification templates</h2>
          <ul className="mt-2.5 divide-y divide-[#ebe0c9]/70">
            {data.notificationTemplates.map((t) => (
              <li key={t.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="text-[12px] font-medium text-[#1a1818]">{t.name}</p>
                  <p className="text-[10.5px] text-[#7b7b7b]">{t.channel}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingTemplate(t);
                    setTemplateChannel(t.channel);
                  }}
                  className="cursor-pointer rounded-full border border-[#d6cfc0] px-3 py-1 text-[11px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
                >
                  Edit
                </button>
              </li>
            ))}
          </ul>
        </section>
      </aside>

      {/* Confirm Save Rules */}
      <ConfirmModal
        open={confirmRulesOpen}
        title="Save updated business rules?"
        description="Updates business_settings and writes an immutable entry to audit_logs."
        cancelLabel="Cancel"
        confirmLabel={busy ? "Saving..." : "Save rules"}
        variant="primary"
        onCancel={() => {
          if (!busy) setConfirmRulesOpen(false);
        }}
        onConfirm={() => void saveBusinessRules()}
      />

      {/* Edit Notification Template Channel */}
      <FormModal
        open={Boolean(editingTemplate)}
        title={`Edit ${editingTemplate?.name ?? "template"}`}
        submitLabel={busy ? "Saving..." : "Save"}
        onCancel={() => setEditingTemplate(null)}
        onSubmit={(e) => void saveTemplateChannel(e)}
      >
        <div>
          <label className="block text-[11.5px] font-medium text-[#1a1818]">
            Notification channel
          </label>
          <LuxurySelect
            value={templateChannel}
            onChange={(e) => setTemplateChannel(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
          >
            <option value="In-app">In-app</option>
            <option value="In-app + Email">In-app + Email</option>
            <option value="In-app + WhatsApp (DEMO)">In-app + WhatsApp (DEMO)</option>
            <option value="Disabled">Disabled</option>
          </LuxurySelect>
        </div>
      </FormModal>

      {/* Add Staff User */}
      <FormModal
        open={addUserOpen}
        title="Add staff user"
        submitLabel={busy ? "Adding..." : "Add user"}
        onCancel={() => {
          if (!busy) setAddUserOpen(false);
        }}
        onSubmit={(e) => void handleAddStaffUser(e)}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-[11.5px] font-medium text-[#1a1818]">
              Full name *
            </label>
            <input
              type="text"
              required
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="e.g. Priya Nair"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-medium text-[#1a1818]">
              Staff email *
            </label>
            <input
              type="email"
              required
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="e.g. priya@drdiet.fit"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-medium text-[#1a1818]">
              Role *
            </label>
            <LuxurySelect
              value={staffRoleCode}
              onChange={(e) => setStaffRoleCode(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
            >
              {data.roles.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label}
                </option>
              ))}
            </LuxurySelect>
          </div>
          <div>
            <label className="block text-[11.5px] font-medium text-[#1a1818]">
              Outlet scope
            </label>
            <LuxurySelect
              value={staffOutletId}
              onChange={(e) => setStaffOutletId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
            >
              <option value="">All Outlets</option>
              {data.outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </LuxurySelect>
          </div>
        </div>
      </FormModal>

      {/* Create / Edit Role & Permissions */}
      <FormModal
        open={roleModalOpen}
        title={editingRole ? `Edit permissions: ${editingRole.label}` : "Create new role"}
        submitLabel={busy ? "Saving..." : editingRole ? "Save permissions" : "Create role"}
        onCancel={() => {
          if (!busy) setRoleModalOpen(false);
        }}
        onSubmit={(e) => void handleSaveRole(e)}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11.5px] font-medium text-[#1a1818]">
                Role name *
              </label>
              <input
                type="text"
                required
                value={roleName}
                onChange={(e) => {
                  const val = e.target.value;
                  setRoleName(val);
                  if (!editingRole) {
                    setRoleCodeInput(
                      val
                        .trim()
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "_")
                        .replace(/^_|_$/g, ""),
                    );
                  }
                }}
                placeholder="e.g. Outlet Manager"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="block text-[11.5px] font-medium text-[#1a1818]">
                Role code *
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editingRole)}
                value={roleCodeInput}
                onChange={(e) => setRoleCodeInput(e.target.value)}
                placeholder="e.g. outlet_manager"
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 font-mono text-[12px] disabled:bg-[#f8f4ec]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11.5px] font-medium text-[#1a1818]">
              Description
            </label>
            <input
              type="text"
              value={roleDesc}
              onChange={(e) => setRoleDesc(e.target.value)}
              placeholder="Short summary of what this role manages"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#ebe0c9] bg-[#fcfaf6] px-3 py-2 text-[12px] text-[#1a1818]">
            <input
              type="checkbox"
              checked={roleCanSwitchOutlet}
              onChange={(e) => setRoleCanSwitchOutlet(e.target.checked)}
              className="h-4 w-4 accent-[#414c3c]"
            />
            <span>Allow switching across all outlets</span>
          </label>

          <div>
            <p className="text-[11.5px] font-medium text-[#1a1818]">
              Allowed Adminpanel sections *
            </p>
            <div className="mt-1.5 grid max-h-48 grid-cols-2 gap-1.5 overflow-y-auto rounded-lg border border-[#ebe0c9] bg-[#fcfaf6] p-2.5">
              {ADMIN_SECTION_OPTIONS.map((sec) => (
                <label
                  key={sec.href}
                  className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[11.5px] text-[#1a1818] hover:bg-white"
                >
                  <input
                    type="checkbox"
                    checked={roleAllowedHrefs.includes(sec.href)}
                    onChange={() => toggleRoleHref(sec.href)}
                    className="h-3.5 w-3.5 accent-[#414c3c]"
                  />
                  <span>{sec.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </FormModal>
    </div>
  );
}
