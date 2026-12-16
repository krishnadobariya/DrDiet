import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getStaffContext } from "@/services/authorization.service";
import { BlockedState } from "@/components/StateBlocks";
import { AdminHomeView } from "@/views/AdminHomeView";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin");
  }

  const staff = await getStaffContext(user.id);
  if (!staff) {
    return (
      <BlockedState
        reason="Your account does not have staff access."
        nextStep="Return to your customer profile, or ask a Super Admin to assign your staff role."
      />
    );
  }

  return <AdminHomeView staff={staff} />;
}
