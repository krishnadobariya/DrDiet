"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FormModal } from "@/components/FormModal";
import { showAdminToast } from "@/components/AdminToast";

interface DeliveryArea {
  area: string;
  pincode: string;
}

interface OutletItem {
  id: string;
  name: string;
  phone: string;
  address: string;
  breakfastDispatch: string;
  lunchDispatch: string;
  deliveryDays: string;
  dailyCapacity: string;
  areas: DeliveryArea[];
  active: boolean;
}

const INITIAL_OUTLETS: OutletItem[] = [
  {
    id: "OUT-1",
    name: "HSR Layout",
    phone: "",
    address: "",
    breakfastDispatch: "",
    lunchDispatch: "11:30 AM",
    deliveryDays: "Monday to Friday",
    dailyCapacity: "",
    areas: [
      { area: "HSR Layout", pincode: "560102" },
      { area: "Koramangala", pincode: "560034" },
      { area: "Bellandur", pincode: "560103" },
      { area: "BTM Layout", pincode: "560076" },
    ],
    active: true,
  },
];

export function OutletsView() {
  const [outlets, setOutlets] = useState<OutletItem[]>(INITIAL_OUTLETS);
  const [selectedId, setSelectedId] = useState<string>(INITIAL_OUTLETS[0]!.id);
  const [draft, setDraft] = useState<OutletItem>(INITIAL_OUTLETS[0]!);
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showAddOutletModal, setShowAddOutletModal] = useState(false);
  const [newOutletName, setNewOutletName] = useState("");
  const [newOutletAddress, setNewOutletAddress] = useState("");
  const [newOutletPhone, setNewOutletPhone] = useState("");
  const [newOutletLunch, setNewOutletLunch] = useState("");
  const [newOutletPins, setNewOutletPins] = useState("");
  const [outletModalError, setOutletModalError] = useState<string | null>(null);

  const [showAddPinModal, setShowAddPinModal] = useState(false);
  const [newPinCode, setNewPinCode] = useState("");
  const [newPinArea, setNewPinArea] = useState("");
  const [newPinOutlet, setNewPinOutlet] = useState("HSR Layout");
  const [pinModalError, setPinModalError] = useState<string | null>(null);

  const handleSelect = (item: OutletItem) => {
    setSelectedId(item.id);
    setDraft({ ...item, areas: [...item.areas] });
    setReason("");
    setErrorMsg(null);
  };

  const handleAddOutlet = () => {
    setOutletModalError(null);
    setShowAddOutletModal(true);
  };

  const handleAddOutletSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !newOutletName.trim() ||
      !newOutletAddress.trim() ||
      !newOutletPhone.trim() ||
      !newOutletLunch.trim() ||
      !newOutletPins.trim()
    ) {
      setOutletModalError("Please fill in all required outlet fields.");
      return;
    }
    const newId = `OUT-${outlets.length + 1}`;
    const parsedAreas: DeliveryArea[] = newOutletPins
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean)
      .map((pincode) => ({ area: newOutletName.trim(), pincode }));

    const created: OutletItem = {
      id: newId,
      name: newOutletName.trim(),
      phone: newOutletPhone.trim(),
      address: newOutletAddress.trim(),
      breakfastDispatch: "",
      lunchDispatch: newOutletLunch.trim(),
      deliveryDays: "Monday to Friday",
      dailyCapacity: "",
      areas: parsedAreas.length > 0 ? parsedAreas : [{ area: newOutletName.trim(), pincode: "560102" }],
      active: false,
    };
    setOutlets((prev) => [...prev, created]);
    setSelectedId(created.id);
    setDraft(created);
    setReason("");
    setErrorMsg(null);
    setNewOutletName("");
    setNewOutletAddress("");
    setNewOutletPhone("");
    setNewOutletLunch("");
    setNewOutletPins("");
    setOutletModalError(null);
    setShowAddOutletModal(false);
    showAdminToast("Outlet added", "It stays off until setup is complete.");
    setToast(`Added outlet "${created.name}".`);
  };

  const handleAddPinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(newPinCode.trim()) || !newPinArea.trim()) {
      setPinModalError("Please enter a 6-digit PIN code and area name.");
      return;
    }
    const entry: DeliveryArea = {
      area: newPinArea.trim(),
      pincode: newPinCode.trim(),
    };
    setDraft((prev) => ({ ...prev, areas: [...prev.areas, entry] }));
    setOutlets((prev) =>
      prev.map((o) =>
        o.name === newPinOutlet || o.id === selectedId
          ? { ...o, areas: [...o.areas, entry] }
          : o,
      ),
    );
    showAdminToast("PIN code added", "Customers there can now order.");
    setToast(`Added PIN code ${entry.pincode} (${entry.area}) to ${newPinOutlet}.`);
    setNewPinCode("");
    setNewPinArea("");
    setPinModalError(null);
    setShowAddPinModal(false);
  };

  const handleRemoveArea = (pincode: string) => {
    setDraft((prev) => ({
      ...prev,
      areas: prev.areas.filter((a) => a.pincode !== pincode),
    }));
  };

  const handleSaveOutlet = () => {
    if (!draft.name.trim()) {
      setErrorMsg("Outlet name is required.");
      return;
    }
    if (!reason.trim()) {
      setErrorMsg("Reason for change is required for the audit log.");
      return;
    }
    setOutlets((prev) => prev.map((o) => (o.id === draft.id ? draft : o)));
    setReason("");
    setErrorMsg(null);
    setToast(`Saved outlet "${draft.name}" (logged in audit trail).`);
  };

  return (
    <div className="flex flex-col gap-3 lg:min-h-[calc(100vh-84px)]">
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

      <div className="flex flex-1 flex-col gap-3.5 lg:flex-row lg:items-stretch">
        {/* Left Column: Outlets List */}
        <section
          aria-label="Outlets list"
          className="w-full shrink-0 rounded-[18px] border border-[#ebe0c9] bg-white p-4 lg:w-[300px] xl:w-[320px]"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#1a1818]">Outlets</h2>
            <button
              type="button"
              onClick={handleAddOutlet}
              className="rounded-full bg-[#414c3c] px-4 py-1.5 text-[11.5px] font-medium text-white transition hover:bg-[#343d30]"
            >
              + Add outlet
            </button>
          </div>

          <div className="mt-3 space-y-2.5">
            {outlets.map((item) => {
              const isSelected = selectedId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item)}
                  className={`w-full rounded-xl border px-3.5 py-3 text-left transition ${
                    isSelected
                      ? "border-[#ebe0c9] bg-[#f4f6f0]"
                      : "border-[#ebe0c9] bg-white hover:border-[#c8bfae]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-medium text-[#1a1818]">{item.name}</span>
                    <span className="rounded-full bg-[#dcfce7] px-2.5 py-0.5 text-[10.5px] font-medium text-[#15803d]">
                      {item.active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <p className="mt-1 text-[11.5px] text-[#7b7b7b]">
                    {item.areas.length} delivery areas · Mon to Fri
                  </p>
                </button>
              );
            })}
          </div>

          {outlets.length === 1 ? (
            <p className="mt-3 text-[11px] text-[#7b7b7b]">Only one outlet is set up.</p>
          ) : null}
        </section>

        {/* Right Column: Outlet Editor */}
        <section
          aria-label="Outlet configuration"
          className="flex min-w-0 flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-4"
        >
          <div className="space-y-3">
            <h2 className="text-[16px] font-semibold text-[#1a1818]">{draft.name || "Outlet"}</h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="out-name" className="block text-[11px] text-[#7b7b7b]">
                  Outlet name *
                </label>
                <input
                  id="out-name"
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-1.5 text-[12.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="out-phone" className="block text-[11px] text-[#7b7b7b]">
                  Contact phone *
                </label>
                <input
                  id="out-phone"
                  type="text"
                  value={draft.phone}
                  onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                  placeholder="Add a number"
                  className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-1.5 text-[12.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="out-addr" className="block text-[11px] text-[#7b7b7b]">
                Address *
              </label>
              <input
                id="out-addr"
                type="text"
                value={draft.address}
                onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                placeholder="Add the kitchen address"
                className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-1.5 text-[12.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            {/* Dispatch times */}
            <div>
              <h3 className="text-[13px] font-semibold text-[#1a1818]">Dispatch times</h3>
              <div className="mt-1.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="out-bf" className="block text-[11px] text-[#7b7b7b]">
                    Breakfast dispatch
                  </label>
                  <input
                    id="out-bf"
                    type="text"
                    value={draft.breakfastDispatch}
                    onChange={(e) => setDraft({ ...draft, breakfastDispatch: e.target.value })}
                    placeholder="Not set"
                    className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-1.5 text-[12.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="out-ln" className="block text-[11px] text-[#7b7b7b]">
                    Lunch dispatch
                  </label>
                  <input
                    id="out-ln"
                    type="text"
                    value={draft.lunchDispatch}
                    onChange={(e) => setDraft({ ...draft, lunchDispatch: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#2563eb] px-3 py-1.5 text-[12.5px] text-[#1a1818] focus:outline-none"
                  />
                </div>
              </div>
              <p className="mt-1 text-[10.5px] text-[#7b7b7b]">
                Customers can change meals until 6 hours before dispatch.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="out-days" className="block text-[11px] text-[#7b7b7b]">
                  Delivery days
                </label>
                <select
                  id="out-days"
                  value={draft.deliveryDays}
                  onChange={(e) => setDraft({ ...draft, deliveryDays: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                >
                  <option value="Monday to Friday">Monday to Friday</option>
                  <option value="Monday to Saturday">Monday to Saturday</option>
                  <option value="All 7 days">All 7 days</option>
                </select>
              </div>
              <div>
                <label htmlFor="out-cap" className="block text-[11px] text-[#7b7b7b]">
                  Daily order capacity
                </label>
                <input
                  id="out-cap"
                  type="text"
                  inputMode="numeric"
                  value={draft.dailyCapacity}
                  onChange={(e) => setDraft({ ...draft, dailyCapacity: e.target.value })}
                  placeholder="Not set"
                  className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-1.5 text-[12.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
                />
              </div>
            </div>

            {/* Delivery areas */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[13px] font-semibold text-[#1a1818]">Delivery areas</h3>
                <button
                  type="button"
                  onClick={() => {
                    setNewPinOutlet(draft.name);
                    setPinModalError(null);
                    setShowAddPinModal(true);
                  }}
                  className="text-[11.5px] font-medium text-[#1a1818] hover:underline"
                >
                  + Add PIN code
                </button>
              </div>
              <div className="mt-1.5 divide-y divide-[#ebe0c9]/70 text-[12.5px]">
                {draft.areas.map((a) => (
                  <div key={a.pincode} className="grid grid-cols-[1fr_100px_70px] items-center py-2">
                    <span className="font-medium text-[#1a1818]">{a.area}</span>
                    <span className="text-[#7b7b7b] tabular-nums">{a.pincode}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveArea(a.pincode)}
                      className="text-right text-[12px] font-medium text-[#1a1818] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="out-reason" className="block text-[11px] text-[#7b7b7b]">
                Reason for change *
              </label>
              <input
                id="out-reason"
                type="text"
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Add a reason for the audit log"
                className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-1.5 text-[12.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
              />
              {errorMsg ? (
                <p role="alert" className="mt-1 text-[11px] font-medium text-[#dc2626]">
                  {errorMsg}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-end gap-2.5">
            <Link
              href="/settings"
              className="rounded-full border border-[#414c3c]/60 bg-white px-6 py-2 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
            >
              Cancel
            </Link>
            <button
              type="button"
              onClick={handleSaveOutlet}
              className="rounded-full bg-[#414c3c] px-6 py-2 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
            >
              Save outlet
            </button>
          </div>
        </section>
      </div>

      {/* Popup - Add outlet */}
      <FormModal
        open={showAddOutletModal}
        title="Add an outlet"
        cancelLabel="Cancel"
        submitLabel="Add outlet"
        onCancel={() => {
          setShowAddOutletModal(false);
          setOutletModalError(null);
        }}
        onSubmit={handleAddOutletSubmit}
      >
        <div>
          <label htmlFor="ao-name" className="block text-[11px] text-[#7b7b7b]">
            Outlet name *
          </label>
          <input
            id="ao-name"
            type="text"
            value={newOutletName}
            onChange={(e) => setNewOutletName(e.target.value)}
            placeholder="Outlet name"
            className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="ao-addr" className="block text-[11px] text-[#7b7b7b]">
            Address *
          </label>
          <input
            id="ao-addr"
            type="text"
            value={newOutletAddress}
            onChange={(e) => setNewOutletAddress(e.target.value)}
            placeholder="Kitchen address"
            className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ao-phone" className="block text-[11px] text-[#7b7b7b]">
              Contact phone *
            </label>
            <input
              id="ao-phone"
              type="text"
              value={newOutletPhone}
              onChange={(e) => setNewOutletPhone(e.target.value)}
              placeholder="Phone number"
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="ao-lunch" className="block text-[11px] text-[#7b7b7b]">
              Lunch dispatch *
            </label>
            <input
              id="ao-lunch"
              type="text"
              value={newOutletLunch}
              onChange={(e) => setNewOutletLunch(e.target.value)}
              placeholder="Select a time"
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label htmlFor="ao-pins" className="block text-[11px] text-[#7b7b7b]">
            Delivery PIN codes *
          </label>
          <input
            id="ao-pins"
            type="text"
            value={newOutletPins}
            onChange={(e) => setNewOutletPins(e.target.value)}
            placeholder="For example, 560102"
            className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
          />
        </div>
        <p className="text-[11px] text-[#8d887e]">
          A new outlet stays off until its menu and price bands are set.
        </p>
        {outletModalError ? (
          <p className="text-[11px] font-medium text-[#dc2626]">{outletModalError}</p>
        ) : null}
      </FormModal>

      {/* Popup - Add PIN code */}
      <FormModal
        open={showAddPinModal}
        title="Add a delivery PIN code"
        cancelLabel="Cancel"
        submitLabel="Add PIN code"
        onCancel={() => {
          setShowAddPinModal(false);
          setPinModalError(null);
        }}
        onSubmit={handleAddPinSubmit}
      >
        <div>
          <label htmlFor="ap-pin" className="block text-[11px] text-[#7b7b7b]">
            PIN code *
          </label>
          <input
            id="ap-pin"
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={newPinCode}
            onChange={(e) => setNewPinCode(e.target.value)}
            placeholder="6 digits"
            className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ap-area" className="block text-[11px] text-[#7b7b7b]">
              Area name *
            </label>
            <input
              id="ap-area"
              type="text"
              value={newPinArea}
              onChange={(e) => setNewPinArea(e.target.value)}
              placeholder="Area"
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="ap-outlet" className="block text-[11px] text-[#7b7b7b]">
              Outlet *
            </label>
            <select
              id="ap-outlet"
              value={newPinOutlet}
              onChange={(e) => setNewPinOutlet(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] bg-white px-3 py-2 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              {outlets.map((o) => (
                <option key={o.id} value={o.name}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        {pinModalError ? (
          <p className="text-[11px] font-medium text-[#dc2626]">{pinModalError}</p>
        ) : null}
      </FormModal>
    </div>
  );
}
