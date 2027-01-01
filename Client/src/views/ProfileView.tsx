"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ProfileBundle } from "@/models/profile.model";
import type { DashboardBundle } from "@/models/subscription.model";
import { formatPaiseInr } from "@/lib/money";
import { ErrorState } from "@/components/StateBlocks";
import { StateBottomSheet } from "@/components/StateBottomSheet";

interface ProfileViewProps {
  initialData: ProfileBundle;
  subscription?: DashboardBundle["subscription"];
  disclaimerText: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "DD";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

function formatInrClean(paise: number): string {
  const formatted = formatPaiseInr(paise);
  return formatted.endsWith(".00") ? formatted.slice(0, -3) : formatted;
}

function formatDisplayDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function MacroIcon({ kind }: { kind: "calories" | "protein" | "carbs" | "fats" }) {
  if (kind === "calories") {
    return (
      <svg className="h-3.5 w-3.5 text-[#7b7b7b]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2c1 4 4 6 4 10a4 4 0 1 1-8 0c0-2 1-4 2-6 0 2 1 3 2 3 0-3 0-5 0-7z" />
      </svg>
    );
  }
  if (kind === "protein") {
    return (
      <svg className="h-3.5 w-3.5 text-[#7b7b7b]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
      </svg>
    );
  }
  if (kind === "carbs") {
    return (
      <svg className="h-3.5 w-3.5 text-[#7b7b7b]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 12h16M12 4v16M7 7l10 10M17 7L7 17" />
      </svg>
    );
  }
  return (
    <svg className="h-3.5 w-3.5 text-[#7b7b7b]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />
    </svg>
  );
}

function MenuRowIcon({
  kind,
}: {
  kind: "pause" | "payments" | "wallet" | "bell" | "refer" | "support" | "terms";
}) {
  const cls = "h-[18px] w-[18px] shrink-0 text-[#414c3c]";
  switch (kind) {
    case "pause":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <line x1="10" y1="9" x2="10" y2="15" />
          <line x1="14" y1="9" x2="14" y2="15" />
        </svg>
      );
    case "payments":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 2v20l3-2 3 2 2-2 2 2 3-2 3 2V2H4z" />
          <path d="M8 8h8M8 12h8M8 16h5" />
        </svg>
      );
    case "wallet":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4" />
          <path d="M3 5v14a2 2 0 0 0 2 2h16v-5" />
          <path d="M18 12a2 2 0 0 0 0 4h4v-4z" />
        </svg>
      );
    case "bell":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      );
    case "refer":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 12 20 22 4 22 4 12" />
          <rect x="2" y="7" width="20" height="5" />
          <line x1="12" y1="22" x2="12" y2="7" />
        </svg>
      );
    case "support":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
          <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
        </svg>
      );
    case "terms":
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
  }
}

function isSyntheticPhoneEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.endsWith("@phone.drdiet.local"));
}

