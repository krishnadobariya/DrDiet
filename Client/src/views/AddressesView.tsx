"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ProfileBundle } from "@/models/profile.model";
import { EmptyState, ErrorState } from "@/components/StateBlocks";

interface AddressesViewProps {
  initialData: ProfileBundle;
  mode: "list" | "add";
  editAddressId?: string;
}

export function AddressesView({ initialData, mode, editAddressId }: AddressesViewProps) {
  const router = useRouter();
  const [addresses, setAddresses] = useState(initialData.addresses);
  const editAddress = editAddressId
    ? initialData.addresses.find((a) => a.id === editAddressId) ?? null
    : null;
  const [selectedDefaultId, setSelectedDefaultId] = useState(
    initialData.addresses.find((a) => a.isDefault)?.id ?? initialData.addresses[0]?.id ?? ""
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add / Edit Address form state
  const initialSaveAs: "Home" | "Work" | "Other" = editAddress
    ? editAddress.label === "Home"
      ? "Home"
      : editAddress.label === "Work"
        ? "Work"
        : "Other"
    : "Home";
  const [saveAs, setSaveAs] = useState<"Home" | "Work" | "Other">(initialSaveAs);
  const [customLabel, setCustomLabel] = useState(
    editAddress && initialSaveAs === "Other" ? editAddress.label : ""
  );
  const [line1, setLine1] = useState(editAddress?.line1 ?? "");
  const [locality, setLocality] = useState(editAddress?.locality ?? "");
  const [city, setCity] = useState(editAddress?.city ?? "Bangalore");
  const [pinCode, setPinCode] = useState(editAddress?.pinCode ?? "");
  const [stateName, setStateName] = useState(editAddress?.state ?? "Karnataka");
  const [landmark, setLandmark] = useState(editAddress?.landmark ?? "");
  const [instructions, setInstructions] = useState(
    editAddress?.instructions ?? "Don't ring the bell"
  );
  const [isDefault, setIsDefault] = useState(
    editAddress ? editAddress.isDefault : addresses.length === 0
  );
  const [saving, setSaving] = useState(false);

  async function handleDelete(id: string) {
    setBusyId(id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/addresses/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setErrorMsg(json.error?.message ?? "Could not delete address.");
        return;
      }
      setAddresses((prev) => prev.filter((a) => a.id !== id));
    } catch {
      setErrorMsg("Network error while deleting address.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveAddress(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const label = saveAs === "Other" ? customLabel.trim() || "Other" : saveAs;
      const endpoint = editAddress ? `/api/addresses/${editAddress.id}` : "/api/addresses";
      const method = editAddress ? "PATCH" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label,
          recipientName: initialData.customer.fullName || "Customer",
          phone: initialData.customer.phone || "9876543210",
          line1: line1.trim(),
          locality: locality.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pinCode: pinCode.trim(),
          landmark: landmark.trim() || undefined,
          instructions,
          isDefault,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        setErrorMsg(json.error?.message ?? "Please check all required address fields.");
        return;
      }
      router.push("/profile/addresses");
      router.refresh();
    } catch {
      setErrorMsg("Network error while saving address.");
    } finally {
      setSaving(false);
    }
  }

  if (mode === "add") {
    return (
      <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-8 pb-24 sm:px-6">
        <form onSubmit={handleSaveAddress} className="mx-auto max-w-[660px] space-y-5">
          {/* Top Bar */}
          <div className="sticky top-0 z-30 -mx-4 -mt-8 flex items-center justify-between border-b border-[#ebe0c9] bg-white px-4 py-3.5 sm:static sm:mx-0 sm:mt-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-3.5">
            <Link
              href="/profile/addresses"
              className="flex items-center gap-2.5 text-[15px] font-medium text-[#1a1818] hover:opacity-80"
            >
              <span aria-hidden="true">←</span>
              <span>{editAddress ? "Edit Address" : "Add New Address"}</span>
            </Link>
          </div>

          {errorMsg ? <ErrorState message={errorMsg} /> : null}

          <button
            type="button"
            onClick={() => {
              setCity("Bangalore");
              setStateName("Karnataka");
            }}
            className="flex w-full cursor-pointer items-center justify-between rounded-[12px] border border-[#ebe0c9] bg-[#f2f5f1] px-4 py-3 text-[13px] font-medium text-[#414c3c]"
          >
            <span className="flex items-center gap-2">
              <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                <circle cx="8" cy="8" r="5" />
                <circle cx="8" cy="8" r="1.5" fill="currentColor" />
              </svg>
              <span>Use my current location</span>
            </span>
            <span aria-hidden="true">›</span>
          </button>

          {/* Save as */}
          <div className="space-y-2">
            <p className="text-[12px] font-medium text-[#1a1818]">Save as</p>
            <div className="grid grid-cols-3 gap-2">
              {(["Home", "Work", "Other"] as const).map((opt) => {
                const active = saveAs === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSaveAs(opt)}
                    className={`flex cursor-pointer items-center justify-between rounded-[10px] border px-2.5 py-2.5 text-[13px] font-medium transition sm:px-3 ${
                      active
                        ? "border-[#414c3c] bg-[#f2f5f1] text-[#1a1818]"
                        : "border-[#ebe0c9] bg-white text-[#7b7b7b]"
                    }`}
                  >
                    <span>{opt}</span>
                    <span
                      className={`h-3.5 w-3.5 rounded-full border ${
                        active ? "border-[#414c3c] bg-[#414c3c]" : "border-[#b5b0a4]"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {saveAs === "Other" ? (
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[#1a1818]">Address name</span>
              <input
                type="text"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder="e.g. Mom's place"
                className="w-full rounded-[10px] border border-[#ebe0c9] bg-white px-3.5 py-2.5 text-[13px] text-[#1a1818]"
              />
            </label>
          ) : null}

          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-[#1a1818]">Flat / House no. / Building</span>
            <input
              type="text"
              required
              minLength={4}
              value={line1}
              onChange={(e) => setLine1(e.target.value)}
              placeholder="e.g. 12, 3rd Main"
              className="w-full rounded-[10px] border border-[#ebe0c9] bg-white px-3.5 py-2.5 text-[13px] text-[#1a1818]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-[#1a1818]">Area / Street</span>
            <input
              type="text"
              required
              minLength={2}
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
              placeholder="e.g. Jayanagar 4th Block"
              className="w-full rounded-[10px] border border-[#ebe0c9] bg-white px-3.5 py-2.5 text-[13px] text-[#1a1818]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block min-w-0 space-y-1">
              <span className="text-[12px] font-medium text-[#1a1818]">City</span>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-w-0 rounded-[10px] border border-[#ebe0c9] bg-white px-3.5 py-2.5 text-[13px] text-[#1a1818]"
              />
            </label>
            <label className="block min-w-0 space-y-1">
              <span className="text-[12px] font-medium text-[#1a1818]">Pincode</span>
              <input
                type="text"
                required
                pattern="\d{6}"
                maxLength={6}
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
                placeholder="560011"
                className="w-full min-w-0 rounded-[10px] border border-[#ebe0c9] bg-white px-3.5 py-2.5 text-[13px] text-[#1a1818]"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-[#1a1818]">State</span>
            <input
              type="text"
              required
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              className="w-full rounded-[10px] border border-[#ebe0c9] bg-white px-3.5 py-2.5 text-[13px] text-[#1a1818]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-[#1a1818]">Landmark (optional)</span>
            <input
              type="text"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              placeholder="e.g. Near Shopping Complex"
              className="w-full rounded-[10px] border border-[#ebe0c9] bg-white px-3.5 py-2.5 text-[13px] text-[#1a1818]"
            />
          </label>

          <div className="space-y-2">
            <p className="text-[12px] font-medium text-[#1a1818]">Delivery instructions</p>
            {["Don't ring the bell", "Leave at the door", "Hand over to security"].map((opt) => {
              const selected = instructions === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setInstructions(opt)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-left text-[13px] transition ${
                    selected
                      ? "border-[#414c3c] bg-[#f2f5f1] font-medium text-[#1a1818]"
                      : "border-[#ebe0c9] bg-white text-[#7b7b7b]"
                  }`}
                >
                  <span>{opt}</span>
                  <span
                    className={`h-3.5 w-3.5 rounded-full border ${
                      selected ? "border-[#414c3c] bg-[#414c3c]" : "border-[#b5b0a4]"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#1a1818]">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 accent-[#414c3c]"
            />
            <span>Make this my default address</span>
          </label>

          <div className="fixed inset-x-0 bottom-0 z-40 rounded-t-[20px] border-t border-[#ebe0c9] bg-white px-4 py-3.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] sm:z-30 sm:rounded-none sm:px-8 sm:shadow-none">
            <div className="mx-auto flex max-w-[1120px] justify-end">
              <button
                type="submit"
                disabled={saving}
                className="w-full cursor-pointer rounded-full bg-[#414c3c] px-7 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#353f31] disabled:opacity-50 sm:w-auto"
              >
                {saving ? "Saving..." : editAddress ? "Update Address" : "Save Address"}
              </button>
            </div>
          </div>
        </form>
      </main>
    );
  }

  function renderAddressIcon(label: string) {
    const lower = label.toLowerCase();
    if (lower.includes("work") || lower.includes("office")) {
      return (
        <svg className="h-4 w-4 shrink-0 text-[#414c3c]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="6" width="14" height="10" rx="2" />
          <path d="M7 6V4.5A1.5 1.5 0 0 1 8.5 3h3A1.5 1.5 0 0 1 13 4.5V6" />
        </svg>
      );
    }
    if (lower.includes("home")) {
      return (
        <svg className="h-4 w-4 shrink-0 text-[#414c3c]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 9.5 10 3.5l7 6V17a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5Z" />
          <path d="M8 18v-5h4v5" />
        </svg>
      );
    }
    return (
      <svg className="h-4 w-4 shrink-0 text-[#414c3c]" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10 17s5-4.4 5-8.5a5 5 0 1 0-10 0C5 12.6 10 17 10 17Z" />
        <circle cx="10" cy="8.5" r="1.5" />
      </svg>
    );
  }

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-8 pb-24 sm:px-6">
      <div className="mx-auto max-w-[660px] space-y-5">
        {/* Top Bar */}
        <div className="sticky top-0 z-30 -mx-4 -mt-8 flex items-center justify-between border-b border-[#ebe0c9] bg-white px-4 py-3.5 sm:static sm:mx-0 sm:mt-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:pb-3.5">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 text-[15px] font-medium text-[#1a1818] hover:opacity-80"
          >
            <span aria-hidden="true">←</span>
            <span>Saved Addresses</span>
          </Link>
        </div>

        {errorMsg ? <ErrorState message={errorMsg} /> : null}

        {addresses.length === 0 ? (
          <EmptyState
            icon="address"
            title="No saved addresses"
            description="Add a delivery address so we know where to bring your meals."
            action={
              <Link
                href="/profile/addresses/new"
                className="hidden items-center gap-1.5 rounded-full bg-[#414c3c] px-6 py-2.5 text-[13px] font-medium text-white hover:bg-[#353f31] sm:inline-flex"
              >
                <span>Add New Address</span>
                <span aria-hidden="true">+</span>
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {addresses.map((addr) => {
              const isSelected = addr.id === selectedDefaultId;
              return (
                <div
                  key={addr.id}
                  onClick={() => setSelectedDefaultId(addr.id)}
                  className={`cursor-pointer rounded-[14px] border p-4 transition ${
                    isSelected
                      ? "border-[#414c3c] bg-[#f2f5f1]"
                      : "border-[#ebe0c9] bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        {renderAddressIcon(addr.label)}
                        <span className="text-[14px] font-medium text-[#1a1818]">{addr.label}</span>
                        {isSelected ? (
                          <span className="rounded bg-[#e2e573] px-1.5 py-0.5 text-[10px] font-medium text-[#1a1818]">
                            Default
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[12px] text-[#7b7b7b]">
                        {addr.line1}, {addr.locality}, {addr.city} {addr.pinCode}
                      </p>
                      <div className="flex items-center gap-4 pt-1 text-[12px]">
                        <Link
                          href={`/profile/addresses/new?edit=${addr.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 font-medium text-[#414c3c] hover:underline"
                        >
                          <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                            <path d="m11.5 2.5 2 2-7.5 7.5H4v-2l7.5-7.5Z" strokeLinejoin="round" />
                          </svg>
                          <span>Edit</span>
                        </Link>
                        <button
                          type="button"
                          disabled={busyId === addr.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDelete(addr.id);
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#b91c1c] hover:underline disabled:opacity-50"
                        >
                          <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                            <path d="M3 4.5h10M6 4.5V3h4v1.5M5 4.5l.5 8.5h5l.5-8.5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          <span>{busyId === addr.id ? "Removing..." : "Delete"}</span>
                        </button>
                      </div>
                    </div>
                    <span
                      className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        isSelected ? "border-[#414c3c]" : "border-[#b5b0a4]"
                      }`}
                    >
                      {isSelected ? <span className="h-2 w-2 rounded-full bg-[#414c3c]" /> : null}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="fixed inset-x-0 bottom-0 z-40 rounded-t-[20px] border-t border-[#ebe0c9] bg-white px-4 py-3.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] sm:z-30 sm:rounded-none sm:px-8 sm:shadow-none">
          <div className="mx-auto flex max-w-[1120px] justify-end">
            <Link
              href="/profile/addresses/new"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#414c3c] px-6 py-2.5 text-[14px] font-medium text-white transition hover:bg-[#353f31] sm:w-auto"
            >
              <span>Add New Address</span>
              <span aria-hidden="true">+</span>
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
