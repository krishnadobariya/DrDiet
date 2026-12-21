import React from "react";
import { handleGetSupport } from "@/controllers/support.controller";
import { SupportView } from "@/views/SupportView";

export const dynamic = "force-dynamic";

export default async function SupportPage() {
  const initialData = await handleGetSupport();
  return <SupportView initialData={initialData} />;
}
