import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ProfileService } from "@/services/profile.service";
import { CheckoutModel } from "@/models/checkout.model";
import { CheckoutView } from "@/views/CheckoutView";
import { getTomorrowIstDate } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/checkout");
  }

  const [bundle, walletBalancePaise] = await Promise.all([
    ProfileService.getProfile(user.id, user.email),
    CheckoutModel.getWalletBalancePaise(user.id),
  ]);

  return (
    <CheckoutView
      addresses={bundle.addresses}
      walletBalancePaise={walletBalancePaise}
      defaultStartDate={getTomorrowIstDate()}
    />
  );
}
