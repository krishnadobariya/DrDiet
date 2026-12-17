import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ContentService } from "@/services/content.service";
import { HelpView } from "@/views/HelpView";

export const dynamic = "force-dynamic";

export default async function HelpPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile/help");
  }

  const [faqs, tickets] = await Promise.all([
    ContentService.listActiveFaqs(),
    ContentService.listCustomerTickets(user.id),
  ]);

  return <HelpView initialFaqs={faqs} initialTickets={tickets} />;
}
