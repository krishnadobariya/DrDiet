import React from "react";
import Link from "next/link";

export default function AdminLoginPage() {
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

        <form className="space-y-3">
          <div>
            <label className="block text-[12px] font-medium text-[#414c3c]">Staff Email</label>
            <input
              type="email"
              placeholder="ops@drdiet.fit"
              className="mt-1 w-full rounded-[12px] border border-[#e2ddd0] px-3.5 py-2.5 text-[14px] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#414c3c]">Password</label>
            <input
              type="password"
              placeholder="••••••••"
              className="mt-1 w-full rounded-[12px] border border-[#e2ddd0] px-3.5 py-2.5 text-[14px] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
          <Link
            href="/"
            className="block w-full rounded-full bg-[#414c3c] py-2.5 text-center text-[14px] font-medium text-white transition hover:bg-[#323b2e]"
          >
            Continue to Dashboard
          </Link>
        </form>
      </div>
    </main>
  );
}
