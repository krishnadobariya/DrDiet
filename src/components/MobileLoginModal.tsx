"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

interface MobileLoginModalProps {
  open: boolean;
  onClose?: () => void;
  nextPath?: string;
}

export function MobileLoginModal({
  open,
  onClose,
  nextPath = "/dashboard",
}: MobileLoginModalProps) {
  const router = useRouter();
  const [step, setStep] = useState<"mobile" | "otp" | "city">("mobile");
  const [phone, setPhone] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [otpHasError, setOtpHasError] = useState(false);
  const [countdown, setCountdown] = useState(30);
  const [cityOpen, setCityOpen] = useState(false);
  const [cities, setCities] = useState<string[]>([]);
  const [citySearch, setCitySearch] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (step !== "city") return;
    let active = true;
    fetch("/api/cities")
      .then((r) => r.json())
      .then((json) => {
        if (active && json.ok && Array.isArray(json.data?.cities)) {
          setCities(json.data.cities);
        }
      })
      .catch(() => {
        // Ignore network error; fallback handled cleanly
      });
    return () => {
      active = false;
    };
  }, [step]);

  useEffect(() => {
    if (step !== "otp" || countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [step, countdown]);

  if (!open) return null;

  async function handleSendOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setLoading(true);
    setError(null);
    setOtpHasError(false);
    try {
      const res = await fetch("/api/auth/mobile/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Could not send OTP.");
        return;
      }
      setStep("otp");
      setCountdown(30);
      setOtpDigits(["", "", "", "", "", ""]);
      setTimeout(() => inputRefs.current[0]?.focus(), 50);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    const token = otpDigits.join("");
    if (token.length !== 6) {
      setOtpHasError(true);
      setError("Please enter all 6 digits.");
      return;
    }

    setLoading(true);
    setError(null);
    setOtpHasError(false);
    try {
      const res = await fetch("/api/auth/mobile/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.replace(/\D/g, ""), token }),
      });
      const json = await res.json();
      if (!res.ok) {
        setOtpHasError(true);
        setError(json.error?.message ?? "Incorrect OTP. Please try 111111.");
        return;
      }

      // If new signup (or no city saved in DB yet), show Figma City Selection modal
      if (json.user?.needsCity) {
        setStep("city");
        return;
      }

      if (onClose) onClose();
      router.push(nextPath);
      router.refresh();
    } catch {
      setOtpHasError(true);
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectCity(city: string) {
    setSelectedCity(city);
    setCityOpen(false);
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/mobile/city", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Could not save city.");
        return;
      }
      if (onClose) onClose();
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleDigitChange(index: number, value: string) {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);
    setError(null);
    setOtpHasError(false);

    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length === 6) {
      e.preventDefault();
      setOtpDigits(pasted.split(""));
      setOtpHasError(false);
      setError(null);
      inputRefs.current[5]?.focus();
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Login or Sign Up"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a1818]/30 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div className="relative w-full max-w-[560px] overflow-visible rounded-[24px] bg-white p-[24px] shadow-[0px_12px_32px_0px_rgba(0,0,0,0.2)]">
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close login modal"
            className="absolute top-6 right-6 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-sm font-bold text-[#414c3c] shadow-xs hover:bg-white"
          >
            ✕
          </button>
        ) : null}

        {/* Top Banner Image: Meals on Login/OTP, India Gate on City Selection */}
        <div className="relative h-[220px] w-full overflow-hidden rounded-[12px] bg-[#f8f4ec] sm:h-[240px]">
          <Image
            src={step === "city" ? "/images/city-banner.png" : "/images/login-banner.png"}
            alt={step === "city" ? "Select your city" : "Dr Diet fresh bowls"}
            fill
            unoptimized
            className={step === "city" ? "object-contain" : "object-cover object-center"}
          />
          {step !== "city" ? (
            <span className="absolute bottom-3 left-3 rounded-full bg-[#414c3c]/90 px-3 py-1 text-[10px] font-semibold tracking-wide text-[#f8f4ec] uppercase">
              DEMO · OTP 111111
            </span>
          ) : null}
        </div>

        {step === "mobile" ? (
          <form onSubmit={handleSendOtp} className="mt-[24px] space-y-[16px]">
            <h2 className="text-[28px] leading-[36px] font-medium text-[#414c3c]">
              Login or Sign Up
            </h2>

            <div className="flex min-h-[54px] items-center gap-2 rounded-[12px] border border-[#ebe0c9] bg-white px-[20px] focus-within:border-[#414c3c]">
              <span className="text-[18px] text-[#7b7b7b]">+91</span>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                required
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                  setError(null);
                }}
                placeholder="Enter Mobile Number"
                aria-label="Mobile number"
                className="w-full bg-transparent py-2 text-[18px] text-[#1a1818] placeholder:text-[#7b7b7b] focus:outline-none"
              />
            </div>

            {error ? <p className="text-xs font-medium text-red-600">{error}</p> : null}

            <button
              type="submit"
              disabled={loading}
              className="flex h-[48px] w-full items-center justify-center rounded-[99px] bg-[#414c3c] px-[24px] text-[16px] font-medium text-white transition hover:bg-[#323b2e] disabled:opacity-60"
            >
              {loading ? "Sending OTP..." : "Continue"}
            </button>
          </form>
        ) : null}

        {step === "otp" ? (
          <form onSubmit={handleVerifyOtp} className="mt-[24px] space-y-[16px]">
            <div>
              <div className="flex items-center gap-[12px]">
                <button
                  type="button"
                  onClick={() => {
                    setStep("mobile");
                    setError(null);
                    setOtpHasError(false);
                  }}
                  aria-label="Back to mobile number"
                  className="text-[24px] leading-none text-[#414c3c] hover:opacity-70"
                >
                  ←
                </button>
                <h2 className="text-[28px] leading-[36px] font-medium text-[#414c3c]">
                  Verify OTP
                </h2>
              </div>
              <p className="mt-2 text-[16px] leading-[24px] text-[#7b7b7b]">
                OTP sent to +91 {phone}
              </p>
            </div>

            {/* 6 Separate OTP Boxes matching Figma (red border/text on error) */}
            <div className="grid grid-cols-6 gap-[8px] sm:gap-[12px]">
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  onPaste={idx === 0 ? handlePaste : undefined}
                  aria-label={`OTP digit ${idx + 1}`}
                  className={`h-[54px] w-full rounded-[12px] border bg-white text-center text-[18px] font-medium focus:outline-none ${
                    otpHasError
                      ? "border-red-500 text-red-600 focus:border-red-600"
                      : "border-[#ebe0c9] text-[#1a1818] focus:border-[#414c3c]"
                  }`}
                />
              ))}
            </div>

            {error ? (
              <p role="alert" className="flex items-center gap-1.5 text-sm font-medium text-red-600">
                <span aria-hidden="true" className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-red-600 text-[10px] font-bold">
                  !
                </span>
                {error}
              </p>
            ) : null}

            <div className="flex items-center justify-between text-xs text-[#7b7b7b]">
              <span>Use DEMO OTP: 111111</span>
              {countdown > 0 ? (
                <span>Resend OTP in 00:{countdown.toString().padStart(2, "0")}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSendOtp()}
                  className="font-semibold text-[#414c3c] underline"
                >
                  Resend OTP
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-[48px] w-full items-center justify-center rounded-[99px] bg-[#414c3c] px-[24px] text-[16px] font-medium text-white transition hover:bg-[#323b2e] disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify & Continue"}
            </button>
          </form>
        ) : null}

        {step === "city" ? (
          <div className="mt-[24px] space-y-[16px]">
            <h2 className="text-[28px] leading-[36px] font-medium text-[#414c3c]">
              What city are you in?
            </h2>

            <div className="relative">
              <button
                type="button"
                disabled={loading}
                onClick={() => setCityOpen((prev) => !prev)}
                className="flex min-h-[48px] w-full items-center justify-between rounded-[99px] border border-[#414c3c] bg-white px-[20px] py-[10px] text-left text-[16px] font-medium text-[#7b7b7b]"
              >
                <span className={selectedCity ? "text-[#1a1818]" : "text-[#7b7b7b]"}>
                  {selectedCity || "Select City"}
                </span>
                <span className="text-xs text-[#414c3c]">{cityOpen ? "⌃" : "⌄"}</span>
              </button>

              {cityOpen ? (
                <div className="mt-2 max-h-[260px] overflow-y-auto rounded-[16px] border border-[#ebe0c9] bg-white py-2 shadow-lg">
                  <div className="px-3 pb-2">
                    <input
                      type="text"
                      value={citySearch}
                      onChange={(e) => setCitySearch(e.target.value)}
                      placeholder="Search city..."
                      className="w-full rounded-lg border border-[#ebe0c9] px-3 py-1.5 text-sm text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                    />
                  </div>
                  {cities
                    .filter((c) => !citySearch || c.toLowerCase().includes(citySearch.toLowerCase()))
                    .map((city) => (
                      <button
                        key={city}
                        type="button"
                        onClick={() => void handleSelectCity(city)}
                        className="block w-full px-[20px] py-2.5 text-left text-[15px] text-[#414c3c] transition hover:bg-[#f8f4ec]"
                      >
                        {city}
                      </button>
                    ))}
                </div>
              ) : null}
            </div>

            {error ? <p className="text-xs font-medium text-red-600">{error}</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
