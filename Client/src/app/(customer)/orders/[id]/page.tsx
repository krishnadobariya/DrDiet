import React from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { SubscriptionService } from "@/services/subscription.service";
import { ProfileService } from "@/services/profile.service";
import { FulfilmentService } from "@/services/fulfilment.service";
import { OrderDetailView } from "@/views/OrderDetailView";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=/orders/${id}`);
  }

  const [dashboard, profile, partner] = await Promise.all([
    SubscriptionService.getDashboard(user.id),
    ProfileService.getProfile(user.id, user.email),
    FulfilmentService.getOrderPartnerDetails(id),
  ]);

  const order = dashboard.orders.find((o) => o.id === id);
  if (!order) {
    notFound();
  }

  const defaultAddr = profile.addresses.find((a) => a.isDefault) ?? profile.addresses[0];
  const addressText = defaultAddr
    ? `${defaultAddr.label} · ${defaultAddr.line1}, ${defaultAddr.locality}, ${defaultAddr.city} ${defaultAddr.pinCode}`
    : "Your saved delivery address";

  return (
    <OrderDetailView
      order={order}
      bandName={dashboard.subscription?.bandName ?? null}
      addressText={addressText}
      partnerName={partner.partnerName}
      partnerPhone={partner.partnerPhone}
      deliveryInstructions={partner.deliveryInstructions ?? defaultAddr?.instructions ?? null}
    />
  );
}
