import React from "react";
import { handleGetAddMealLookups } from "@/controllers/meals.controller";
import { AddMealView } from "@/views/AddMealView";

export const dynamic = "force-dynamic";

export default async function AddMealPage() {
  const lookups = await handleGetAddMealLookups();
  return <AddMealView lookups={lookups} />;
}
