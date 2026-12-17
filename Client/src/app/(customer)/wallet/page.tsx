import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { WalletService } from "@/services/wallet.service";
import { SubscriptionService } from "@/services/subscription.service";
import { WalletView } from "@/views/WalletView";

export const dynamic = "force-dynamic";

export default async function WalletPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/wallet");
  }

  const [{ wallet, cancellations }, dashboard] = await Promise.all([
    WalletService.getCustomerWalletAndCancellations(user.id),
    SubscriptionService.getDashboard(user.id),
  ]);

  const activeSubId =
    dashboard.subscription && ["active", "paused"].includes(dashboard.subscription.status)
      ? dashboard.subscription.id
      : null;

  return (
    <WalletView
      initialWallet={wallet}
      initialCancellations={cancellations}
      activeSubscriptionId={activeSubId}
    />
  );
}
