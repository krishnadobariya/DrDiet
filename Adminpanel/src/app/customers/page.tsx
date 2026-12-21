import React from "react";
import { handleListCustomers } from "@/controllers/customers.controller";
import { CustomersView } from "@/views/CustomersView";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const initialCustomers = await handleListCustomers(null);
  return <CustomersView initialCustomers={initialCustomers} />;
}
