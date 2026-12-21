import "server-only";
import { addDaysToIstDate, getIstDateString } from "@/lib/time";
import {
  listMealOrdersRaw,
  transitionOrderStatusInDb,
  type DbOrderStatus,
} from "@/models/orders.model";

export type OrderUiStatus =
  | "Locked"
  | "In preparation"
  | "Prepared"
  | "Dispatched"
  | "Delivered"
  | "Failed delivery";

export type SlotLabel = "Breakfast" | "Lunch" | "Dinner" | "Snack";

export interface DailyOrderDto {
  id: string;
  displayCode: string;
  customerName: string;
  customerPhone: string;
  outlet: string;
  mealName: string;
  slot: SlotLabel;
  notes: string | null;
  isAllergyNote: boolean;
  status: OrderUiStatus;
  dbStatus: DbOrderStatus;
  addressText: string;
}

export interface ProductionTotalDto {
  meal: string;
  bfast: number | null;
  lunch: number | null;
  other: number | null;
  total: number;
}

export interface DateTabOption {
  date: string;
  label: string;
  isToday: boolean;
}

export interface OrdersPageDataDto {
  selectedDate: string;
  dateTabs: DateTabOption[];
  orders: DailyOrderDto[];
  productionTotals: ProductionTotalDto[];
  totalsSummary: { bfast: number; lunch: number; other: number; total: number };
}

function formatTabDate(istDate: string, isToday: boolean): string {
  const dt = new Date(`${istDate}T12:00:00+05:30`);
  if (isToday) {
    const dayMonth = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
    }).format(dt);
    return `Today, ${dayMonth}`;
  }
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(dt);
}

function mapSlot(slot: string): SlotLabel {
  switch (slot) {
    case "breakfast":
      return "Breakfast";
    case "lunch":
      return "Lunch";
    case "dinner":
      return "Dinner";
    case "snack":
      return "Snack";
    default:
      return "Lunch";
  }
}

function mapStatus(dbStatus: DbOrderStatus): OrderUiStatus {
  switch (dbStatus) {
    case "in_preparation":
      return "In preparation";
    case "prepared":
      return "Prepared";
    case "dispatched":
      return "Dispatched";
    case "delivered":
      return "Delivered";
    case "failed_delivery":
      return "Failed delivery";
    default:
      return "Locked";
  }
}

export async function getDailyOrdersData(params: {
  serviceDate: string | null;
  outletId: string | null;
}): Promise<OrdersPageDataDto> {
  const todayIst = getIstDateString();
  const yesterdayIst = addDaysToIstDate(todayIst, -1);
  const tomorrowIst = addDaysToIstDate(todayIst, 1);

  const dateTabs: DateTabOption[] = [
    { date: yesterdayIst, label: formatTabDate(yesterdayIst, false), isToday: false },
    { date: todayIst, label: formatTabDate(todayIst, true), isToday: true },
    { date: tomorrowIst, label: formatTabDate(tomorrowIst, false), isToday: false },
  ];

  const selectedDate =
    params.serviceDate && /^\d{4}-\d{2}-\d{2}$/.test(params.serviceDate)
      ? params.serviceDate
      : todayIst;

  const rawRows = await listMealOrdersRaw({
    serviceDate: selectedDate,
    outletId: params.outletId,
  });

  const orders: DailyOrderDto[] = rawRows.map((row) => {
    const selection = Array.isArray(row.meal_selections)
      ? row.meal_selections[0]
      : row.meal_selections;

    const mealName = selection?.meal_snapshot?.name ?? "Scheduled Meal";
    const allergens = selection?.allergen_snapshot ?? [];
    const hasAllergens = allergens.length > 0;
    const notes = hasAllergens ? `Allergy: ${allergens.join(", ")}` : null;

    const addr = row.address_snapshot;
    const addrParts = [addr?.line1, addr?.locality, addr?.city, addr?.pin_code].filter(
      (v): v is string => typeof v === "string" && v.length > 0,
    );

    return {
      id: row.id,
      displayCode: `O-${row.id.slice(0, 5).toUpperCase()}`,
      customerName: row.customers?.full_name ?? "Customer",
      customerPhone: row.customers?.phone ?? "",
      outlet: row.outlets?.name ?? "Kitchen",
      mealName,
      slot: mapSlot(row.meal_slot),
      notes,
      isAllergyNote: hasAllergens,
      status: mapStatus(row.status),
      dbStatus: row.status,
      addressText: addrParts.join(", ") || "—",
    };
  });

  // Production totals grouped by mealName
  const mealMap = new Map<string, { bfast: number; lunch: number; other: number; total: number }>();
  let totalBfast = 0;
  let totalLunch = 0;
  let totalOther = 0;

  for (const order of orders) {
    const entry = mealMap.get(order.mealName) ?? { bfast: 0, lunch: 0, other: 0, total: 0 };
    if (order.slot === "Breakfast") {
      entry.bfast += 1;
      totalBfast += 1;
    } else if (order.slot === "Lunch") {
      entry.lunch += 1;
      totalLunch += 1;
    } else {
      entry.other += 1;
      totalOther += 1;
    }
    entry.total += 1;
    mealMap.set(order.mealName, entry);
  }

  const productionTotals: ProductionTotalDto[] = Array.from(mealMap.entries())
    .sort((a, b) => b[1].total - a[1].total)
    .map(([meal, counts]) => ({
      meal,
      bfast: counts.bfast > 0 ? counts.bfast : null,
      lunch: counts.lunch > 0 ? counts.lunch : null,
      other: counts.other > 0 ? counts.other : null,
      total: counts.total,
    }));

  return {
    selectedDate,
    dateTabs,
    orders,
    productionTotals,
    totalsSummary: {
      bfast: totalBfast,
      lunch: totalLunch,
      other: totalOther,
      total: orders.length,
    },
  };
}

export async function advanceOrderStatus(params: {
  orderId: string;
  nextStatus: DbOrderStatus;
  actorId: string | null;
}) {
  return transitionOrderStatusInDb(params);
}
