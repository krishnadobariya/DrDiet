import React from "react";
import { handleGetReviews } from "@/controllers/support.controller";
import { ReviewsView } from "@/views/ReviewsView";

export const dynamic = "force-dynamic";

export default async function ReviewsPage() {
  const initialReviews = await handleGetReviews();
  return <ReviewsView initialReviews={initialReviews} />;
}
