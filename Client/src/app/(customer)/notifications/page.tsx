import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { EngagementService } from "@/services/engagement.service";
import { NotificationsView } from "@/views/NotificationsView";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/notifications");
  }

  const notifications = await EngagementService.listNotifications(user.id);
  return <NotificationsView initialNotifications={notifications} />;
}
