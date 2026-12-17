import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ContentService } from "@/services/content.service";
import { TermsView } from "@/views/TermsView";

export const dynamic = "force-dynamic";

export default async function TermsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile/terms");
  }

  const { terms, privacy } = await ContentService.getLegalDocuments();
  return <TermsView terms={terms} privacy={privacy} />;
}
