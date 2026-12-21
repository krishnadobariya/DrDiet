import React from "react";
import { handleGetDashboard } from "@/controllers/dashboard.controller";
import { DashboardView } from "@/views/DashboardView";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const initialData = await handleGetDashboard(null);
  return <DashboardView initialData={initialData} />;
}
