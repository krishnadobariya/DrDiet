"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { AdminErrorState } from "@/components/AdminErrorState";

const RESOURCE_BY_PATH: Record<string, string> = {
  "/": "today's numbers",
  "/payments": "payments",
  "/orders": "daily orders",
  "/subscriptions": "subscriptions",
  "/support": "support tickets",
  "/delivery": "deliveries",
  "/customers": "customers",
  "/kitchen": "production totals",
  "/cancellations": "cancellation requests",
  "/meals": "the catalogue",
  "/menus": "menus",
  "/pricing": "pricing",
  "/coupons": "coupons",
  "/reports": "reports",
  "/settings": "settings",
};

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const resource = RESOURCE_BY_PATH[pathname] ?? "this page";

  return (
    <AdminErrorState
      title={`We couldn't load ${resource}`}
      onRetry={reset}
    />
  );
}
