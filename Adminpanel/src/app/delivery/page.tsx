import React from "react";
import { handleGetDelivery } from "@/controllers/delivery.controller";
import { DeliveryView } from "@/views/DeliveryView";

export const dynamic = "force-dynamic";

export default async function DeliveryPage() {
  const initialData = await handleGetDelivery(null, null);
  return <DeliveryView initialData={initialData} />;
}
