import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { NUTRITION_DISCLAIMER_TEXT, ProfileService } from "@/services/profile.service";
import { SubscriptionService } from "@/services/subscription.service";
import { ProfileView } from "@/views/ProfileView";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile");
  }

  const [bundle, dashboard] = await Promise.all([
    ProfileService.getProfile(user.id, user.email, user.phone),
    SubscriptionService.getDashboard(user.id),
  ]);

  return (
    <ProfileView
      initialData={bundle}
      subscription={dashboard.subscription}
      disclaimerText={NUTRITION_DISCLAIMER_TEXT}
    />
  );
}
