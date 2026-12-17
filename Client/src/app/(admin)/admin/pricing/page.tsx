import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { PricingService } from "@/services/pricing.service";
import { AdminPricingView } from "@/views/AdminPricingView";
import { BlockedState } from "@/components/StateBlocks";

export const dynamic = "force-dynamic";

export default async function AdminPricingPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin/pricing");
  }

  let data: Awaited<ReturnType<typeof PricingService.listAdminPricing>> | null = null;
  try {
    data = await PricingService.listAdminPricing(user.id);
  } catch {
    data = null;
  }

  if (!data) {
    return (
      <BlockedState
        reason="You do not have permission to manage pricing bands or coupons."
        nextStep="Sign in with a Business Admin or Super Admin account."
      />
    );
  }

  return <AdminPricingView initialBands={data.bands} initialCoupons={data.coupons} />;
}
