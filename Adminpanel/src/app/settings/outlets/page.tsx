import React from "react";
import { handleGetOutlets } from "@/controllers/settings.controller";
import { OutletsView } from "@/views/OutletsView";

export const dynamic = "force-dynamic";

export default async function OutletsPage() {
  const initialOutlets = await handleGetOutlets();
  return <OutletsView initialOutlets={initialOutlets} />;
}
