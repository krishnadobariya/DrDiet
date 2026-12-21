import React from "react";
import { handleGetMenus } from "@/controllers/menus.controller";
import { MenusView } from "@/views/MenusView";

export const dynamic = "force-dynamic";

export default async function MenusPage() {
  const initialData = await handleGetMenus(null, null);
  return <MenusView initialData={initialData} />;
}
