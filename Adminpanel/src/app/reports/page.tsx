import React from "react";
import { handleGetReports } from "@/controllers/reports.controller";
import { ReportsView } from "@/views/ReportsView";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const initialData = await handleGetReports({
    period: "month",
    fromDate: null,
    toDate: null,
    outletId: null,
  });
  return <ReportsView initialData={initialData} />;
}
