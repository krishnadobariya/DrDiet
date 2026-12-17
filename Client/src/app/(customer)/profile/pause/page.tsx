import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { SubscriptionService } from "@/services/subscription.service";
import { PauseMealsView } from "@/views/PauseMealsView";

export const dynamic = "force-dynamic";

export default async function PauseMealsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile/pause");
  }

  const dashboard = await SubscriptionService.getDashboard(user.id);
  return <PauseMealsView dashboard={dashboard} />;
}
