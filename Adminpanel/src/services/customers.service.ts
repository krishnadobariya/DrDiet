import "server-only";
import { formatInrFromPaise } from "@/lib/money";
import { formatShortIstDate } from "@/lib/time";
import { listCustomersRaw } from "@/models/customers.model";

export type CustomerUiStatus =
  | "Active"
  | "Inactive"
  | "Paused"
  | "Expired"
  | "Payment failed"
  | "Suspended";

export interface CustomerRecordDto {
  id: string;
  name: string;
  email: string;
  phone: string;
  plan: string;
  goal: string;
  outletName: string;
  area: string;
  status: CustomerUiStatus;
  diet: string;
  spicePreference: string;
  allergy: string;
  hardRestrictions: string;
  dislikes: string;
  addressLine1: string;
  addressLine2: string;
  subscriptionSummary: string;
  subscriptionRequest: string;
  nextDelivery: string;
  lastPayment: string;
  walletBalancePaise: number;
  supportTicket: string;
  supportStatus: string;
}

function capitalize(str: string): string {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : "";
}

export async function getCustomersList(outletId: string | null): Promise<CustomerRecordDto[]> {
  const raw = await listCustomersRaw(outletId);

  // Compute wallet balances from append-only ledger
  const walletBalanceByWalletId = new Map<string, number>();
  for (const tx of raw.walletTransactions) {
    const prev = walletBalanceByWalletId.get(tx.wallet_id) ?? 0;
    walletBalanceByWalletId.set(
      tx.wallet_id,
      tx.direction === "credit" ? prev + tx.amount_paise : prev - tx.amount_paise,
    );
  }
  const walletByCustomerId = new Map(
    raw.wallets.map((w) => [w.customer_id, Math.max(0, walletBalanceByWalletId.get(w.id) ?? 0)]),
  );

  return raw.customers.map((c) => {
    const profile = raw.profiles.find((p) => p.customer_id === c.id);
    const custAllergens = raw.allergens
      .filter((a) => a.customer_id === c.id)
      .map((a) => a.allergens?.name)
      .filter((n): n is string => Boolean(n));
    const custHardRestrictions = raw.restrictions
      .filter((r) => r.customer_id === c.id && r.restriction_type === "hard_restriction")
      .map((r) => r.ingredients?.name)
      .filter((n): n is string => Boolean(n));
    const custDislikes = raw.restrictions
      .filter((r) => r.customer_id === c.id && r.restriction_type === "dislike")
      .map((r) => r.ingredients?.name)
      .filter((n): n is string => Boolean(n));

    const custAddresses = raw.addresses.filter((a) => a.customer_id === c.id);
    const primaryAddr = custAddresses.find((a) => a.is_default) ?? custAddresses[0];

    const custSubs = raw.subscriptions.filter((s) => s.customer_id === c.id);
    const latestSub = custSubs.find((s) => s.status === "active") ?? custSubs[0];

    const pendingCancel = raw.cancellations.find(
      (cr) => cr.customer_id === c.id && cr.status === "pending_admin_approval",
    );

    const nextOrder = raw.upcomingOrders.find((o) => o.customer_id === c.id);
    const lastPayment = raw.payments.find((p) => p.customer_id === c.id);
    const latestTicket = raw.tickets.find((t) => t.customer_id === c.id);

    let uiStatus: CustomerUiStatus = "Active";
    if (c.status === "suspended") {
      uiStatus = "Suspended";
    } else if (c.status === "inactive") {
      uiStatus = "Inactive";
    } else if (latestSub) {
      if (latestSub.status === "paused") uiStatus = "Paused";
      else if (latestSub.status === "expired" || latestSub.status === "cancelled") {
        uiStatus = "Expired";
      } else if (latestSub.status === "pending_payment") {
        uiStatus = "Payment failed";
      }
    }

    const planName = latestSub?.subscription_plans?.name ?? (latestSub ? "Custom Plan" : "—");
    const goalName =
      latestSub?.nutrition_goals?.name ?? profile?.nutrition_goals?.name ?? "—";

    const usedMeals = latestSub
      ? Math.max(0, latestSub.total_meals_purchased - latestSub.meals_remaining)
      : 0;

    return {
      id: c.id,
      name: c.full_name,
      email: c.email ?? "No email",
      phone: c.phone ?? "No phone",
      plan: planName,
      goal: goalName,
      outletName: c.resolved_outlet_name ?? latestSub?.outlets?.name ?? "—",
      area: primaryAddr?.locality ?? "—",
      status: uiStatus,
      diet: profile?.dietary_preferences?.name ?? "Not recorded",
      spicePreference: profile?.spice_level ? capitalize(profile.spice_level) : "Not recorded",
      allergy:
        custAllergens.length > 0 ? `Allergy: ${custAllergens.join(", ")}` : "Allergy: none",
      hardRestrictions:
        custHardRestrictions.length > 0
          ? `Hard restrictions: ${custHardRestrictions.join(", ")}`
          : "Hard restrictions: none",
      dislikes:
        custDislikes.length > 0
          ? `Dislikes: ${custDislikes.join(", ")}`
          : "Dislikes: none recorded",
      addressLine1: primaryAddr
        ? [primaryAddr.line1, primaryAddr.locality].filter(Boolean).join(", ")
        : "No address on file",
      addressLine2: primaryAddr
        ? `${primaryAddr.city} ${primaryAddr.pin_code}, ${primaryAddr.state}`
        : "—",
      subscriptionSummary: latestSub
        ? `${planName} · ${usedMeals} of ${latestSub.total_meals_purchased} used`
        : "No subscription",
      subscriptionRequest: pendingCancel
        ? `Cancellation CR-${pendingCancel.id.slice(0, 6).toUpperCase()}`
        : "None",
      nextDelivery: nextOrder
        ? `${formatShortIstDate(nextOrder.service_date)} · ${capitalize(nextOrder.meal_slot)}`
        : "None scheduled",
      lastPayment: lastPayment
        ? `${formatInrFromPaise(lastPayment.amount_paise)} · ${formatShortIstDate(
            lastPayment.paid_at.slice(0, 10),
          )}`
        : "No payments yet",
      walletBalancePaise: walletByCustomerId.get(c.id) ?? 0,
      supportTicket: latestTicket
        ? `T-${latestTicket.id.slice(0, 4).toUpperCase()} · ${latestTicket.subject}`
        : "No support tickets",
      supportStatus: latestTicket ? capitalize(latestTicket.status.replace(/_/g, " ")) : "—",
    };
  });
}
