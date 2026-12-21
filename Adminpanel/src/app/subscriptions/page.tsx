import React from "react";
import { handleListSubscriptions } from "@/controllers/subscriptions.controller";
import { SubscriptionsView } from "@/views/SubscriptionsView";

export const dynamic = "force-dynamic";

export default async function SubscriptionsPage() {
  const initialSubscriptions = await handleListSubscriptions(null);
  return <SubscriptionsView initialSubscriptions={initialSubscriptions} />;
}
