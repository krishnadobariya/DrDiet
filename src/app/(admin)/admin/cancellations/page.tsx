import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { WalletService } from "@/services/wallet.service";
import { AdminCancellationsView } from "@/views/AdminCancellationsView";
import { BlockedState } from "@/components/StateBlocks";

export const dynamic = "force-dynamic";

export default async function AdminCancellationsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin/cancellations");
  }

  let requests: Awaited<ReturnType<typeof WalletService.listAdminCancellations>> | null = null;
  try {
    requests = await WalletService.listAdminCancellations(user.id);
  } catch {
    requests = null;
  }

  if (!requests) {
    return (
      <BlockedState
        reason="You do not have permission to review cancellations."
        nextStep="Sign in with a Finance Admin, Business Admin, or Super Admin account."
      />
    );
  }

  return <AdminCancellationsView initialRequests={requests} />;
}
