import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { SubscriptionService } from "@/services/subscription.service";
import { ContentService } from "@/services/content.service";
import { PaymentsView } from "@/views/PaymentsView";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile/payments");
  }

  const [dashboard, paymentHistory, paymentMethods] = await Promise.all([
    SubscriptionService.getDashboard(user.id),
    ContentService.listCustomerPaymentHistory(user.id),
    ContentService.listCustomerPaymentMethods(user.id),
  ]);

  return (
    <PaymentsView
      dashboard={dashboard}
      paymentHistory={paymentHistory}
      initialMethods={paymentMethods}
    />
  );
}
