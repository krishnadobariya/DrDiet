import React from "react";
import { handleGetCatalogue } from "@/controllers/meals.controller";
import { MealsView } from "@/views/MealsView";

export const dynamic = "force-dynamic";

export default async function AdminMealsPage() {
  const initialData = await handleGetCatalogue(null);
  return <MealsView initialData={initialData} />;
}
