import React from "react";
import { handleGetDailyOrders } from "@/controllers/orders.controller";
import { OrdersView } from "@/views/OrdersView";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const initialData = await handleGetDailyOrders(null, null);
  return <OrdersView initialData={initialData} />;
}
