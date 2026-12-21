import React from "react";
import { AppNav } from "@/components/AppNav";
import { AppFooter } from "@/components/AppFooter";
import { getCurrentUser } from "@/lib/auth/session";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  return (
    <div className="flex min-h-screen flex-col">
      <AppNav mode="customer" isLoggedIn={Boolean(user)} />
      <div className="flex-1">{children}</div>
      <AppFooter />
    </div>
  );
}
