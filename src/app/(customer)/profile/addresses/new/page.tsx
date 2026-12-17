import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { ProfileService } from "@/services/profile.service";
import { AddressesView } from "@/views/AddressesView";

export const dynamic = "force-dynamic";

export default async function AddAddressPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/profile/addresses/new");
  }

  const [{ edit }, bundle] = await Promise.all([
    searchParams,
    ProfileService.getProfile(user.id, user.email, user.phone),
  ]);

  return <AddressesView initialData={bundle} mode="add" editAddressId={edit} />;
}
