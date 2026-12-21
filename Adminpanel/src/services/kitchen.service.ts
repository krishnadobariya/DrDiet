import "server-only";
import { addDaysToIstDate, formatShortIstDate, getIstDateString } from "@/lib/time";
import { fetchKitchenDataRaw } from "@/models/kitchen.model";

export type KitchenSlotLabel = "Breakfast" | "Lunch" | "Dinner";

export interface ProductionRowDto {
  meal: string;
  slot: KitchenSlotLabel;
  total: number;
  notStarted: number;
  inPrep: number;
  ready: number;
  sent: number;
  allergen: string;
  readyableOrderIds: string[];
}

export interface AllergyOrderDto {
  id: string;
  displayCode: string;
  customer: string;
  meal: string;
  slot: KitchenSlotLabel;
  instruction: string;
  isAllergy: boolean;
  status: string;
}

export interface KitchenPageDataDto {
  serviceDate: string;
  serviceDateLabel: string;
  production: ProductionRowDto[];
  allergyOrders: AllergyOrderDto[];
  breakfastSummary: {
    total: number;
    delivered: number;
    dispatched: number;
    failed: number;
  };
  exceptions: Array<{ title: string; detail: string; tone: "green" | "red" | "amber" }>;
  upcomingCutoffs: Array<{ label: string; time: string }>;
}

function mapSlot(slot: string): KitchenSlotLabel {
  if (slot === "breakfast") return "Breakfast";
  if (slot === "dinner") return "Dinner";
  return "Lunch";
}

function mapOrderStatusLabel(status: string): string {
  switch (status) {
    case "in_preparation":
      return "In prep";
    case "prepared":
      return "Ready";
    case "dispatched":
      return "Dispatched";
    case "delivered":
      return "Delivered";
    case "failed_delivery":
      return "Failed";
    default:
      return "Not started";
  }
}

function subtract6Hours(timeStr: string): string {
  const [h = 8, m = 0] = timeStr.split(":").map(Number);
  const totalMins = (h * 60 + m - 360 + 1440) % 1440;
  const ch = Math.floor(totalMins / 60);
  const cm = totalMins % 60;
  const ampm = ch >= 12 ? "PM" : "AM";
  const h12 = ch % 12 === 0 ? 12 : ch % 12;
  return `${h12}:${String(cm).padStart(2, "0")} ${ampm}`;
}

export async function getKitchenPageData(params: {
  serviceDate: string | null;
  outletId: string | null;
}): Promise<KitchenPageDataDto> {
  const todayIst = getIstDateString();
  const serviceDate =
    params.serviceDate && /^\d{4}-\d{2}-\d{2}$/.test(params.serviceDate)
      ? params.serviceDate
      : todayIst;

  const raw = await fetchKitchenDataRaw({
    serviceDate,
    outletId: params.outletId,
  });

  const prodMap = new Map<string, ProductionRowDto>();
  const allergyOrders: AllergyOrderDto[] = [];

  const breakfastOrders = raw.orders.filter((o) => o.meal_slot === "breakfast");
  const breakfastSummary = {
    total: breakfastOrders.length,
    delivered: breakfastOrders.filter((o) => o.status === "delivered").length,
    dispatched: breakfastOrders.filter((o) => o.status === "dispatched").length,
    failed: breakfastOrders.filter((o) => o.status === "failed_delivery").length,
  };

  for (const o of raw.orders) {
    const sel = Array.isArray(o.meal_selections) ? o.meal_selections[0] : o.meal_selections;
    const mealName = sel?.meal_snapshot?.name ?? "Scheduled Meal";
    const allergens = sel?.allergen_snapshot ?? [];
    const slot = mapSlot(o.meal_slot);
    const key = `${slot}:${mealName}`;

    const entry = prodMap.get(key) ?? {
      meal: mealName,
      slot,
      total: 0,
      notStarted: 0,
      inPrep: 0,
      ready: 0,
      sent: 0,
      allergen: allergens.join(", ") || "None",
      readyableOrderIds: [],
    };

    entry.total += 1;
    if (["scheduled", "confirmed", "locked"].includes(o.status)) {
      entry.notStarted += 1;
      entry.readyableOrderIds.push(o.id);
    } else if (o.status === "in_preparation") {
      entry.inPrep += 1;
      entry.readyableOrderIds.push(o.id);
    } else if (o.status === "prepared") {
      entry.ready += 1;
    } else if (["dispatched", "delivered", "failed_delivery"].includes(o.status)) {
      entry.sent += 1;
    }

    prodMap.set(key, entry);

    if (allergens.length > 0) {
      allergyOrders.push({
        id: o.id,
        displayCode: `O-${o.id.slice(0, 5).toUpperCase()}`,
        customer: o.customers?.full_name ?? "Customer",
        meal: mealName,
        slot,
        instruction: `${allergens.join(", ")} allergy`,
        isAllergy: true,
        status: mapOrderStatusLabel(o.status),
      });
    }
  }

  const exceptions: KitchenPageDataDto["exceptions"] = [];
  for (const u of raw.unavailableMeals) {
    exceptions.push({
      title: u.meals?.name ?? "Unavailable meal",
      detail: `Marked unavailable on ${formatShortIstDate(serviceDate)}`,
      tone: "red",
    });
  }
  const failedOrders = raw.orders.filter((o) => o.status === "failed_delivery");
  if (failedOrders.length > 0) {
    exceptions.push({
      title: "Failed delivery",
      detail: `${failedOrders.length} order${failedOrders.length === 1 ? "" : "s"} need attention`,
      tone: "amber",
    });
  }

  const tomorrowShort = formatShortIstDate(addDaysToIstDate(todayIst, 1));
  const bfastDisp = raw.dispatches.find((d) => d.meal_slot === "breakfast");
  const lunchDisp = raw.dispatches.find((d) => d.meal_slot === "lunch");

  const upcomingCutoffs = [
    {
      label: `Lunch, ${tomorrowShort}`,
      time: lunchDisp ? `${subtract6Hours(lunchDisp.dispatch_time_local)}, ${tomorrowShort}` : "Time not set",
    },
    {
      label: `Breakfast, ${tomorrowShort}`,
      time: bfastDisp ? `${subtract6Hours(bfastDisp.dispatch_time_local)}, ${tomorrowShort}` : "Time not set",
    },
  ];

  return {
    serviceDate,
    serviceDateLabel: formatShortIstDate(serviceDate),
    production: Array.from(prodMap.values()),
    allergyOrders,
    breakfastSummary,
    exceptions,
    upcomingCutoffs,
  };
}
