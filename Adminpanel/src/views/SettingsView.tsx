"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";
import { FormModal } from "@/components/FormModal";
import { showAdminToast } from "@/components/AdminToast";

interface RoleRow {
  area: string;
  support: string;
  kitchen: string;
  delivery: string;
  finance: string;
  business: string;
  superAdmin: string;
}

interface AuditEntry {
  id: string;
  when: string;
  who: string;
  action: string;
  reason: string;
}

interface NotificationTemplate {
  id: string;
  name: string;
  channel: string;
}

const ROLE_MATRIX: RoleRow[] = [
  {
    area: "Customers",
    support: "View",
    kitchen: "—",
    delivery: "Limited",
    finance: "View",
    business: "View",
    superAdmin: "Full",
  },
  {
    area: "Health details",
    support: "View",
    kitchen: "Allergies",
    delivery: "—",
    finance: "—",
    business: "View",
    superAdmin: "Full",
  },
  {
    area: "Subscriptions",
    support: "View",
    kitchen: "—",
    delivery: "—",
    finance: "View",
    business: "Edit",
    superAdmin: "Full",
  },
  {
    area: "Cancellation approval",
    support: "—",
    kitchen: "—",
    delivery: "—",
    finance: "Approve",
    business: "Approve",
    superAdmin: "Full",
  },
  {
    area: "Daily orders",
    support: "View",
    kitchen: "Edit",
    delivery: "View",
    finance: "—",
    business: "View",
    superAdmin: "Full",
  },
  {
    area: "Delivery",
    support: "View",
    kitchen: "—",
    delivery: "Edit",
    finance: "—",
    business: "View",
    superAdmin: "Full",
  },
  {
    area: "Payments and wallet",
    support: "—",
    kitchen: "—",
    delivery: "—",
    finance: "Edit",
    business: "View",
    superAdmin: "Full",
  },
  {
    area: "Catalogue and pricing",
    support: "—",
    kitchen: "—",
    delivery: "—",
    finance: "—",
    business: "Edit",
    superAdmin: "Full",
  },
  {
    area: "Roles and settings",
    support: "—",
    kitchen: "—",
    delivery: "—",
    finance: "—",
    business: "—",
    superAdmin: "Full",
  },
];

const INITIAL_AUDIT_LOG: AuditEntry[] = [
  {
    id: "AU-7",
    when: "27 Jan 10:02",
    who: "Priya Nair",
    action: "Marked capsicum unavailable, 4 Feb",
    reason: "Ingredient stock",
  },
  {
    id: "AU-6",
    when: "27 Jan 9:25",
    who: "Priya Nair",
    action: "Assigned ticket T-318",
    reason: "Delivery failed",
  },
  {
    id: "AU-5",
    when: "26 Jan 6:10 PM",
    who: "Priya Nair",
    action: "Edited Paneer Biryani availability",
    reason: "Menu change",
  },
  {
    id: "AU-4",
    when: "24 Jan 4:45 PM",
    who: "Finance user",
    action: "Approved cancellation CR-1031",
    reason: "Customer request",
  },
  {
    id: "AU-3",
    when: "22 Jan 11:30",
    who: "Super Admin",
    action: "Changed role: Kitchen",
    reason: "New staff",
  },
  {
    id: "AU-2",
    when: "19 Jan 3:15 PM",
    who: "Finance user",
    action: "Wallet credit ₹200, Arjun Shetty",
    reason: "Promotion",
  },
  {
    id: "AU-1",
    when: "18 Jan 11:20",
    who: "Priya Nair",
    action: "Viewed health details, Ashish Sharma",
    reason: "Ticket T-302",
  },
];

const INITIAL_TEMPLATES: NotificationTemplate[] = [
  { id: "nt-1", name: "Payment successful", channel: "Channel not set" },
  { id: "nt-2", name: "Payment failed", channel: "Channel not set" },
  { id: "nt-3", name: "Renewal reminder", channel: "Channel not set" },
  { id: "nt-4", name: "Cancellation approved", channel: "Channel not set" },
  { id: "nt-5", name: "Cancellation rejected", channel: "Channel not set" },
  { id: "nt-6", name: "Out for delivery", channel: "Channel not set" },
  { id: "nt-7", name: "Delivery failed", channel: "Channel not set" },
];

