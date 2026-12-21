import React from "react";
import { handleGetPayments } from "@/controllers/payments.controller";
import { PaymentsView } from "@/views/PaymentsView";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  const initialData = await handleGetPayments();
  return <PaymentsView initialData={initialData} />;
}
