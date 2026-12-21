import React from "react";
import { handleGetRecommendationRules } from "@/controllers/rules.controller";
import { RecommendationRulesView } from "@/views/RecommendationRulesView";

export const dynamic = "force-dynamic";

export default async function RecommendationRulesPage() {
  const initialData = await handleGetRecommendationRules();
  return <RecommendationRulesView initialData={initialData} />;
}
