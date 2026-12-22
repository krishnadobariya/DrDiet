import React, { Suspense } from "react";
import { AppNav } from "@/components/AppNav";
import { getCurrentUser } from "@/lib/auth/session";

async function CustomerNav() {
  const user = await getCurrentUser();
  return <AppNav mode="customer" isLoggedIn={Boolean(user)} />;
}

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<AppNav mode="customer" isLoggedIn />}>
        <CustomerNav />
      </Suspense>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
