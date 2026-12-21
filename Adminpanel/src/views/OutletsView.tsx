"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { FormModal } from "@/components/FormModal";
import { showAdminToast } from "@/components/AdminToast";
import { useAdminShell } from "@/components/AdminOutletContext";
import type { OutletItemDto } from "@/services/settings.service";

interface OutletsViewProps {
  initialOutlets: OutletItemDto[];
}

export function OutletsView({ initialOutlets }: OutletsViewProps) {
  const { refreshShellMeta } = useAdminShell();
  const [outlets, setOutlets] = useState<OutletItemDto[]>(initialOutlets);
  const [selectedId, setSelectedId] = useState<string>(initialOutlets[0]?.id ?? "");
  const [draft, setDraft] = useState<OutletItemDto | null>(initialOutlets[0] ?? null);
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [showAddOutletModal, setShowAddOutletModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newLunch, setNewLunch] = useState("11:30");

  const [showAddPinModal, setShowAddPinModal] = useState(false);
  const [newPinCode, setNewPinCode] = useState("");
  const [newPinArea, setNewPinArea] = useState("");

  const refreshOutlets = useCallback(async () => {
    const res = await fetch("/api/settings/outlets", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as { outlets: OutletItemDto[] };
    setOutlets(json.outlets);
    setDraft((prev) => {
      if (!prev) return json.outlets[0] ?? null;
      return json.outlets.find((o) => o.id === prev.id) ?? json.outlets[0] ?? null;
    });
    await refreshShellMeta();
  }, [refreshShellMeta]);

  const handleSaveOutlet = async () => {
    if (!draft || busy) return;
    if (!reason.trim()) {
      setErrorMsg("A reason is required for the audit log.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/settings/outlets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_outlet",
          id: draft.id,
          name: draft.name,
          phone: draft.phone,
          address: draft.address,
          breakfastDispatch: draft.breakfastDispatch,
          lunchDispatch: draft.lunchDispatch,
          isActive: draft.active,
          reason: reason.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to update outlet");
      setReason("");
      setErrorMsg(null);
      showAdminToast("Outlet updated", `${draft.name} saved to Supabase.`);
      await refreshOutlets();
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Failed to update outlet", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateOutlet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/settings/outlets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_outlet",
          name: newName.trim(),
          address: newAddress.trim(),
          phone: newPhone.trim(),
          lunchDispatch: newLunch,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to create outlet");
      setShowAddOutletModal(false);
      setNewName("");
      setNewAddress("");
      setNewPhone("");
      showAdminToast("Outlet created", "Now available in header selector & menus.");
      await refreshOutlets();
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Failed to create outlet", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleAddPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/settings/outlets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_pin",
          outletId: draft.id,
          locality: newPinArea.trim(),
          pinCode: newPinCode.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to add PIN code");
      setShowAddPinModal(false);
      setNewPinArea("");
      setNewPinCode("");
      showAdminToast("PIN code added", "Service zone is now live for Client checkout.");
      await refreshOutlets();
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Failed to add PIN code", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full space-y-3.5">
      <div className="flex items-center justify-between">
        <Link
          href="/settings"
          className="rounded-full border border-[#d6cfc0] bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
        >
          ← Back to settings
        </Link>
        <button
          type="button"
          onClick={() => setShowAddOutletModal(true)}
          className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-1.5 text-[12px] font-medium text-white hover:bg-[#343d30]"
        >
          + Add outlet
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[300px_1fr]">
        {/* Left: Outlets List */}
        <section className="space-y-2 rounded-[18px] border border-[#ebe0c9] bg-white p-4">
          <h2 className="text-[14px] font-semibold text-[#1a1818]">Outlets ({outlets.length})</h2>
          {outlets.map((o) => {
            const isSelected = (draft?.id ?? selectedId) === o.id;
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setSelectedId(o.id);
                  setDraft(o);
                  setErrorMsg(null);
                }}
                className={`w-full cursor-pointer rounded-2xl border px-3.5 py-2.5 text-left transition ${
                  isSelected ? "border-[#1a1818] bg-[#f8f4ec]" : "border-[#ebe0c9] bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[#1a1818]">{o.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      o.active ? "bg-[#dcfce7] text-[#15803d]" : "bg-[#edeae1] text-[#7b7b7b]"
                    }`}
                  >
                    {o.active ? "Active" : "Paused"}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#7b7b7b]">
                  {o.areas.length} service zone{o.areas.length === 1 ? "" : "s"} · {o.code}
                </p>
              </button>
            );
          })}
        </section>

        {/* Right: Edit Outlet */}
        <section className="rounded-[18px] border border-[#ebe0c9] bg-white p-5">
          {!draft ? (
            <p className="py-10 text-center text-[12.5px] text-[#7b7b7b]">
              Select an outlet to edit its details and delivery zones.
            </p>
          ) : (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-[#1a1818]">{draft.name}</h2>
                <label className="flex cursor-pointer items-center gap-2 text-[12px]">
                  <input
                    type="checkbox"
                    checked={draft.active}
                    onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
                    className="h-4 w-4 accent-[#414c3c]"
                  />
                  Active
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10.5px] text-[#7b7b7b]">Name</label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] text-[#7b7b7b]">Phone</label>
                  <input
                    type="text"
                    value={draft.phone}
                    onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Address</label>
                <input
                  type="text"
                  value={draft.address}
                  onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10.5px] text-[#7b7b7b]">Breakfast dispatch</label>
                  <input
                    type="time"
                    value={draft.breakfastDispatch}
                    onChange={(e) => setDraft({ ...draft, breakfastDispatch: e.target.value })}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] text-[#7b7b7b]">Lunch dispatch</label>
                  <input
                    type="time"
                    value={draft.lunchDispatch}
                    onChange={(e) => setDraft({ ...draft, lunchDispatch: e.target.value })}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-semibold text-[#1a1818]">
                    Service zones ({draft.areas.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAddPinModal(true)}
                    className="cursor-pointer rounded-full border border-[#d6cfc0] px-3 py-0.5 text-[11px] font-medium hover:bg-[#f8f4ec]"
                  >
                    + Add PIN code
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {draft.areas.map((a) => (
                    <span
                      key={a.id}
                      className="rounded-full bg-[#f4f1ea] px-3 py-1 text-[11px] text-[#414c3c]"
                    >
                      {a.area} · {a.pincode}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">
                  Reason for change (required)
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Add a reason for the audit log"
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1.5 text-[12px]"
                />
                {errorMsg ? (
                  <p className="mt-1 text-[11px] font-medium text-[#dc2626]">{errorMsg}</p>
                ) : null}
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveOutlet()}
                className="cursor-pointer rounded-full bg-[#414c3c] px-5 py-2 text-[12px] font-medium text-white hover:bg-[#343d30] disabled:opacity-50"
              >
                {busy ? "Saving..." : "Save outlet"}
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Add Outlet Modal */}
      <FormModal
        open={showAddOutletModal}
        title="Add kitchen outlet"
        submitLabel={busy ? "Creating..." : "Create outlet"}
        onCancel={() => setShowAddOutletModal(false)}
        onSubmit={(e) => void handleCreateOutlet(e)}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium">Outlet name *</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Indiranagar Kitchen"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium">Address</label>
            <input
              type="text"
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="Full address"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium">Phone</label>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+91 98..."
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium">Lunch dispatch</label>
              <input
                type="time"
                value={newLunch}
                onChange={(e) => setNewLunch(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
              />
            </div>
          </div>
        </div>
      </FormModal>

      {/* Add PIN Modal */}
      <FormModal
        open={showAddPinModal}
        title={`Add PIN code to ${draft?.name ?? "outlet"}`}
        submitLabel={busy ? "Adding..." : "Add PIN code"}
        onCancel={() => setShowAddPinModal(false)}
        onSubmit={(e) => void handleAddPin(e)}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium">Area / Locality *</label>
            <input
              type="text"
              required
              value={newPinArea}
              onChange={(e) => setNewPinArea(e.target.value)}
              placeholder="e.g. Koramangala"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium">6-digit PIN code *</label>
            <input
              type="text"
              required
              maxLength={6}
              value={newPinCode}
              onChange={(e) => setNewPinCode(e.target.value)}
              placeholder="e.g. 560034"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
            />
          </div>
        </div>
      </FormModal>
    </div>
  );
}
