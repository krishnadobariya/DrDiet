import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { SubscriptionService } from "@/services/subscription.service";
import { MealService } from "@/services/meal.service";
import { ProfileService } from "@/services/profile.service";
import { DashboardView } from "@/views/DashboardView";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const [dashboard, profile, cookieStore] = await Promise.all([
    SubscriptionService.getDashboard(user.id),
    ProfileService.getProfile(user.id, user.email),
    cookies(),
  ]);

  if (!dashboard.subscription) {
    redirect("/plans");
  }

  const menu = await MealService.listPublicCatalogue({
    recommendation: {
      goalId: profile.profile.goalId,
      dietaryPreferenceId: profile.profile.dietaryPreferenceId,
      spiceLevel: profile.profile.spiceLevel,
      excludedAllergenIds: profile.selectedAllergenIds,
    },
  });

  return (
    <DashboardView
      initialData={dashboard}
      compatibleMeals={menu.recommended.map((r) => r.meal)}
      initialSetupDismissed={cookieStore.get("drdiet_setup_dismissed")?.value === "1"}
      customerName={profile.customer.fullName}
    />
  );
}
