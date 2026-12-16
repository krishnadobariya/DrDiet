import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { SubscriptionService } from "@/services/subscription.service";
import { OrdersView } from "@/views/OrdersView";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/orders");
  }

  const dashboard = await SubscriptionService.getDashboard(user.id);
  return <OrdersView initialData={dashboard} />;
}
