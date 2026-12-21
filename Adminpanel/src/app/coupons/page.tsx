import React from "react";
import { handleListCoupons } from "@/controllers/coupons.controller";
import { CouponsView } from "@/views/CouponsView";

export const dynamic = "force-dynamic";

export default async function CouponsPage() {
  const initialCoupons = await handleListCoupons();
  return <CouponsView initialCoupons={initialCoupons} />;
}