export function SettingsView() {
  const [auditSearch, setAuditSearch] = useState<string>("");
  const [auditLog, setAuditLog] = useState<AuditEntry[]>(INITIAL_AUDIT_LOG);
  const [templates, setTemplates] = useState<NotificationTemplate[]>(INITIAL_TEMPLATES);
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [userFullName, setUserFullName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userRole, setUserRole] = useState("");
  const [userOutlet, setUserOutlet] = useState("HSR Layout");
  const [userModalError, setUserModalError] = useState<string | null>(null);

  // Business rules state
  const [cutoff, setCutoff] = useState("6 hours before dispatch");
  const [cancellationFee, setCancellationFee] = useState("₹200");
  const [gst, setGst] = useState("5%");
  const [deliveryDays, setDeliveryDays] = useState("Mon–Fri");
  const [pauseLimit, setPauseLimit] = useState("Not set");
  const [outlets, setOutlets] = useState("HSR Layout");
  const [ruleReason, setRuleReason] = useState("");
  const [ruleError, setRuleError] = useState<string | null>(null);

  const [editingTemplate, setEditingTemplate] = useState<NotificationTemplate | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditLog;
    return auditLog.filter(
      (a) =>
        a.who.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q),
    );
  }, [auditLog, auditSearch]);

  const handleSaveRules = () => {
    setRuleError(null);
    setModalError(null);
    setShowRulesModal(true);
  };

  const executeSaveRules = () => {
    if (!ruleReason.trim()) {
      setModalError("Please add a reason for the audit log.");
      return;
    }
    const newEntry: AuditEntry = {
      id: `AU-${auditLog.length + 1}`,
      when: "Just now",
      who: "Priya Nair",
      action: `Updated business rules (${cutoff})`,
      reason: ruleReason.trim(),
    };
    setAuditLog((prev) => [newEntry, ...prev]);
    setShowRulesModal(false);
    setModalError(null);
    setRuleReason("");
    setRuleError(null);
    showAdminToast("Business rules saved", "They apply to changes made from now on.");
    setToast("Business rules saved and recorded in the audit log.");
  };

  return (
    <div className="flex flex-col gap-3 lg:min-h-[calc(100vh-84px)] lg:flex-row lg:items-stretch">
      {/* Left Column */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
        {toast ? (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-xl border border-[#c7d3bf] bg-[#f1f5ef] px-4 py-1.5 text-[12px] text-[#414c3c]"
          >
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-[11px] font-medium underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Roles and Permissions Card */}
        <section
          aria-label="Roles and permissions"
          className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Roles and permissions</h2>
              <span className="rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[10.5px] font-medium text-[#b45309]">
                Pending
              </span>
              <span className="text-[11px] text-[#7b7b7b]">
                Proposed matrix, needs approval before build
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setUserModalError(null);
                setShowAddUserModal(true);
              }}
              className="rounded-full border border-[#414c3c]/60 bg-white px-3.5 py-1 text-[11px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
            >
              + Add user
            </button>
          </div>

          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[#ebe0c9] text-[11px] font-medium text-[#8d887e]">
                  <th className="pb-2 font-medium">Area</th>
                  <th className="pb-2 font-medium">Support</th>
                  <th className="pb-2 font-medium">Kitchen</th>
                  <th className="pb-2 font-medium">Delivery</th>
                  <th className="pb-2 font-medium">Finance</th>
                  <th className="pb-2 font-medium">Business</th>
                  <th className="pb-2 font-medium">Super</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebe0c9]/70">
                {ROLE_MATRIX.map((r) => (
                  <tr key={r.area}>
                    <td className="py-2 font-medium text-[#1a1818]">{r.area}</td>
                    <td className="py-2 text-[#5a6554]">{r.support}</td>
                    <td className="py-2 text-[#5a6554]">{r.kitchen}</td>
                    <td className="py-2 text-[#5a6554]">{r.delivery}</td>
                    <td className="py-2 text-[#5a6554]">{r.finance}</td>
                    <td className="py-2 text-[#5a6554]">{r.business}</td>
                    <td className="py-2 font-medium text-[#1a1818]">{r.superAdmin}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Audit Log Card */}
        <section
          aria-label="Audit log"
          className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Audit log</h2>
              <div className="flex items-center gap-2">
                <input
                  type="search"
                  aria-label="Search audit log"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search audit log"
                  className="w-[170px] rounded-xl border border-[#e2ddd0] bg-white px-3 py-1 text-[11.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setToast(`Exported ${filteredAudit.length} audit log entries.`)}
                  className="rounded-full border border-[#414c3c]/60 bg-white px-3.5 py-1 text-[11px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
                >
                  Export
                </button>
              </div>
            </div>

            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#ebe0c9] text-[11px] font-medium text-[#8d887e]">
                    <th className="pb-2 font-medium">When</th>
                    <th className="pb-2 font-medium">Who</th>
                    <th className="pb-2 font-medium">Action</th>
                    <th className="pb-2 font-medium">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebe0c9]/70">
                  {filteredAudit.slice(0, 7).map((row) => (
                    <tr key={row.id}>
                      <td className="py-2 text-[#7b7b7b] tabular-nums">{row.when}</td>
                      <td className="py-2 font-medium text-[#1a1818]">{row.who}</td>
                      <td className="py-2 text-[#1a1818]">{row.action}</td>
                      <td className="py-2 text-[#5a6554]">{row.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="mt-2 text-[10.5px] text-[#8d887e]">
            Entries cannot be edited or deleted.
          </p>
        </section>
      </div>

      {/* Right Column */}
      <aside
        aria-label="Business rules and notification templates"
        className="flex w-full shrink-0 flex-col gap-3 lg:w-[390px] xl:w-[420px]"
      >
        {/* Business Rules Card */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3">
          <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Business rules</h2>

          <div className="mt-2 space-y-2">
            <div>
              <label htmlFor="br-cutoff" className="block text-[10px] text-[#7b7b7b]">
                Change and cancel cut-off
              </label>
              <input
                id="br-cutoff"
                type="text"
                value={cutoff}
                onChange={(e) => setCutoff(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="br-fee" className="block text-[10px] text-[#7b7b7b]">
                  Cancellation fee
                </label>
                <input
                  id="br-fee"
                  type="text"
                  value={cancellationFee}
                  onChange={(e) => setCancellationFee(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="br-gst" className="block text-[10px] text-[#7b7b7b]">
                  GST
                </label>
                <input
                  id="br-gst"
                  type="text"
                  value={gst}
                  onChange={(e) => setGst(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="br-days" className="block text-[10px] text-[#7b7b7b]">
                  Delivery days
                </label>
                <input
                  id="br-days"
                  type="text"
                  value={deliveryDays}
                  onChange={(e) => setDeliveryDays(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="br-pause" className="block text-[10px] text-[#7b7b7b]">
                  Pause limit
                </label>
                <input
                  id="br-pause"
                  type="text"
                  value={pauseLimit}
                  onChange={(e) => setPauseLimit(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="br-outlets" className="block text-[10px] text-[#7b7b7b]">
                  Outlets
                </label>
                <Link
                  href="/settings/outlets"
                  className="text-[10.5px] font-medium text-[#414c3c] hover:underline"
                >
                  Manage outlets →
                </Link>
              </div>
              <input
                id="br-outlets"
                type="text"
                value={outlets}
                onChange={(e) => setOutlets(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="br-reason" className="block text-[10px] text-[#7b7b7b]">
                Reason for change
              </label>
              <input
                id="br-reason"
                type="text"
                value={ruleReason}
                onChange={(e) => {
                  setRuleReason(e.target.value);
                  if (ruleError) setRuleError(null);
                }}
                placeholder="Add a reason for the audit log"
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
              />
              {ruleError ? (
                <p role="alert" className="mt-1 text-[10.5px] font-medium text-[#dc2626]">
                  {ruleError}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleSaveRules}
                className="rounded-full bg-[#414c3c] py-1.5 text-[11.5px] font-medium text-white transition hover:bg-[#343d30]"
              >
                Save rules
              </button>
              <Link
                href="/menus"
                className="rounded-full border border-[#414c3c]/60 bg-white py-1.5 text-center text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
              >
                Manage zones
              </Link>
            </div>
          </div>
        </section>

        {/* Notification Templates Card */}
        <section className="flex-1 rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3">
          <h2 className="text-[14.5px] font-semibold text-[#1a1818]">Notification templates</h2>

          <div className="mt-1.5 divide-y divide-[#ebe0c9]/70">
            {templates.map((tpl) => (
              <div key={tpl.id} className="flex items-center justify-between gap-2 py-2">
                <div>
                  <p className="text-[12.5px] font-medium text-[#1a1818]">{tpl.name}</p>
                  <p className="text-[10.5px] text-[#8d887e]">{tpl.channel}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingTemplate(tpl)}
                  className="rounded-full border border-[#414c3c]/60 bg-white px-3.5 py-1 text-[11px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
                >
                  Edit
                </button>
              </div>
            ))}
          </div>
        </section>
      </aside>

      {/* Template Edit Modal */}
      {editingTemplate ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
        >
          <div className="w-full max-w-sm rounded-[18px] border border-[#ebe0c9] bg-white p-5 shadow-lg">
            <h3 className="text-[15px] font-semibold text-[#1a1818]">{editingTemplate.name}</h3>
            <label htmlFor="tpl-channel" className="mt-3 block text-[11px] text-[#7b7b7b]">
              Channel (WhatsApp / Email / SMS)
            </label>
            <input
              id="tpl-channel"
              type="text"
              value={editingTemplate.channel}
              onChange={(e) =>
                setEditingTemplate({ ...editingTemplate, channel: e.target.value })
              }
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingTemplate(null)}
                className="rounded-full border border-[#d6cfc0] px-4 py-1.5 text-[11.5px] font-medium text-[#1a1818]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setTemplates((prev) =>
                    prev.map((t) => (t.id === editingTemplate.id ? editingTemplate : t)),
                  );
                  setToast(`Updated channel for "${editingTemplate.name}".`);
                  setEditingTemplate(null);
                }}
                className="rounded-full bg-[#414c3c] px-4 py-1.5 text-[11.5px] font-medium text-white"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Popup - Save business rules */}
      <ConfirmModal
        open={showRulesModal}
        title="Save these business rules?"
        description="They apply to changes made from now on. Paid subscriptions are not changed."
        requireReason
        reasonLabel="Reason (required)"
        reasonPlaceholder="Why are the rules changing?"
        reasonValue={ruleReason}
        onReasonChange={(val) => {
          setRuleReason(val);
          if (modalError) setModalError(null);
        }}
        errorMessage={modalError}
        cancelLabel="Cancel"
        confirmLabel="Save rules"
        variant="primary"
        onCancel={() => {
          setShowRulesModal(false);
          setModalError(null);
        }}
        onConfirm={executeSaveRules}
      />

      {/* Popup - Add user */}
      <FormModal
        open={showAddUserModal}
        title="Add a team member"
        cancelLabel="Cancel"
        submitLabel="Send invite"
        onCancel={() => {
          setShowAddUserModal(false);
          setUserModalError(null);
        }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!userFullName.trim() || !userEmail.trim() || !userRole) {
            setUserModalError("Please fill in full name, work email, and role.");
            return;
          }
          setAuditLog((prev) => [
            {
              id: `AU-${prev.length + 1}`,
              when: "Just now",
              who: "Priya Nair",
              action: `Invited ${userFullName.trim()} (${userRole})`,
              reason: `Outlet: ${userOutlet}`,
            },
            ...prev,
          ]);
          showAdminToast(
            "Invite sent",
            "They set their own password from the email.",
          );
          setToast(`Invite sent to ${userFullName.trim()} (${userRole}).`);
          setUserFullName("");
          setUserEmail("");
          setUserRole("");
          setUserModalError(null);
          setShowAddUserModal(false);
        }}
      >
        <div>
          <label htmlFor="add-user-name" className="block text-[11px] text-[#7b7b7b]">
            Full name *
          </label>
          <input
            id="add-user-name"
            type="text"
            value={userFullName}
            onChange={(e) => setUserFullName(e.target.value)}
            placeholder="Name"
            className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="add-user-email" className="block text-[11px] text-[#7b7b7b]">
            Work email *
          </label>
          <input
            id="add-user-email"
            type="email"
            value={userEmail}
            onChange={(e) => setUserEmail(e.target.value)}
            placeholder="name@company.com"
            className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="add-user-role" className="block text-[11px] text-[#7b7b7b]">
              Role *
            </label>
            <select
              id="add-user-role"
              value={userRole}
              onChange={(e) => setUserRole(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] bg-white px-3 py-2 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="">Choose a role</option>
              <option value="Support">Support</option>
              <option value="Kitchen">Kitchen</option>
              <option value="Delivery">Delivery</option>
              <option value="Finance">Finance</option>
              <option value="Business Admin">Business Admin</option>
              <option value="Super Admin">Super Admin</option>
            </select>
          </div>
          <div>
            <label htmlFor="add-user-outlet" className="block text-[11px] text-[#7b7b7b]">
              Outlet *
            </label>
            <select
              id="add-user-outlet"
              value={userOutlet}
              onChange={(e) => setUserOutlet(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] bg-white px-3 py-2 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="HSR Layout">HSR Layout</option>
              <option value="Indiranagar">Indiranagar</option>
              <option value="Koramangala">Koramangala</option>
            </select>
          </div>
        </div>

        <p className="text-[11px] text-[#8d887e]">
          The role decides which screens they can open.
        </p>

        {userModalError ? (
          <p className="text-[11px] font-medium text-[#dc2626]">{userModalError}</p>
        ) : null}
      </FormModal>
    </div>
  );
}
