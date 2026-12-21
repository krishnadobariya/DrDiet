import React from "react";
import { handleGetPricing } from "@/controllers/pricing.controller";
import { PricingView } from "@/views/PricingView";

export const dynamic = "force-dynamic";

export default async function AdminPricingPage() {
  const initialData = await handleGetPricing();
  return <PricingView initialData={initialData} />;
}
