"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type { ProfileBundle } from "@/models/profile.model";
import { EmptyState, ErrorState } from "@/components/StateBlocks";

interface ProfileViewProps {
  initialData: ProfileBundle;
  disclaimerText: string;
}

export function ProfileView({ initialData, disclaimerText }: ProfileViewProps) {
  const router = useRouter();
  const [data, setData] = useState<ProfileBundle>(initialData);
  const [fullName, setFullName] = useState(initialData.customer.fullName);
  const [phone, setPhone] = useState(initialData.customer.phone ?? "");
  const [goalId, setGoalId] = useState(initialData.profile.goalId ?? "");
  const [dietId, setDietId] = useState(initialData.profile.dietaryPreferenceId ?? "");
  const [spiceLevel, setSpiceLevel] = useState<"" | "mild" | "medium" | "spicy">(
    initialData.profile.spiceLevel ?? ""
  );
  const [allergenIds, setAllergenIds] = useState<string[]>(initialData.selectedAllergenIds);
  const [acceptDisclaimer, setAcceptDisclaimer] = useState(
    Boolean(initialData.profile.disclaimerAcceptedAt)
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Address form state
  const [addrLabel, setAddrLabel] = useState("Home");
  const [recipientName, setRecipientName] = useState(initialData.customer.fullName);
  const [addrPhone, setAddrPhone] = useState(initialData.customer.phone ?? "");
  const [line1, setLine1] = useState("");
  const [locality, setLocality] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [stateName, setStateName] = useState("Karnataka");
  const [pinCode, setPinCode] = useState("");
  const [addingAddr, setAddingAddr] = useState(false);

  function toggleAllergen(id: string) {
    setAllergenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone,
          goalId: goalId || null,
          dietaryPreferenceId: dietId || null,
          spiceLevel: spiceLevel || null,
          allergenIds,
          acceptDisclaimer,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Could not save profile.");
        return;
      }
      setData(json.data);
      setSavedMsg("Profile and food preferences saved.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    setAddingAddr(true);
    setError(null);

    try {
      const res = await fetch("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: addrLabel,
          recipientName,
          phone: addrPhone,
          line1,
          locality,
          city,
          state: stateName,
          pinCode,
          isDefault: data.addresses.length === 0,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Could not add address.");
        return;
      }
      setLine1("");
      setLocality("");
      setPinCode("");
      const refreshed = await fetch("/api/profile").then((r) => r.json());
      if (refreshed.ok) {
        setData(refreshed.data);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setAddingAddr(false);
    }
  }

  async function handleRemoveAddress(id: string) {
    await fetch(`/api/addresses/${id}`, { method: "DELETE" });
    setData((prev) => ({
      ...prev,
      addresses: prev.addresses.filter((a) => a.id !== id),
    }));
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Your Profile &amp; Preferences</h1>
          <p className="text-sm text-[var(--text-secondary)]">{data.customer.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="rounded-lg border border-[var(--border-subtle)] bg-white px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
        >
          Sign out
        </button>
      </div>

      {error ? <ErrorState message={error} /> : null}
      {savedMsg ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          {savedMsg}
        </div>
      ) : null}

      <form
        onSubmit={handleSaveProfile}
        className="space-y-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
      >
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">Personal &amp; Food Details</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="fullName" className="block text-sm font-medium">
              Full name
            </label>
            <input
              id="fullName"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your full name"
              className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="phone" className="block text-sm font-medium">
              Phone number
            </label>
            <input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 9876543210"
              className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="goal" className="block text-sm font-medium">
              Health goal
            </label>
            <select
              id="goal"
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            >
              <option value="">Select a goal</option>
              {data.options.goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="diet" className="block text-sm font-medium">
              Diet preference
            </label>
            <select
              id="diet"
              value={dietId}
              onChange={(e) => setDietId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            >
              <option value="">Select diet</option>
              {data.options.diets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="spice" className="block text-sm font-medium">
              Spice level
            </label>
            <select
              id="spice"
              value={spiceLevel}
              onChange={(e) => setSpiceLevel(e.target.value as "" | "mild" | "medium" | "spicy")}
              className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            >
              <option value="">No preference</option>
              <option value="mild">Mild</option>
              <option value="medium">Medium</option>
              <option value="spicy">Spicy</option>
            </select>
          </div>
        </div>

        <div>
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Allergies (these ingredients will always be blocked from your meals)
          </p>
          <div className="mt-2 flex flex-wrap gap-3">
            {data.options.allergens.map((al) => (
              <label
                key={al.id}
                className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-sm"
              >
                <input
                  type="checkbox"
                  checked={allergenIds.includes(al.id)}
                  onChange={() => toggleAllergen(al.id)}
                />
                {al.name}
              </label>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[var(--bg-muted)] p-4 text-xs text-[var(--text-secondary)]">
          <p className="font-semibold text-[var(--text-primary)]">Nutrition Disclaimer</p>
          <p className="mt-1">{disclaimerText}</p>
          <label className="mt-3 flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={acceptDisclaimer}
              onChange={(e) => setAcceptDisclaimer(e.target.checked)}
            />
            I understand and accept this nutrition disclaimer
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save profile"}
        </button>
      </form>

      <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">Saved Delivery Addresses</h2>

        {data.addresses.length === 0 ? (
          <EmptyState
            title="No saved addresses yet"
            description="Add a delivery address below so we can check if your PIN code is serviceable."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {data.addresses.map((addr) => (
              <div
                key={addr.id}
                className="flex items-start justify-between rounded-xl border border-[var(--border-subtle)] p-4 text-sm"
              >
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {addr.label} {addr.isDefault ? "(Default)" : ""}
                  </p>
                  <p className="text-[var(--text-secondary)]">
                    {addr.recipientName} · {addr.phone}
                  </p>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    {addr.line1}, {addr.locality}, {addr.city}, {addr.state} - {addr.pinCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveAddress(addr.id)}
                  className="text-xs font-medium text-red-700 hover:underline"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAddAddress} className="mt-4 grid gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-3">
          <input
            placeholder="Label (Home / Office)"
            value={addrLabel}
            onChange={(e) => setAddrLabel(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          <input
            placeholder="Recipient name"
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          <input
            placeholder="Phone number"
            value={addrPhone}
            onChange={(e) => setAddrPhone(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          <input
            placeholder="House / Flat / Street"
            value={line1}
            onChange={(e) => setLine1(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm sm:col-span-2"
          />
          <input
            placeholder="Locality / Area"
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          <input
            placeholder="City"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          <input
            placeholder="State"
            value={stateName}
            onChange={(e) => setStateName(e.target.value)}
            required
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          <input
            placeholder="6-digit PIN code"
            value={pinCode}
            onChange={(e) => setPinCode(e.target.value)}
            required
            pattern="\d{6}"
            className="rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-sm"
          />
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={addingAddr}
              className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
            >
              {addingAddr ? "Adding address..." : "Add address"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
