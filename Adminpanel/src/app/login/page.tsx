"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

const ROLE_STORAGE_KEY = "drdiet_admin_role_code";
const ROLE_CHANGE_EVENT = "drdiet-admin-role-change";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        user?: { roleCode?: string };
      } | null;

      if (!res.ok || !json?.ok) {
        setError(json?.error ?? "Invalid email or password.");
        return;
      }

      if (json.user?.roleCode) {
        try {
          window.localStorage.setItem(ROLE_STORAGE_KEY, json.user.roleCode);
          window.dispatchEvent(new Event(ROLE_CHANGE_EVENT));
        } catch {
          // Ignore storage errors
        }
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f4ec] px-4">
      <div className="w-full max-w-[400px] space-y-5 rounded-[20px] border border-[#e2ddd0] bg-white p-6 shadow-sm">
        <div className="space-y-1 text-center">
          <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#414c3c] text-[14px] font-semibold text-[#e2e573]">
            DD
          </span>
          <h1 className="pt-2 text-[22px] font-semibold text-[#414c3c]">Admin Sign In</h1>
          <p className="text-[13px] text-[#5a6554]">
            Sign in with your staff account to access Dr. Diet operations.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-[12.5px] font-medium text-[#b91c1c]"
            >
              {error}
            </div>
          ) : null}

          <div>
            <label htmlFor="staff-email" className="block text-[12px] font-medium text-[#414c3c]">
              Staff Email
            </label>
            <input
              id="staff-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="drdiet@gmail.com"
              className="mt-1 w-full rounded-[12px] border border-[#e2ddd0] px-3.5 py-2.5 text-[14px] focus:border-[#414c3c] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="staff-password"
              className="block text-[12px] font-medium text-[#414c3c]"
            >
              Password
            </label>
            <div className="relative mt-1">
              <input
                id="staff-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-[12px] border border-[#e2ddd0] py-2.5 pr-14 pl-3.5 text-[14px] focus:border-[#414c3c] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[11.5px] font-medium text-[#5a6554] hover:text-[#1a1818]"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="block w-full cursor-pointer rounded-full bg-[#414c3c] py-2.5 text-center text-[14px] font-medium text-white transition hover:bg-[#323b2e] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in to Dashboard"}
          </button>
        </form>
      </div>
    </main>
  );
}
