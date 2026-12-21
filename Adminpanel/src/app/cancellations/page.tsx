import React from "react";
import { handleListCancellations } from "@/controllers/cancellations.controller";
import { CancellationsView } from "@/views/CancellationsView";

export const dynamic = "force-dynamic";

export default async function AdminCancellationsPage() {
  const initialRequests = await handleListCancellations(null);
  return <CancellationsView initialRequests={initialRequests} />;
}
