import React from "react";
import { handleGetFailedDeliveries } from "@/controllers/reports.controller";
import { FailedDeliveriesView } from "@/views/FailedDeliveriesView";

export const dynamic = "force-dynamic";

export default async function FailedDeliveriesPage() {
  const initialRows = await handleGetFailedDeliveries(null);
  return <FailedDeliveriesView initialRows={initialRows} />;
}
