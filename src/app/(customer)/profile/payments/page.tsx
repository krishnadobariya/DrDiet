import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { SubscriptionService } from "@/services/subscription.service";
import { PaymentsView } from "@/views/PaymentsView";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile/payments");
  }

  const dashboard = await SubscriptionService.getDashboard(user.id);
  return <PaymentsView dashboard={dashboard} />;
}
