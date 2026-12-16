import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ProfileService } from "@/services/profile.service";
import { GoalsView } from "@/views/GoalsView";

export const dynamic = "force-dynamic";

export default async function MyGoalsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile/goals");
  }

  const bundle = await ProfileService.getProfile(user.id, user.email, user.phone);
  return <GoalsView initialData={bundle} />;
}
