import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ProfileService } from "@/services/profile.service";
import { EngagementService } from "@/services/engagement.service";
import { ReferView } from "@/views/ReferView";

export const dynamic = "force-dynamic";

export default async function ReferPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile/refer");
  }

  const bundle = await ProfileService.getProfile(user.id, user.email, user.phone);
  const summary = await EngagementService.getReferralSummary(user.id, bundle.customer.fullName);
  return <ReferView summary={summary} />;
}