export function ProfileView({
  initialData,
  subscription = null,
  disclaimerText,
}: ProfileViewProps) {
  const router = useRouter();
  const [data, setData] = useState<ProfileBundle>(initialData);
  const [fullName, setFullName] = useState(initialData.customer.fullName);
  const [email, setEmail] = useState(
    isSyntheticPhoneEmail(initialData.customer.email) ? "" : (initialData.customer.email ?? "")
  );
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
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

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [changingPhone, setChangingPhone] = useState(false);
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneOtp, setPhoneOtp] = useState("");
  const [phoneOtpError, setPhoneOtpError] = useState<string | null>(null);
  const [phoneOtpBusy, setPhoneOtpBusy] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [addAddressOpen, setAddAddressOpen] = useState(false);
  const [notificationsOn, setNotificationsOn] = useState(true);
  const [notifSheetOpen, setNotifSheetOpen] = useState(false);
  const [notifUpdates, setNotifUpdates] = useState({ sms: true, whatsapp: true, email: false });
  const [notifOffers, setNotifOffers] = useState({ sms: false, whatsapp: false, email: false });
  const [gender, setGender] = useState<"Male" | "Female" | "Other">("Male");
  const [dob, setDob] = useState("1994-08-14");
  const [heightCm, setHeightCm] = useState("176");
  const [weightKg, setWeightKg] = useState("82");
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

  const activeGoalName =
    data.options.goals.find((g) => g.id === goalId)?.name ?? "Weight Loss";
  const activeDietName =
    data.options.diets.find((d) => d.id === dietId)?.name ?? "Balanced";
  const activeAllergenNames = data.options.allergens
    .filter((a) => allergenIds.includes(a.id))
    .map((a) => `No ${a.name}`);

  const deliveredCount = subscription
    ? Math.max(0, subscription.mealsPurchased - subscription.mealsRemaining)
    : 0;
  const totalMeals = subscription?.mealsPurchased ?? 0;
  const progressPct =
    totalMeals > 0 ? Math.min(100, Math.round((deliveredCount / totalMeals) * 100)) : 0;

  function toggleAllergen(id: string) {
    setAllergenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!acceptDisclaimer) {
      setError("Please tick the nutrition disclaimer checkbox below before saving.");
      return;
    }
    setSaving(true);
    setError(null);
    setSavedMsg(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email: email.trim(),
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
      setEditProfileOpen(false);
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
      setAddAddressOpen(false);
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

  if (editProfileOpen) {
    return (
      <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-1 pb-28 sm:px-6 sm:pt-2">
        <form onSubmit={handleSaveProfile} className="mx-auto max-w-[680px] space-y-5">
          <button
            type="button"
            onClick={() => {
              setEditProfileOpen(false);
              setError(null);
            }}
            className="fixed inset-x-0 top-0 z-40 flex h-[64px] w-full cursor-pointer items-center gap-2 border-b border-[#ebe0c9] bg-white px-4 text-left text-[15px] font-medium text-[#414c3c] shadow-xs hover:bg-[#f2f5f1] sm:static sm:h-auto sm:rounded-[12px] sm:border-0 sm:py-3"
          >
            <span aria-hidden="true">←</span>
            <span>Edit Profile</span>
          </button>

          <label className="!mt-2 flex cursor-pointer flex-col items-center gap-2 sm:!mt-5 sm:pt-2">
            <div className="relative flex h-[64px] w-[64px] items-center justify-center overflow-hidden rounded-full bg-[#f2f5f1] text-[20px] font-semibold text-[#414c3c]">
              {avatarPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarPreview} alt="Profile" className="h-full w-full object-cover" />
              ) : (
                getInitials(fullName || "Customer")
              )}
              <span className="absolute -right-0.5 -bottom-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-[#414c3c] text-white">
                <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </span>
            </div>
            <span className="text-[12px] font-medium text-[#414c3c] hover:underline">
              Change Photo
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setAvatarPreview(URL.createObjectURL(file));
              }}
            />
          </label>

          {error ? <ErrorState message={error} /> : null}

          <div className="space-y-4">
            <div>
              <label className="block text-[13px] font-medium text-[#414c3c]">Full Name</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="mt-1.5 w-full rounded-[12px] border border-[#ebe0c9] bg-white px-4 py-2.5 text-[14px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#414c3c]">Mobile Number</label>
              <div className="mt-1.5 flex items-center gap-2.5 rounded-[12px] border border-[#ebe0c9] bg-[#f2f5f1]/60 px-4 py-2.5 focus-within:border-[#414c3c]">
                <span className="border-r border-[#ebe0c9] pr-2.5 text-[14px] text-[#7b7b7b]">+91</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  readOnly={!changingPhone}
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                    setPhoneOtpError(null);
                  }}
                  placeholder="98765 43210"
                  className="min-w-0 flex-1 bg-transparent text-[14px] text-[#1a1818] focus:outline-none"
                />
                {!changingPhone ? (
                  <button
                    type="button"
                    onClick={() => {
                      setChangingPhone(true);
                      setPhoneOtpSent(false);
                      setPhoneOtp("");
                      setPhoneOtpError(null);
                    }}
                    className="shrink-0 cursor-pointer text-[12px] font-medium text-[#414c3c] hover:underline"
                  >
                    Change
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={phoneOtpBusy || phone.replace(/\D/g, "").length !== 10}
                    onClick={async () => {
                      const clean = phone.replace(/\D/g, "");
                      setPhoneOtpBusy(true);
                      setPhoneOtpError(null);
                      try {
                        const res = await fetch("/api/auth/mobile/send", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ phone: clean }),
                        });
                        const json = await res.json();
                        if (!res.ok) {
                          setPhoneOtpError(json.error?.message ?? "Could not send OTP.");
                          return;
                        }
                        setPhoneOtpSent(true);
                      } catch {
                        setPhoneOtpError("Network error. Please try again.");
                      } finally {
                        setPhoneOtpBusy(false);
                      }
                    }}
                    className="shrink-0 cursor-pointer text-[12px] font-medium text-[#414c3c] underline disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {phoneOtpBusy ? "Sending..." : phoneOtpSent ? "Resend OTP" : "Send OTP"}
                  </button>
                )}
              </div>
              {phoneOtpSent ? (
                <div className="mt-2 space-y-1">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    disabled={phoneOtpBusy}
                    value={phoneOtp}
                    onChange={async (e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                      setPhoneOtp(digits);
                      setPhoneOtpError(null);
                      if (digits.length === 6) {
                        setPhoneOtpBusy(true);
                        try {
                          const res = await fetch("/api/auth/mobile/verify", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ phone: phone.replace(/\D/g, ""), token: digits }),
                          });
                          const json = await res.json();
                          if (!res.ok) {
                            setPhoneOtpError(json.error?.message ?? "Incorrect OTP.");
                            return;
                          }
                          setChangingPhone(false);
                          setPhoneOtpSent(false);
                          setPhoneOtp("");
                        } catch {
                          setPhoneOtpError("Network error. Please try again.");
                        } finally {
                          setPhoneOtpBusy(false);
                        }
                      }
                    }}
                    placeholder="Enter 6-digit OTP (DEMO: 111111)"
                    className="w-full rounded-[12px] border border-[#ebe0c9] bg-white px-4 py-2 text-[13px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
              ) : null}
              {phoneOtpError ? (
                <p className="mt-1 text-[11px] font-medium text-red-600">{phoneOtpError}</p>
              ) : (
                <p className="mt-1 text-[11px] text-[#7b7b7b]">
                  We&apos;ll send an OTP to verify a new number.
                </p>
              )}
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#414c3c]">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                className="mt-1.5 w-full rounded-[12px] border border-[#ebe0c9] bg-white px-4 py-2.5 text-[14px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#414c3c]">Gender</label>
              <div className="mt-1.5 grid grid-cols-3 gap-2.5">
                {(["Male", "Female", "Other"] as const).map((g) => {
                  const selected = gender === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className={`flex cursor-pointer items-center gap-2 rounded-[12px] border px-3 py-2.5 text-[13px] font-medium ${
                        selected
                          ? "border-[#414c3c] bg-[#f2f5f1] text-[#414c3c]"
                          : "border-[#ebe0c9] bg-white text-[#7b7b7b]"
                      }`}
                    >
                      <span
                        className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] ${
                          selected
                            ? "bg-[#414c3c] text-white"
                            : "border border-[#d8d3c8] text-transparent"
                        }`}
                      >
                        ✓
                      </span>
                      <span>{g}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#414c3c]">Date of Birth</label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="mt-1.5 w-full rounded-[12px] border border-[#ebe0c9] bg-white px-4 py-2.5 text-[14px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#414c3c]">Height (cm)</label>
                <input
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="mt-1.5 w-full rounded-[12px] border border-[#ebe0c9] bg-white px-4 py-2.5 text-[14px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#414c3c]">Weight (kg)</label>
                <input
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="mt-1.5 w-full rounded-[12px] border border-[#ebe0c9] bg-white px-4 py-2.5 text-[14px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                />
              </div>
            </div>

            {/* Goal, Diet, Spice & Allergens */}
            <div className="space-y-3 rounded-[16px] border border-[#ebe0c9] bg-white p-4">
              <p className="text-[14px] font-medium text-[#414c3c]">Nutrition Preferences</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <LuxurySelect
                  value={goalId}
                  onChange={(e) => setGoalId(e.target.value)}
                  className="rounded-[10px] border border-[#ebe0c9] bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select goal</option>
                  {data.options.goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </LuxurySelect>
                <LuxurySelect
                  value={dietId}
                  onChange={(e) => setDietId(e.target.value)}
                  className="rounded-[10px] border border-[#ebe0c9] bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select diet</option>
                  {data.options.diets.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </LuxurySelect>
                <LuxurySelect
                  value={spiceLevel}
                  onChange={(e) =>
                    setSpiceLevel(e.target.value as "" | "mild" | "medium" | "spicy")
                  }
                  className="rounded-[10px] border border-[#ebe0c9] bg-white px-3 py-2 text-sm"
                >
                  <option value="">Any spice</option>
                  <option value="mild">Mild</option>
                  <option value="medium">Medium</option>
                  <option value="spicy">Spicy</option>
                </LuxurySelect>
              </div>
              <div className="flex flex-wrap gap-2">
                {data.options.allergens.map((a) => {
                  const selected = allergenIds.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => toggleAllergen(a.id)}
                      className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium ${
                        selected
                          ? "border-[#414c3c] bg-[#414c3c] text-white"
                          : "border-[#ebe0c9] bg-white text-[#414c3c]"
                      }`}
                    >
                      {a.name}
                    </button>
                  );
                })}
              </div>
              <div
                className={`rounded-[10px] border p-3 text-xs ${
                  !acceptDisclaimer && error
                    ? "border-red-300 bg-red-50 text-red-900"
                    : "border-transparent bg-[#f8f4ec] text-[#5a6554]"
                }`}
              >
                <p>{disclaimerText}</p>
                <label className="mt-2 flex cursor-pointer items-center gap-2 font-medium text-[#414c3c]">
                  <input
                    type="checkbox"
                    checked={acceptDisclaimer}
                    onChange={(e) => {
                      setAcceptDisclaimer(e.target.checked);
                      if (e.target.checked) setError(null);
                    }}
                  />
                  I understand and accept the nutrition disclaimer.
                </label>
              </div>
            </div>
          </div>

          <div className="fixed right-0 bottom-0 left-0 z-40 rounded-t-[20px] border-t border-[#ebe0c9] bg-white px-4 py-3.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] sm:z-20 sm:rounded-none sm:py-3 sm:shadow-none">
            <div className="mx-auto flex max-w-[680px] justify-end">
              <button
                type="submit"
                disabled={saving}
                className="w-full cursor-pointer rounded-full bg-[#414c3c] px-6 py-2.5 text-[14px] font-medium text-white hover:bg-[#323b2e] disabled:opacity-60 sm:w-auto sm:min-w-[180px]"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </form>
        {/* Delete your account? bottom sheet */}
      <StateBottomSheet
        open={deleteAccountOpen}
        onClose={() => setDeleteAccountOpen(false)}
        title="Delete your account?"
        descriptionLines={[
          "We'll review your request first.",
          "Some order and payment records may be kept where the law requires it.",
        ]}
        primaryAction={{
          label: "Send request",
          onClick: () => {
            setDeleteAccountOpen(false);
            setSavedMsg("Account deletion request submitted. Our team will review it shortly.");
          },
        }}
        secondaryAction={{
          label: "Keep account",
          onClick: () => setDeleteAccountOpen(false),
        }}
      />
    </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f8f4ec] px-4 pt-1 pb-28 sm:px-6 sm:pt-2 sm:pb-10">
      <div className="mx-auto max-w-[680px] space-y-4">
        <h1 className="text-[24px] leading-[32px] font-medium text-[#414c3c] sm:text-[28px] sm:leading-[36px]">
          My Profile
        </h1>

        {error ? <ErrorState message={error} /> : null}
        {savedMsg ? (
          <div className="rounded-[12px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            {savedMsg}
          </div>
        ) : null}

        {/* Customer Identity Card */}
        <section className="flex items-center justify-between gap-4 rounded-[16px] border border-[#ebe0c9] bg-white p-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-[52px] w-[52px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#f2f5f1] text-[18px] font-semibold text-[#414c3c]">
              {avatarPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarPreview} alt="Profile" className="h-full w-full object-cover" />
              ) : (
                getInitials(data.customer.fullName || "Customer")
              )}
            </div>
            <div>
              <p className="text-[16px] font-medium text-[#1a1818]">
                {data.customer.fullName || "Dr Diet Customer"}
              </p>
              <p className="text-[13px] text-[#7b7b7b]">
                {data.customer.phone ?? "No phone saved"}
              </p>
              {data.customer.email && !isSyntheticPhoneEmail(data.customer.email) ? (
                <p className="text-[13px] text-[#7b7b7b]">{data.customer.email}</p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            aria-label="Edit Profile"
            onClick={() => setEditProfileOpen((v) => !v)}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border border-[#ebe0c9] bg-[#f8f4ec] text-sm text-[#414c3c] hover:bg-[#f2f5f1]"
          >
            ✎
          </button>
        </section>

        {/* Active Plan Card */}
        {subscription ? (
          <section className="flex flex-col">
            <div className="relative z-10 space-y-3 rounded-[18px] bg-[#414c3c] px-5 py-5 text-white">
              <p className="text-[12px] text-[#e2e573]">
                Active Plan | {subscription.deliveryPreference === "consolidated" ? "Combined" : "Separate"} · Mon–Fri
              </p>
              <div className="space-y-1">
                <h2 className="text-[22px] leading-[28px] font-medium text-white">
                  {subscription.bandName ?? "Monthly Plan"} · {activeGoalName}
                </h2>
                <p className="text-[13px] text-[#f8f4ec]">
                  {subscription.finalPaidPaise !== null && subscription.mealsPurchased > 0
                    ? `${formatInrClean(Math.round(subscription.finalPaidPaise / subscription.mealsPurchased))}/meal · ${formatInrClean(subscription.finalPaidPaise)} · `
                    : ""}
                  {subscription.mealsPurchased} meals
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-[#e2e573] px-2.5 py-0.5 text-[11px] font-medium text-[#414c3c]">
                  Status: {subscription.status}
                </span>
                <span className="rounded-full bg-[#e2e573] px-2.5 py-0.5 text-[11px] font-medium text-[#414c3c]">
                  Renews {formatDisplayDate(subscription.endDate)}
                </span>
              </div>
              <div className="pt-1">
                <Link
                  href="/profile/plan"
                  className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-1.5 text-[13px] font-medium text-[#414c3c] hover:bg-[#f8f4ec]"
                >
                  <span>Manage Plan</span>
                  <span aria-hidden="true">›</span>
                </Link>
              </div>
            </div>
            <div className="-mt-3 space-y-1.5 rounded-b-[18px] bg-[#e2e573] px-5 pt-5 pb-3 text-[12px] font-medium text-[#414c3c]">
              <div className="flex items-center justify-between">
                <span>
                  {deliveredCount} of {totalMeals} meals delivered
                </span>
                <span>{subscription.mealsRemaining} left</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/60">
                <div
                  className="h-full rounded-full bg-[#414c3c]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </section>
        ) : (
          <section className="flex items-center justify-between gap-4 rounded-[16px] bg-[#414c3c] p-5 text-white">
            <div>
              <p className="text-[12px] text-[#e2e573]">No Active Plan</p>
              <p className="text-[18px] font-medium">Start your personalised meal plan</p>
            </div>
            <Link
              href="/"
              className="rounded-full bg-[#e2e573] px-4 py-2 text-[13px] font-medium text-[#414c3c]"
            >
              Build Plan ›
            </Link>
          </section>
        )}

        {/* My Goals Card */}
        <section className="space-y-3 rounded-[16px] border border-[#ebe0c9] bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-medium text-[#1a1818]">My Goals</h2>
            <Link
              href="/profile/goals"
              className="text-[13px] font-medium text-[#414c3c] hover:underline"
            >
              Edit
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {(
              [
                { kind: "calories", label: "Calories", value: "1,800 kcal" },
                { kind: "protein", label: "Protein", value: "120 g" },
                { kind: "carbs", label: "Carbs", value: "180 g" },
                { kind: "fats", label: "Fats", value: "60 g" },
              ] as const
            ).map((m) => (
              <div key={m.label} className="rounded-[10px] bg-[#f2f5f1] px-3 py-2.5">
                <p className="flex items-center gap-1 text-[11px] text-[#7b7b7b]">
                  <MacroIcon kind={m.kind} />
                  <span>{m.label}</span>
                </p>
                <p className="mt-0.5 text-[15px] font-semibold text-[#1a1818]">{m.value}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-[8px] bg-[#f2f5f1] px-2.5 py-1 text-[12px] font-medium text-[#414c3c]">
              {activeGoalName}
            </span>
            <span className="rounded-[8px] bg-[#f2f5f1] px-2.5 py-1 text-[12px] font-medium text-[#414c3c]">
              {activeDietName}
            </span>
            {activeAllergenNames.map((name) => (
              <span
                key={name}
                className="rounded-[8px] bg-[#f2f5f1] px-2.5 py-1 text-[12px] font-medium text-[#414c3c]"
              >
                {name}
              </span>
            ))}
          </div>
        </section>

        {/* Expandable Edit Profile & Allergens Form */}
        {editProfileOpen ? (
          <form
            onSubmit={handleSaveProfile}
            className="space-y-4 rounded-[16px] border border-[#ebe0c9] bg-white p-5"
          >
            <h3 className="text-[16px] font-medium text-[#414c3c]">
              Edit Profile &amp; Preferences
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#414c3c]">Full name</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="mt-1 w-full rounded-[10px] border border-[#ebe0c9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#414c3c]">Phone number</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="mt-1 w-full rounded-[10px] border border-[#ebe0c9] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#414c3c]">Health goal</label>
                <LuxurySelect
                  value={goalId}
                  onChange={(e) => setGoalId(e.target.value)}
                  className="mt-1 w-full rounded-[10px] border border-[#ebe0c9] bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select goal</option>
                  {data.options.goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </LuxurySelect>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#414c3c]">Diet preference</label>
                <LuxurySelect
                  value={dietId}
                  onChange={(e) => setDietId(e.target.value)}
                  className="mt-1 w-full rounded-[10px] border border-[#ebe0c9] bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select diet</option>
                  {data.options.diets.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </LuxurySelect>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#414c3c]">Spice level</label>
                <LuxurySelect
                  value={spiceLevel}
                  onChange={(e) =>
                    setSpiceLevel(e.target.value as "" | "mild" | "medium" | "spicy")
                  }
                  className="mt-1 w-full rounded-[10px] border border-[#ebe0c9] bg-white px-3 py-2 text-sm"
                >
                  <option value="">Any</option>
                  <option value="mild">Mild</option>
                  <option value="medium">Medium</option>
                  <option value="spicy">Spicy</option>
                </LuxurySelect>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#414c3c]">
                Allergens (hard exclusions applied first)
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {data.options.allergens.map((a) => {
                  const selected = allergenIds.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => toggleAllergen(a.id)}
                      className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium ${
                        selected
                          ? "border-[#414c3c] bg-[#414c3c] text-white"
                          : "border-[#ebe0c9] bg-white text-[#414c3c]"
                      }`}
                    >
                      {a.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className={`rounded-[10px] border p-3 text-xs ${
                !acceptDisclaimer && error
                  ? "border-red-300 bg-red-50 text-red-900"
                  : "border-transparent bg-[#f8f4ec] text-[#5a6554]"
              }`}
            >
              <p>{disclaimerText}</p>
              <label className="mt-2 flex cursor-pointer items-center gap-2 font-medium text-[#414c3c]">
                <input
                  type="checkbox"
                  checked={acceptDisclaimer}
                  onChange={(e) => {
                    setAcceptDisclaimer(e.target.checked);
                    if (e.target.checked) setError(null);
                  }}
                />
                I understand and accept the nutrition disclaimer.
              </label>
            </div>

            {error ? (
              <p className="text-xs font-medium text-red-700">{error}</p>
            ) : null}

            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-full bg-[#414c3c] px-5 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </form>
        ) : null}

        {/* Saved Addresses Card */}
        <section className="space-y-3 rounded-[16px] border border-[#ebe0c9] bg-white p-4">
          <div className="flex items-center justify-between">
            <Link href="/profile/addresses" className="text-[16px] font-medium text-[#1a1818] hover:underline">
              Saved Addresses
            </Link>
            <div className="flex items-center gap-3">
              <Link
                href="/profile/addresses/new"
                className="text-[13px] font-medium text-[#414c3c] hover:underline"
              >
                + Add
              </Link>
              <Link
                href="/profile/addresses"
                className="text-[13px] text-[#7b7b7b] hover:text-[#1a1818]"
              >
                Manage ›
              </Link>
            </div>
          </div>

          {data.addresses.length === 0 ? (
            <p className="text-sm text-[#7b7b7b]">No saved delivery addresses yet.</p>
          ) : (
            <div className="divide-y divide-[#ebe0c9]">
              {data.addresses.map((addr) => (
                <div key={addr.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f2f5f1] text-[#414c3c]">
                      {addr.label.toLowerCase().includes("work") ? (
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="2" y="7" width="20" height="14" rx="2" />
                          <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
                        </svg>
                      ) : (
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9.5z" />
                          <path d="M9 21V13h6v8" />
                        </svg>
                      )}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-medium text-[#1a1818]">
                          {addr.label}
                        </span>
                        {addr.isDefault ? (
                          <span className="rounded bg-[#e2e573] px-1.5 py-0.5 text-[10px] font-medium text-[#414c3c]">
                            Default
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[12px] text-[#7b7b7b]">
                        {addr.line1}, {addr.locality}, {addr.city} {addr.pinCode}
                      </p>
                      {addr.instructions ? (
                        <span className="mt-1 inline-block rounded-full bg-[#f2f5f1] px-2 py-0.5 text-[11px] text-[#414c3c]">
                          ✓ {addr.instructions}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRemoveAddress(addr.id)}
                    className="cursor-pointer text-xs text-red-700 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}

          {addAddressOpen ? (
            <form
              onSubmit={handleAddAddress}
              className="space-y-3 border-t border-[#ebe0c9] pt-3"
            >
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="Label (Home/Work)"
                  required
                  className="rounded-[10px] border border-[#ebe0c9] px-3 py-2 text-sm"
                />
                <input
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Recipient name"
                  required
                  className="rounded-[10px] border border-[#ebe0c9] px-3 py-2 text-sm"
                />
                <input
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  placeholder="Delivery phone"
                  required
                  className="rounded-[10px] border border-[#ebe0c9] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="Address line 1"
                  required
                  className="rounded-[10px] border border-[#ebe0c9] px-3 py-2 text-sm"
                />
                <input
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="Locality (e.g. Koramangala)"
                  required
                  className="rounded-[10px] border border-[#ebe0c9] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  required
                  className="rounded-[10px] border border-[#ebe0c9] px-3 py-2 text-sm"
                />
                <input
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="State"
                  required
                  className="rounded-[10px] border border-[#ebe0c9] px-3 py-2 text-sm"
                />
                <input
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  placeholder="6-digit PIN"
                  required
                  className="rounded-[10px] border border-[#ebe0c9] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={addingAddr}
                className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-2 text-xs font-medium text-white disabled:opacity-60"
              >
                {addingAddr ? "Adding..." : "Save Address"}
              </button>
            </form>
          ) : null}
        </section>

        {/* Settings & Actions List Card */}
        <section className="divide-y divide-[#ebe0c9] rounded-[16px] border border-[#ebe0c9] bg-white px-4">
          <Link
            href="/profile/pause"
            className="flex items-center justify-between py-3.5 text-[14px] text-[#1a1818] hover:text-[#414c3c]"
          >
            <span className="flex items-center gap-3">
              <MenuRowIcon kind="pause" />
              <span>Pause / Skip Meals</span>
            </span>
            <span className="text-[#7b7b7b]">›</span>
          </Link>
          <Link
            href="/profile/payments"
            className="flex items-center justify-between py-3.5 text-[14px] text-[#1a1818] hover:text-[#414c3c]"
          >
            <span className="flex items-center gap-3">
              <MenuRowIcon kind="payments" />
              <span>Payments &amp; Invoices</span>
            </span>
            <span className="text-[#7b7b7b]">›</span>
          </Link>
          <Link
            href="/wallet"
            className="flex items-center justify-between py-3.5 text-[14px] text-[#1a1818] hover:text-[#414c3c]"
          >
            <span className="flex items-center gap-3">
              <MenuRowIcon kind="wallet" />
              <span>Wallet &amp; Refunds</span>
            </span>
            <span className="text-[#7b7b7b]">›</span>
          </Link>
          <div className="flex items-center justify-between py-3.5 text-[14px] text-[#1a1818]">
            <button
              type="button"
              onClick={() => setNotifSheetOpen(true)}
              className="flex cursor-pointer items-center gap-3 text-left hover:text-[#414c3c]"
            >
              <MenuRowIcon kind="bell" />
              <span>Notifications</span>
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={notificationsOn}
              onClick={() => setNotifSheetOpen(true)}
              className={`relative inline-flex h-[22px] w-[38px] cursor-pointer items-center rounded-full transition ${
                notificationsOn ? "bg-[#414c3c]" : "bg-[#d8d3c8]"
              }`}
            >
              <span
                className={`inline-block h-[16px] w-[16px] transform rounded-full bg-white transition ${
                  notificationsOn ? "translate-x-[18px]" : "translate-x-[3px]"
                }`}
              />
            </button>
          </div>
          <Link
            href="/profile/refer"
            className="flex items-center justify-between py-3.5 text-[14px] text-[#1a1818] hover:text-[#414c3c]"
          >
            <span className="flex items-center gap-3">
              <MenuRowIcon kind="refer" />
              <span>Refer &amp; Earn</span>
            </span>
            <span className="flex items-center gap-2">
              <span className="rounded bg-[#e2e573] px-2 py-0.5 text-[11px] font-medium text-[#414c3c]">
                Get ₹500
              </span>
              <span className="text-[#7b7b7b]">›</span>
            </span>
          </Link>
          <Link
            href="/profile/help"
            className="flex items-center justify-between py-3.5 text-[14px] text-[#1a1818] hover:text-[#414c3c]"
          >
            <span className="flex items-center gap-3">
              <MenuRowIcon kind="support" />
              <span>Help &amp; Support</span>
            </span>
            <span className="text-[#7b7b7b]">›</span>
          </Link>
          <Link
            href="/profile/terms"
            className="flex items-center justify-between py-3.5 text-[14px] text-[#1a1818] hover:text-[#414c3c]"
          >
            <span className="flex items-center gap-3">
              <MenuRowIcon kind="terms" />
              <span>Terms &amp; Privacy Policy</span>
            </span>
            <span className="text-[#7b7b7b]">›</span>
          </Link>
        </section>

        <button
          type="button"
          onClick={() => setLogoutModalOpen(true)}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#414c3c] bg-white py-3 text-[15px] font-medium text-[#414c3c] hover:bg-[#f2f5f1]"
        >
          <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          <span>Log Out</span>
        </button>

        <div className="flex flex-col items-center gap-2 pb-4">
          <button
            type="button"
            onClick={() => setDeleteAccountOpen(true)}
            className="cursor-pointer text-[12px] font-medium text-[#7b7b7b] hover:text-[#b91c1c] hover:underline"
          >
            Delete account
          </button>
          <p className="text-center text-[11px] text-[#7b7b7b]">Version 1.0.0</p>
        </div>
      </div>

      {/* Log Out Confirmation Modal (Figma Profile / Log Out) */}
      {logoutModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={() => setLogoutModalOpen(false)}
        >
          <div
            className="w-full max-w-none space-y-4 rounded-t-[24px] rounded-b-none bg-white px-5 pt-3 pb-7 text-center shadow-xl sm:max-w-[380px] sm:rounded-[20px] sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div aria-hidden="true" className="mx-auto mb-1 h-1 w-10 rounded-full bg-[#d6d3cb] sm:hidden" />
            <div className="mx-auto flex h-[56px] w-[56px] items-center justify-center rounded-full bg-[#e2e573] text-[#414c3c]">
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </div>
            <div className="space-y-1.5">
              <h2 className="text-[22px] leading-[28px] font-medium text-[#1a1818]">
                Log out of Dr Diet?
              </h2>
              <p className="text-[13px] leading-[18px] text-[#7b7b7b]">
                Your plan and meal schedule will keep running. You can log back in anytime with your
                mobile number and OTP.
              </p>
            </div>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#414c3c] py-2.5 text-[14px] font-medium text-white hover:bg-[#323b2e]"
              >
                <span>Log Out</span>
                <span aria-hidden="true">↪</span>
              </button>
              <button
                type="button"
                onClick={() => setLogoutModalOpen(false)}
                className="w-full cursor-pointer rounded-full border border-[#414c3c]/70 bg-white py-2.5 text-[14px] font-medium text-[#1a1818] hover:bg-[#f8f4ec] sm:border-[#ebe0c9] sm:text-[#414c3c]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {/* Notification choices bottom sheet */}
      <StateBottomSheet
        open={notifSheetOpen}
        onClose={() => setNotifSheetOpen(false)}
        title="Notification choices"
        primaryAction={{
          label: "Save choices",
          onClick: () => {
            setNotificationsOn(
              notifUpdates.sms ||
                notifUpdates.whatsapp ||
                notifUpdates.email ||
                notifOffers.sms ||
                notifOffers.whatsapp ||
                notifOffers.email
            );
            setNotifSheetOpen(false);
          },
        }}
        secondaryAction={{
          label: "Close",
          onClick: () => setNotifSheetOpen(false),
        }}
      >
        <div className="space-y-2.5 pt-1 text-[12px] text-[#5a6554]">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="font-medium text-[#1a1818]">Order updates:</span>
            {(["sms", "whatsapp", "email"] as const).map((ch) => (
              <label key={ch} className="inline-flex cursor-pointer items-center gap-1 capitalize">
                <input
                  type="checkbox"
                  checked={notifUpdates[ch]}
                  onChange={(e) =>
                    setNotifUpdates((prev) => ({ ...prev, [ch]: e.target.checked }))
                  }
                  className="accent-[#414c3c]"
                />
                <span>{ch === "sms" ? "SMS" : ch === "whatsapp" ? "WhatsApp" : "Email"}</span>
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="font-medium text-[#1a1818]">Offers:</span>
            {(["sms", "whatsapp", "email"] as const).map((ch) => (
              <label key={ch} className="inline-flex cursor-pointer items-center gap-1 capitalize">
                <input
                  type="checkbox"
                  checked={notifOffers[ch]}
                  onChange={(e) =>
                    setNotifOffers((prev) => ({ ...prev, [ch]: e.target.checked }))
                  }
                  className="accent-[#414c3c]"
                />
                <span>{ch === "sms" ? "SMS" : ch === "whatsapp" ? "WhatsApp" : "Email"}</span>
              </label>
            ))}
          </div>
          <p className="text-[11px] text-[#7b7b7b]">You can change this at any time.</p>
        </div>
      </StateBottomSheet>
      {/* Delete your account? bottom sheet */}
      <StateBottomSheet
        open={deleteAccountOpen}
        onClose={() => setDeleteAccountOpen(false)}
        title="Delete your account?"
        descriptionLines={[
          "We'll review your request first.",
          "Some order and payment records may be kept where the law requires it.",
        ]}
        primaryAction={{
          label: "Send request",
          onClick: () => {
            setDeleteAccountOpen(false);
            setSavedMsg("Account deletion request submitted. Our team will review it shortly.");
          },
        }}
        secondaryAction={{
          label: "Keep account",
          onClick: () => setDeleteAccountOpen(false),
        }}
      />
    </main>
  );
}
