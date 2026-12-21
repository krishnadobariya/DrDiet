import React from "react";
import { handleGetCategories } from "@/controllers/categories.controller";
import { CategoriesView } from "@/views/CategoriesView";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const initialData = await handleGetCategories();
  return <CategoriesView initialData={initialData} />;
}
