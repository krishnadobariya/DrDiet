import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ProfileService } from "@/services/profile.service";
import { SubscriptionService } from "@/services/subscription.service";
import { ManagePlanView } from "@/views/ManagePlanView";

export const dynamic = "force-dynamic";

export default async function ManagePlanPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile/plan");
  }

  const [bundle, dashboard] = await Promise.all([
    ProfileService.getProfile(user.id, user.email, user.phone),
    SubscriptionService.getDashboard(user.id),
  ]);

  const primaryAddr = bundle.addresses[0];
  const addressSummary = primaryAddr
    ? `${primaryAddr.label} · ${primaryAddr.city}`
    : "Home · Add delivery address";

  return <ManagePlanView dashboard={dashboard} addressSummary={addressSummary} />;
}
