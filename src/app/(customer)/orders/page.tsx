import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { SubscriptionService } from "@/services/subscription.service";
import { EngagementService } from "@/services/engagement.service";
import { OrdersView } from "@/views/OrdersView";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/orders");
  }

  const [dashboard, ratings] = await Promise.all([
    SubscriptionService.getDashboard(user.id),
    EngagementService.getCustomerRatings(user.id),
  ]);

  const initialRatings: Record<string, number> = {};
  for (const r of ratings) {
    if (r.mealOrderId) initialRatings[r.mealOrderId] = r.stars;
  }

  return <OrdersView initialData={dashboard} initialRatings={initialRatings} />;
}
