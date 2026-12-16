import React from "react";
import { AppNav } from "@/components/AppNav";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f8f4ec]">
      <AppNav mode="customer" isLoggedIn={false} />
      <div className="flex-1">{children}</div>
    </div>
  );
}
