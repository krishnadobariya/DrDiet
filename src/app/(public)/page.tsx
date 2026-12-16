import React from "react";
import { redirect } from "next/navigation";
import { HomeView } from "@/views/HomeView";
import { PlanBuilderView } from "@/views/PlanBuilderView";
import { getCurrentUser } from "@/lib/auth/session";
import { getPlanBuilderPageData } from "@/controllers/planBuilder.controller";
import { SubscriptionService } from "@/services/subscription.service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) {
    return <HomeView isLoggedIn={false} />;
  }

  const dashboard = await SubscriptionService.getDashboard(user.id);
  if (dashboard.subscription) {
    redirect("/dashboard");
  }

  const data = await getPlanBuilderPageData();
  return <PlanBuilderView {...data} />;
}
