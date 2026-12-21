import React from "react";
import { handleGetSettings } from "@/controllers/settings.controller";
import { SettingsView } from "@/views/SettingsView";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const initialData = await handleGetSettings();
  return <SettingsView initialData={initialData} />;
}
