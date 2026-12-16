import React from "react";
import { PlanBuilderView } from "@/views/PlanBuilderView";
import { getPlanBuilderPageData } from "@/controllers/planBuilder.controller";

export const dynamic = "force-dynamic";

export default async function PlansPage() {
  const data = await getPlanBuilderPageData();
  return <PlanBuilderView {...data} />;
}
