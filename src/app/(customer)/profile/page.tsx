import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { NUTRITION_DISCLAIMER_TEXT, ProfileService } from "@/services/profile.service";
import { ProfileView } from "@/views/ProfileView";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile");
  }

  const bundle = await ProfileService.getProfile(user.id, user.email, user.phone);
  return <ProfileView initialData={bundle} disclaimerText={NUTRITION_DISCLAIMER_TEXT} />;
}
