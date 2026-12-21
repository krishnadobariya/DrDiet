import "server-only";
import { addDaysToIstDate, formatShortIstDate } from "@/lib/time";
import { fetchMenusDataRaw, getMondayOfIstWeek } from "@/models/menus.model";

export interface SlotMealDto {
  scheduleId: string;
  mealId: string;
  name: string;
  diet: string;
  allergen: string;
  limit: number;
  isPublished: boolean;
  unavailableId?: string;
  unavailableReason?: string;
}

export interface DayMenuDto {
  serviceDate: string;
  dayLabel: string;
  fullDate: string;
  breakfast: SlotMealDto[];
  lunch: SlotMealDto[];
  dinner: SlotMealDto[];
}

export interface DeliveryZoneDto {
  id: string;
  outletId: string;
  area: string;
  pincode: string;
  active: boolean;
}

export interface UnavailableItemDto {
  id: string;
  mealId: string;
  mealName: string;
  serviceDate: string;
  dateLabel: string;
}

export interface MenusPageDataDto {
  weekStartIst: string;
  weekEndIst: string;
  weekRangeLabel: string;
  isWeekPublished: boolean;
  effectiveOutletId: string | null;
  outlets: Array<{ id: string; name: string }>;
  days: DayMenuDto[];
  zones: DeliveryZoneDto[];
  unavailableItems: UnavailableItemDto[];
  activeMeals: Array<{ id: string; name: string }>;
  scheduleSettings: {
    breakfastDispatch: string;
    lunchDispatch: string;
    breakfastWindow: string;
    lunchWindow: string;
    cutoffText: string;
    deliveryWeekdays: string;
  };
}

function formatDayLabel(istDate: string): string {
  const dt = new Date(`${istDate}T12:00:00+05:30`);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(dt);
}

function formatFullDate(istDate: string): string {
  const dt = new Date(`${istDate}T12:00:00+05:30`);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(dt);
}

export async function getMenusPageData(params: {
  weekStart: string | null;
  outletId: string | null;
}): Promise<MenusPageDataDto> {
  const weekStartIst = getMondayOfIstWeek(params.weekStart);
  const weekEndIst = addDaysToIstDate(weekStartIst, 4); // Mon-Fri

  const raw = await fetchMenusDataRaw({
    outletId: params.outletId,
    weekStartIst,
    weekEndIst,
  });

  const unavailByKey = new Map<string, string>();
  for (const u of raw.unavailableRows) {
    if (u.service_date) {
      unavailByKey.set(`${u.meal_id}:${u.service_date}`, u.id);
    }
  }

  const days: DayMenuDto[] = [];
  let hasAnySchedules = false;
  let allPublished = true;

  for (let i = 0; i < 5; i++) {
    const serviceDate = addDaysToIstDate(weekStartIst, i);
    const daySchedules = raw.schedules.filter((s) => s.service_date === serviceDate);

    const toSlotMeal = (s: (typeof daySchedules)[number]): SlotMealDto => {
      hasAnySchedules = true;
      if (!s.is_published) allPublished = false;

      const meal = s.meals;
      const allergens = (meal?.meal_allergens ?? [])
        .map((a) => a.allergens?.name)
        .filter((n): n is string => Boolean(n));

      const limit =
        meal?.meal_availability.find((a) => typeof a.daily_stock_limit === "number")
          ?.daily_stock_limit ?? 60;

      const unavailId = unavailByKey.get(`${s.meal_id}:${serviceDate}`);

      return {
        scheduleId: s.id,
        mealId: s.meal_id,
        name: meal?.name ?? "Meal",
        diet: meal?.dietary_preferences?.name ?? "Veg",
        allergen: allergens.join(", ") || "None",
        limit,
        isPublished: s.is_published,
        unavailableId: unavailId,
        unavailableReason: unavailId ? "Unavailable" : undefined,
      };
    };

    days.push({
      serviceDate,
      dayLabel: formatDayLabel(serviceDate),
      fullDate: formatFullDate(serviceDate),
      breakfast: daySchedules.filter((s) => s.meal_slot === "breakfast").map(toSlotMeal),
      lunch: daySchedules.filter((s) => s.meal_slot === "lunch").map(toSlotMeal),
      dinner: daySchedules.filter((s) => s.meal_slot === "dinner").map(toSlotMeal),
    });
  }

  const zones: DeliveryZoneDto[] = raw.zones.map((z) => ({
    id: z.id,
    outletId: z.outlet_id,
    area: z.locality,
    pincode: z.pin_code,
    active: z.is_serviceable,
  }));

  const unavailableItems: UnavailableItemDto[] = raw.unavailableRows.map((u) => ({
    id: u.id,
    mealId: u.meal_id,
    mealName: u.meals?.name ?? "Meal",
    serviceDate: u.service_date ?? weekStartIst,
    dateLabel: u.service_date ? formatShortIstDate(u.service_date) : "All dates",
  }));

  const bfastDisp = raw.dispatchSchedules.find((d) => d.meal_slot === "breakfast");
  const lunchDisp = raw.dispatchSchedules.find((d) => d.meal_slot === "lunch");

  const startDayNum = Number(weekStartIst.slice(8, 10));
  const endDt = new Date(`${weekEndIst}T12:00:00+05:30`);
  const endLabel = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(endDt);

  return {
    weekStartIst,
    weekEndIst,
    weekRangeLabel: `${startDayNum}–${endLabel}`,
    isWeekPublished: hasAnySchedules && allPublished,
    effectiveOutletId: raw.effectiveOutletId,
    outlets: raw.outlets,
    days,
    zones,
    unavailableItems,
    activeMeals: raw.activeMeals,
    scheduleSettings: {
      breakfastDispatch: bfastDisp?.dispatch_time_local?.slice(0, 5) ?? "07:30",
      lunchDispatch: lunchDisp?.dispatch_time_local?.slice(0, 5) ?? "11:30",
      breakfastWindow: raw.scheduleConfig?.breakfastWindow ?? "6:00 – 9:00 AM",
      lunchWindow: raw.scheduleConfig?.lunchWindow ?? "12:00 – 2:00 PM",
      cutoffText: raw.scheduleConfig?.cutoffText ?? "6 hours before dispatch",
      deliveryWeekdays: raw.scheduleConfig?.deliveryWeekdays ?? "Monday to Friday",
    },
  };
}
