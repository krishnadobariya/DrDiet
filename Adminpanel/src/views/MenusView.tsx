"use client";

import React, { useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminEmptyState } from "@/components/AdminEmptyState";

interface SlotMeal {
  name: string;
  diet: "Veg" | "Egg" | "Vegan";
  allergen: string;
  limit: number;
  areas: string;
  unavailableReason?: string;
}

interface DayMenu {
  dayLabel: string;
  fullDate: string;
  breakfast: SlotMeal[];
  lunch: SlotMeal[];
}

interface DeliveryZone {
  area: string;
  pincode: string;
  active: boolean;
}

const INITIAL_DAYS: DayMenu[] = [
  {
    dayLabel: "Mon 1 Feb",
    fullDate: "Monday, 1 February 2027",
    breakfast: [
      { name: "Egg Burrito Bowl", diet: "Egg", allergen: "Egg", limit: 40, areas: "All 4" },
      { name: "Egg Bhurji Wrap", diet: "Egg", allergen: "Egg", limit: 40, areas: "All 4" },
    ],
    lunch: [
      { name: "Paneer Biryani", diet: "Veg", allergen: "Dairy", limit: 60, areas: "All 4" },
      { name: "Paneer Tikka Salad", diet: "Veg", allergen: "Dairy", limit: 40, areas: "All 4" },
      { name: "Egg Burrito Bowl", diet: "Egg", allergen: "Egg", limit: 30, areas: "All 4" },
    ],
  },
  {
    dayLabel: "Tue 2 Feb",
    fullDate: "Tuesday, 2 February 2027",
    breakfast: [
      { name: "Masala Omelette", diet: "Egg", allergen: "Egg", limit: 40, areas: "All 4" },
      { name: "Egg Bhurji Wrap", diet: "Egg", allergen: "Egg", limit: 40, areas: "All 4" },
    ],
    lunch: [
      { name: "Stuffed Paneer Capsicum", diet: "Veg", allergen: "Dairy", limit: 40, areas: "All 4" },
      { name: "Paneer Tikka Salad", diet: "Veg", allergen: "Dairy", limit: 40, areas: "All 4" },
      { name: "Egg Burrito Bowl", diet: "Egg", allergen: "Egg", limit: 30, areas: "All 4" },
    ],
  },
  {
    dayLabel: "Wed 3 Feb",
    fullDate: "Wednesday, 3 February 2027",
    breakfast: [
      { name: "Egg Burrito Bowl", diet: "Egg", allergen: "Egg", limit: 40, areas: "All 4" },
      { name: "Egg Bhurji Wrap", diet: "Egg", allergen: "Egg", limit: 40, areas: "All 4" },
    ],
    lunch: [
      { name: "Paneer Biryani", diet: "Veg", allergen: "Dairy", limit: 60, areas: "All 4" },
      { name: "Paneer Tikka Salad", diet: "Veg", allergen: "Dairy", limit: 40, areas: "All 4" },
      { name: "Egg Burrito Bowl", diet: "Egg", allergen: "Egg", limit: 30, areas: "All 4" },
    ],
  },
  {
    dayLabel: "Thu 4 Feb",
    fullDate: "Thursday, 4 February 2027",
    breakfast: [
      { name: "Masala Omelette", diet: "Egg", allergen: "Egg", limit: 40, areas: "All 4" },
      { name: "Egg Burrito Bowl", diet: "Egg", allergen: "Egg", limit: 40, areas: "All 4" },
    ],
    lunch: [
      {
        name: "Stuffed Paneer Capsicum",
        diet: "Veg",
        allergen: "Dairy",
        limit: 40,
        areas: "All 4",
        unavailableReason: "Unavailable · ingredient",
      },
      { name: "Paneer Tikka Salad", diet: "Veg", allergen: "Dairy", limit: 40, areas: "All 4" },
      { name: "Egg Burrito Bowl", diet: "Egg", allergen: "Egg", limit: 30, areas: "All 4" },
    ],
  },
  {
    dayLabel: "Fri 5 Feb",
    fullDate: "Friday, 5 February 2027",
    breakfast: [
      { name: "Egg Burrito Bowl", diet: "Egg", allergen: "Egg", limit: 40, areas: "All 4" },
      { name: "Egg Bhurji Wrap", diet: "Egg", allergen: "Egg", limit: 40, areas: "All 4" },
    ],
    lunch: [
      { name: "Paneer Biryani", diet: "Veg", allergen: "Dairy", limit: 60, areas: "All 4" },
      { name: "Paneer Tikka Salad", diet: "Veg", allergen: "Dairy", limit: 40, areas: "All 4" },
      { name: "Egg Burrito Bowl", diet: "Egg", allergen: "Egg", limit: 30, areas: "All 4" },
    ],
  },
];

const INITIAL_ZONES: DeliveryZone[] = [
  { area: "HSR Layout", pincode: "560102", active: true },
  { area: "Koramangala", pincode: "560034", active: true },
  { area: "Bellandur", pincode: "560103", active: true },
  { area: "BTM Layout", pincode: "560076", active: true },
];

type FixOption = "remove" | "add_biryani" | "keep";

export function MenusView() {
  const [viewMode, setViewMode] = useState<"Weekly" | "Daily">("Weekly");
  const [menuStatus, setMenuStatus] = useState<"Draft" | "Published">("Draft");
  const [days, setDays] = useState<DayMenu[]>(INITIAL_DAYS);
  const [zones, setZones] = useState<DeliveryZone[]>(INITIAL_ZONES);
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(3); // Thu 4 Feb

  // Dispatch & cut-off state
  const [bfastDispatch, setBfastDispatch] = useState("Not set");
  const [bfastWindow, setBfastWindow] = useState("6:00 – 9:00 AM");
  const [lunchDispatch, setLunchDispatch] = useState("11:30 AM");
  const [lunchWindow, setLunchWindow] = useState("12:00 – 2:00 PM");
  const [bfastCutoff, setBfastCutoff] = useState("Not set");
  const [lunchCutoff, setLunchCutoff] = useState("5:30 AM");
  const [cutoffRule, setCutoffRule] = useState("6 hours before dispatch");
  const [weekdays, setWeekdays] = useState("Monday to Friday");

  // Unavailable dates & stock state
  const [unavailDate, setUnavailDate] = useState("Thu 4 Feb");
  const [unavailMeal, setUnavailMeal] = useState("All meals");
  const [unavailReason, setUnavailReason] = useState("");
  const [alertText, setAlertText] = useState({
    meal: "Stuffed Paneer Capsicum",
    sub: "Thu 4 Feb · ingredient unavailable",
    note: "Hidden from swaps and recommendations",
  });

  // Daily mode state
  const [fixChoice, setFixChoice] = useState<FixOption>("remove");
  const [closeReason, setCloseReason] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [publishBlockers, setPublishBlockers] = useState<string[] | null>(null);
  const [showUnavailModal, setShowUnavailModal] = useState<boolean>(false);
  const [showCloseDayModal, setShowCloseDayModal] = useState<boolean>(false);
  const [closeModalError, setCloseModalError] = useState<string | null>(null);
  const [addMealTarget, setAddMealTarget] = useState<{
    dayIdx: number;
    slot: "breakfast" | "lunch";
  } | null>(null);
  const [mealSearchQuery, setMealSearchQuery] = useState("");
  const [selectedNewMeals, setSelectedNewMeals] = useState<string[]>(["Masala Omelette"]);
  const [newMealDailyLimit, setNewMealDailyLimit] = useState("40");

  const currentDay = days[selectedDayIdx] ?? days[0]!;

  const handleAddMealToSlot = (dayIndex: number, slot: "breakfast" | "lunch") => {
    setMealSearchQuery("");
    setSelectedNewMeals(["Masala Omelette"]);
    setNewMealDailyLimit("40");
    setAddMealTarget({ dayIdx: dayIndex, slot });
  };

  const PUBLISHED_MEAL_CATALOG: Array<{
    name: string;
    diet: "Veg" | "Egg" | "Vegan";
    allergen: string;
    sub: string;
    offeredOnThu: boolean;
  }> = [
    {
      name: "Paneer Biryani",
      diet: "Veg",
      allergen: "Dairy",
      sub: "Veg · Dairy · not offered on Thursdays",
      offeredOnThu: false,
    },
    {
      name: "Masala Omelette",
      diet: "Egg",
      allergen: "Egg allergen",
      sub: "Egg · Egg allergen",
      offeredOnThu: true,
    },
    {
      name: "Egg Bhurji Wrap",
      diet: "Egg",
      allergen: "Egg",
      sub: "Egg · not offered on Thursdays",
      offeredOnThu: false,
    },
    {
      name: "Paneer Tikka Salad",
      diet: "Veg",
      allergen: "Dairy",
      sub: "Already on this day",
      offeredOnThu: true,
    },
    {
      name: "Egg Burrito Bowl",
      diet: "Egg",
      allergen: "Egg",
      sub: "Already on this day",
      offeredOnThu: true,
    },
  ];

  const executeAddMealsToDay = () => {
    if (!addMealTarget || selectedNewMeals.length === 0) return;
    const limitNum = Number.parseInt(newMealDailyLimit, 10) || 40;
    const mealsToAdd: SlotMeal[] = selectedNewMeals.map((name) => {
      const meta = PUBLISHED_MEAL_CATALOG.find((m) => m.name === name);
      return {
        name,
        diet: meta?.diet ?? "Veg",
        allergen: meta?.allergen ?? "None",
        limit: limitNum,
        areas: "All 4",
      };
    });
    setDays((prev) =>
      prev.map((d, idx) =>
        idx === addMealTarget.dayIdx
          ? { ...d, [addMealTarget.slot]: [...d[addMealTarget.slot], ...mealsToAdd] }
          : d,
      ),
    );
    showAdminToast("Meal added", "Save the day to keep the change.");
    setToast(
      `Added ${mealsToAdd.length} ${mealsToAdd.length === 1 ? "meal" : "meals"} to ${
        days[addMealTarget.dayIdx]?.fullDate ?? ""
      } (${addMealTarget.slot}).`,
    );
    setAddMealTarget(null);
  };

  const handleRemoveMeal = (dayIndex: number, slot: "breakfast" | "lunch", mealIdx: number) => {
    setDays((prev) =>
      prev.map((d, idx) =>
        idx === dayIndex
          ? { ...d, [slot]: d[slot].filter((_, i) => i !== mealIdx) }
          : d,
      ),
    );
  };

  const handleUpdateLimit = (
    dayIndex: number,
    slot: "breakfast" | "lunch",
    mealIdx: number,
    limit: number,
  ) => {
    setDays((prev) =>
      prev.map((d, idx) =>
        idx === dayIndex
          ? {
              ...d,
              [slot]: d[slot].map((m, i) => (i === mealIdx ? { ...m, limit } : m)),
            }
          : d,
      ),
    );
  };

  const handleApplyFixChoice = () => {
    if (fixChoice === "remove") {
      setDays((prev) =>
        prev.map((d, idx) =>
          idx === selectedDayIdx
            ? {
                ...d,
                lunch: d.lunch.filter((m) => m.name !== "Stuffed Paneer Capsicum"),
              }
            : d,
        ),
      );
      setToast(`Removed Stuffed Paneer Capsicum for ${currentDay.dayLabel}.`);
    } else if (fixChoice === "add_biryani") {
      setDays((prev) =>
        prev.map((d, idx) =>
          idx === selectedDayIdx
            ? {
                ...d,
                lunch: [
                  ...d.lunch,
                  { name: "Paneer Biryani", diet: "Veg", allergen: "Dairy", limit: 60, areas: "All 4" },
                ],
              }
            : d,
        ),
      );
      setToast(`Added Paneer Biryani to ${currentDay.dayLabel} lunch.`);
    } else {
      setToast(`Kept Stuffed Paneer Capsicum listed as unavailable (hidden from customers).`);
    }
  };

  const handleAddPinCode = () => {
    const newZone: DeliveryZone = {
      area: "Indiranagar",
      pincode: "560038",
      active: true,
    };
    if (zones.some((z) => z.pincode === newZone.pincode)) {
      setToast("Indiranagar (560038) is already in active delivery zones.");
      return;
    }
    setZones((prev) => [...prev, newZone]);
    setToast("Added Indiranagar (560038) to delivery zones.");
  };

  const handleMarkUnavailable = () => {
    setShowUnavailModal(true);
  };

  const executeMarkUnavailable = () => {
    setAlertText({
      meal: unavailMeal,
      sub: `${unavailDate} · ${unavailReason.trim() || "marked unavailable"}`,
      note: "Hidden from swaps and recommendations",
    });
    setUnavailReason("");
    setShowUnavailModal(false);
    showAdminToast("Marked unavailable", "Customers are not offered it on that date.");
    setToast(`Marked ${unavailMeal} unavailable for ${unavailDate}.`);
  };

  const totalWeekMeals = days.reduce(
    (sum, d) => sum + d.breakfast.length + d.lunch.length,
    0,
  );

  if (totalWeekMeals === 0 && !addMealTarget) {
    return (
      <AdminEmptyState
        title="No menu for this week"
        description="Add meals to each day, then publish the week."
        actionLabel="+ Add meal"
        onAction={() => handleAddMealToSlot(selectedDayIdx, "lunch")}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:min-h-[calc(100vh-84px)] lg:justify-between">
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setViewMode("Weekly")}
            className={`rounded-full px-5 py-2 text-[12.5px] font-medium transition ${
              viewMode === "Weekly"
                ? "bg-[#414c3c] text-white"
                : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
            }`}
          >
            Weekly
          </button>
          <button
            type="button"
            onClick={() => setViewMode("Daily")}
            className={`rounded-full px-5 py-2 text-[12.5px] font-medium transition ${
              viewMode === "Daily"
                ? "bg-[#414c3c] text-white"
                : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
            }`}
          >
            Daily
          </button>

          <div className="ml-1 flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous week or day"
              onClick={() =>
                viewMode === "Daily"
                  ? setSelectedDayIdx((i) => Math.max(0, i - 1))
                  : setToast("Showing week 1–5 February 2027.")
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#d6cfc0] bg-white text-[13px] text-[#5a6554] hover:bg-[#f8f4ec]"
            >
              ‹
            </button>
            <span className="px-2 text-[13px] font-medium text-[#1a1818]">
              {viewMode === "Weekly" ? "1–5 February 2027" : currentDay.fullDate}
            </span>
            <button
              type="button"
              aria-label="Next week or day"
              onClick={() =>
                viewMode === "Daily"
                  ? setSelectedDayIdx((i) => Math.min(days.length - 1, i + 1))
                  : setToast("Showing week 1–5 February 2027.")
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#d6cfc0] bg-white text-[13px] text-[#5a6554] hover:bg-[#f8f4ec]"
            >
              ›
            </button>
          </div>

          <span
            className={`ml-1 rounded-full px-3 py-1 text-[11.5px] font-medium ${
              menuStatus === "Published"
                ? "bg-[#dcfce7] text-[#15803d]"
                : "bg-[#fef3c7] text-[#b45309]"
            }`}
          >
            {viewMode === "Daily" && menuStatus === "Draft" ? "Draft week" : menuStatus}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {viewMode === "Weekly" ? (
            <>
              <button
                type="button"
                onClick={() => setToast("Copied previous week's rotation into draft.")}
                className="rounded-full border border-[#414c3c]/60 bg-white px-5 py-2 text-[12.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
              >
                Copy last week
              </button>
              <button
                type="button"
                onClick={() => {
                  const blockers: string[] = [];
                  if (!bfastDispatch.trim() || bfastDispatch.trim() === "Not set") {
                    blockers.push("Breakfast dispatch time is not set.");
                  }
                  const thuUnavail = days[3]?.lunch.find((m) => m.unavailableReason);
                  if (thuUnavail) {
                    blockers.push(`Thu 4 Feb: ${thuUnavail.name} is unavailable.`);
                  }
                  if (!days.some((d) => d.breakfast.some((m) => m.diet === "Veg"))) {
                    blockers.push("No day has a vegetarian breakfast (warning).");
                  }
                  if (blockers.length > 0) {
                    setPublishBlockers(blockers);
                    return;
                  }
                  setMenuStatus("Published");
                  setToast("Menu published for 1–5 February 2027 (HSR Layout).");
                }}
                className="rounded-full bg-[#414c3c] px-5 py-2 text-[12.5px] font-medium text-white transition hover:bg-[#343d30]"
              >
                Publish menu
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setViewMode("Weekly")}
                className="rounded-full border border-[#414c3c]/60 bg-white px-5 py-2 text-[12.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
              >
                Back to week
              </button>
              <button
                type="button"
                onClick={() => setToast(`Saved daily menu for ${currentDay.fullDate}.`)}
                className="rounded-full bg-[#414c3c] px-5 py-2 text-[12.5px] font-medium text-white transition hover:bg-[#343d30]"
              >
                Save day
              </button>
            </>
          )}
        </div>
      </div>

      {toast ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#c7d3bf] bg-[#f1f5ef] px-4 py-1.5 text-[12px] text-[#414c3c]"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[11px] font-medium underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {viewMode === "Weekly" ? (
        <>
          {/* 5-Day Menu Grid */}
          <section
            aria-label="Weekly menu grid"
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5"
          >
            {days.map((day, dayIdx) => (
              <div key={day.dayLabel} className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDayIdx(dayIdx);
                    setViewMode("Daily");
                  }}
                  className="text-center text-[11.5px] font-medium text-[#5a6554] hover:text-[#1a1818]"
                >
                  {day.dayLabel}
                </button>

                {/* Breakfast Slot Card */}
                <div className="rounded-[16px] border border-[#ebe0c9]/80 bg-white p-2.5">
                  <div className="space-y-1.5">
                    {day.breakfast.map((meal, idx) => (
                      <div
                        key={`${meal.name}-${idx}`}
                        className="rounded-lg bg-[#f4f1ea] px-2.5 py-1.5"
                      >
                        <p className="truncate text-[11px] font-medium text-[#1a1818]">
                          {meal.name}
                        </p>
                        <p className="text-[9.5px] text-[#7b7b7b]">Limit {meal.limit}</p>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddMealToSlot(dayIdx, "breakfast")}
                    className="mt-2 px-1 text-[10.5px] font-medium text-[#5a6554] hover:text-[#1a1818]"
                  >
                    + Add meal
                  </button>
                </div>

                {/* Lunch Slot Card */}
                <div className="rounded-[16px] border border-[#ebe0c9]/80 bg-white p-2.5">
                  <div className="space-y-1.5">
                    {day.lunch.map((meal, idx) => (
                      <div
                        key={`${meal.name}-${idx}`}
                        className={`rounded-lg px-2.5 py-1.5 ${
                          meal.unavailableReason ? "bg-[#fef2f2]" : "bg-[#f4f1ea]"
                        }`}
                      >
                        <p
                          className={`truncate text-[11px] font-medium ${
                            meal.unavailableReason ? "text-[#dc2626]" : "text-[#1a1818]"
                          }`}
                        >
                          {meal.name}
                        </p>
                        <p
                          className={`text-[9.5px] ${
                            meal.unavailableReason ? "text-[#dc2626]" : "text-[#7b7b7b]"
                          }`}
                        >
                          {meal.unavailableReason ?? `Limit ${meal.limit}`}
                        </p>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddMealToSlot(dayIdx, "lunch")}
                    className="mt-2 px-1 text-[10.5px] font-medium text-[#5a6554] hover:text-[#1a1818]"
                  >
                    + Add meal
                  </button>
                </div>
              </div>
            ))}
          </section>

          {/* Bottom 3-Card Row */}
          <section
            aria-label="Schedule, delivery zones, and stock exceptions"
            className="grid grid-cols-1 gap-3 lg:grid-cols-3"
          >
            {/* Card 1: Dispatch and cut-off */}
            <div className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3">
              <div>
                <h3 className="text-[13.5px] font-semibold text-[#1a1818]">Dispatch and cut-off</h3>

                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="bf-disp" className="block text-[10px] text-[#7b7b7b]">
                      Breakfast dispatch
                    </label>
                    <input
                      id="bf-disp"
                      type="text"
                      value={bfastDispatch}
                      onChange={(e) => setBfastDispatch(e.target.value)}
                      className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11px] text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="bf-win" className="block text-[10px] text-[#7b7b7b]">
                      Breakfast window
                    </label>
                    <input
                      id="bf-win"
                      type="text"
                      value={bfastWindow}
                      onChange={(e) => setBfastWindow(e.target.value)}
                      className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="ln-disp" className="block text-[10px] text-[#7b7b7b]">
                      Lunch dispatch
                    </label>
                    <input
                      id="ln-disp"
                      type="text"
                      value={lunchDispatch}
                      onChange={(e) => setLunchDispatch(e.target.value)}
                      className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="ln-win" className="block text-[10px] text-[#7b7b7b]">
                      Lunch window
                    </label>
                    <input
                      id="ln-win"
                      type="text"
                      value={lunchWindow}
                      onChange={(e) => setLunchWindow(e.target.value)}
                      className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-1.5">
                  <label htmlFor="cutoff-rule" className="block text-[10px] text-[#7b7b7b]">
                    Change and cancel cut-off
                  </label>
                  <input
                    id="cutoff-rule"
                    type="text"
                    value={cutoffRule}
                    onChange={(e) => setCutoffRule(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                  />
                </div>

                <div className="mt-1.5">
                  <label htmlFor="del-days" className="block text-[10px] text-[#7b7b7b]">
                    Delivery weekdays
                  </label>
                  <input
                    id="del-days"
                    type="text"
                    value={weekdays}
                    onChange={(e) => setWeekdays(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setToast("Saved dispatch and cut-off schedule.")}
                className="mt-2.5 w-full rounded-full border border-[#414c3c]/60 bg-white py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
              >
                Save schedule
              </button>
            </div>

            {/* Card 2: Delivery zones */}
            <div className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3">
              <div>
                <h3 className="text-[13.5px] font-semibold text-[#1a1818]">Delivery zones</h3>

                <div className="mt-2.5 divide-y divide-[#ebe0c9]/70">
                  {zones.map((zone) => (
                    <div
                      key={zone.pincode}
                      className="flex items-center justify-between gap-2 py-2 first:pt-1"
                    >
                      <span className="text-[12px] font-medium text-[#1a1818]">{zone.area}</span>
                      <div className="flex items-center gap-4">
                        <span className="text-[11.5px] text-[#7b7b7b] tabular-nums">
                          {zone.pincode}
                        </span>
                        <span className="rounded-full bg-[#dcfce7] px-2.5 py-0.5 text-[10px] font-medium text-[#15803d]">
                          Active
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddPinCode}
                className="mt-2.5 w-full rounded-full border border-[#414c3c]/60 bg-white py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
              >
                + Add PIN code
              </button>
            </div>

            {/* Card 3: Unavailable dates and stock */}
            <div className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3">
              <div>
                <h3 className="text-[13.5px] font-semibold text-[#1a1818]">
                  Unavailable dates and stock
                </h3>

                <div className="mt-2 rounded-xl bg-[#fef2f2] px-3 py-2">
                  <p className="text-[11.5px] font-semibold text-[#dc2626]">{alertText.meal}</p>
                  <p className="mt-0.5 text-[10.5px] text-[#5a6554]">{alertText.sub}</p>
                  <p className="mt-0.5 text-[10px] text-[#8d887e]">{alertText.note}</p>
                </div>

                <p className="mt-2 text-[11px] text-[#7b7b7b]">No closed days this week.</p>

                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="unavail-date" className="block text-[10px] text-[#7b7b7b]">
                      Date
                    </label>
                    <select
                      id="unavail-date"
                      value={unavailDate}
                      onChange={(e) => setUnavailDate(e.target.value)}
                      className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[11px] text-[#5a6554] focus:border-[#414c3c] focus:outline-none"
                    >
                      {days.map((d) => (
                        <option key={d.dayLabel} value={d.dayLabel}>
                          {d.dayLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="unavail-meal" className="block text-[10px] text-[#7b7b7b]">
                      Meal
                    </label>
                    <select
                      id="unavail-meal"
                      value={unavailMeal}
                      onChange={(e) => setUnavailMeal(e.target.value)}
                      className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[11px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                    >
                      <option value="All meals">All meals</option>
                      <option value="Stuffed Paneer Capsicum">Stuffed Paneer Capsicum</option>
                      <option value="Paneer Biryani">Paneer Biryani</option>
                      <option value="Egg Burrito Bowl">Egg Burrito Bowl</option>
                    </select>
                  </div>
                </div>

                <div className="mt-1.5">
                  <label htmlFor="unavail-reason" className="block text-[10px] text-[#7b7b7b]">
                    Reason
                  </label>
                  <input
                    id="unavail-reason"
                    type="text"
                    value={unavailReason}
                    onChange={(e) => setUnavailReason(e.target.value)}
                    placeholder="Add a reason"
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleMarkUnavailable}
                className="mt-2.5 w-full rounded-full border border-[#414c3c]/60 bg-white py-1.5 text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
              >
                Mark unavailable
              </button>
            </div>
          </section>
        </>
      ) : (
        /* Daily Menu View (Admin 17 - Daily menu) */
        <div className="flex flex-1 flex-col gap-3.5 lg:flex-row lg:items-stretch">
          {/* Left Column: Breakfast, Lunch, Diet & Allergen Coverage */}
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
            {/* Breakfast Card */}
            <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-[#1a1818]">Breakfast</h2>
                <button
                  type="button"
                  onClick={() => handleAddMealToSlot(selectedDayIdx, "breakfast")}
                  className="text-[11.5px] font-medium text-[#1a1818] hover:underline"
                >
                  + Add meal
                </button>
              </div>
              <table className="mt-2 w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#ebe0c9] text-[11px] font-medium text-[#8d887e]">
                    <th className="pb-2 font-medium">Meal</th>
                    <th className="pb-2 font-medium">Diet</th>
                    <th className="pb-2 font-medium">Allergens</th>
                    <th className="pb-2 font-medium">Daily limit</th>
                    <th className="pb-2 font-medium">Areas</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 text-right font-medium" aria-label="Remove" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebe0c9]/70">
                  {currentDay.breakfast.map((m, idx) => (
                    <tr key={`${m.name}-${idx}`}>
                      <td className="py-2.5 font-medium text-[#1a1818]">{m.name}</td>
                      <td className="py-2.5 text-[#5a6554]">{m.diet}</td>
                      <td className="py-2.5">
                        <span className="inline-flex rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[10.5px] font-medium text-[#b45309]">
                          {m.allergen}
                        </span>
                      </td>
                      <td className="py-2.5">
                        <input
                          type="number"
                          aria-label={`Daily limit for ${m.name}`}
                          value={m.limit}
                          onChange={(e) =>
                            handleUpdateLimit(
                              selectedDayIdx,
                              "breakfast",
                              idx,
                              Number(e.target.value) || 0,
                            )
                          }
                          className="w-16 rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                        />
                      </td>
                      <td className="py-2.5 text-[#5a6554]">{m.areas}</td>
                      <td className="py-2.5 text-[12px] font-medium text-[#15803d]">Available</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveMeal(selectedDayIdx, "breakfast", idx)}
                          className="text-[12px] font-medium text-[#1a1818] hover:underline"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Lunch Card */}
            <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-[#1a1818]">Lunch</h2>
                <button
                  type="button"
                  onClick={() => handleAddMealToSlot(selectedDayIdx, "lunch")}
                  className="text-[11.5px] font-medium text-[#1a1818] hover:underline"
                >
                  + Add meal
                </button>
              </div>
              <table className="mt-2 w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#ebe0c9] text-[11px] font-medium text-[#8d887e]">
                    <th className="pb-2 font-medium">Meal</th>
                    <th className="pb-2 font-medium">Diet</th>
                    <th className="pb-2 font-medium">Allergens</th>
                    <th className="pb-2 font-medium">Daily limit</th>
                    <th className="pb-2 font-medium">Areas</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 text-right font-medium" aria-label="Remove" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebe0c9]/70">
                  {currentDay.lunch.map((m, idx) => {
                    const isUnavail = Boolean(m.unavailableReason);
                    return (
                      <tr key={`${m.name}-${idx}`} className={isUnavail ? "bg-[#fef2f2]" : ""}>
                        <td
                          className={`py-2.5 pl-2 font-medium ${
                            isUnavail ? "text-[#dc2626]" : "text-[#1a1818]"
                          }`}
                        >
                          {m.name}
                        </td>
                        <td className="py-2.5 text-[#5a6554]">{m.diet}</td>
                        <td className="py-2.5">
                          <span className="inline-flex rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[10.5px] font-medium text-[#b45309]">
                            {m.allergen}
                          </span>
                        </td>
                        <td className="py-2.5">
                          <input
                            type="number"
                            aria-label={`Daily limit for ${m.name}`}
                            value={m.limit}
                            onChange={(e) =>
                              handleUpdateLimit(
                                selectedDayIdx,
                                "lunch",
                                idx,
                                Number(e.target.value) || 0,
                              )
                            }
                            className="w-16 rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[12px] text-[#1a1818] tabular-nums focus:border-[#414c3c] focus:outline-none"
                          />
                        </td>
                        <td className="py-2.5 text-[#5a6554]">{m.areas}</td>
                        <td
                          className={`py-2.5 text-[12px] font-medium ${
                            isUnavail ? "text-[#dc2626]" : "text-[#15803d]"
                          }`}
                        >
                          {isUnavail ? "Unavailable" : "Available"}
                        </td>
                        <td className="py-2.5 pr-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveMeal(selectedDayIdx, "lunch", idx)}
                            className="text-[12px] font-medium text-[#1a1818] hover:underline"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>

            {/* Diet and Allergen Coverage */}
            <section className="flex-1 rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5">
              <h2 className="text-[14.5px] font-semibold text-[#1a1818]">
                Diet and allergen coverage
              </h2>
              <ul className="mt-3 space-y-2.5 text-[13px]">
                {[
                  {
                    ok: false,
                    label: "Vegetarian breakfast",
                    status: "None on this day",
                  },
                  {
                    ok: false,
                    label: "Vegetarian lunch without dairy",
                    status: "None on this day",
                  },
                  {
                    ok: true,
                    label: "Lunch without egg",
                    status: "1 meal available",
                  },
                  {
                    ok: true,
                    label: "Lunch without gluten",
                    status: "2 meals available",
                  },
                ].map((item) => (
                  <li key={item.label} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[9.5px] font-bold ${
                          item.ok
                            ? "bg-[#dcfce7] text-[#15803d]"
                            : "bg-[#fef3c7] text-[#b45309]"
                        }`}
                      >
                        {item.ok ? "✓" : "!"}
                      </span>
                      <span className="text-[#1a1818]">{item.label}</span>
                    </div>
                    <span
                      className={`text-[11.5px] ${
                        item.ok ? "text-[#7b7b7b]" : "font-medium text-[#b45309]"
                      }`}
                    >
                      {item.status}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Right Column: Fix before publishing, Dispatch & cut-off, Close this day */}
          <aside className="flex w-full shrink-0 flex-col justify-between gap-3 lg:w-[390px] xl:w-[420px]">
            {/* Fix Before Publishing */}
            <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3">
              <h2 className="text-[14px] font-semibold text-[#1a1818]">Fix before publishing</h2>
              <p className="mt-1 text-[11px] font-medium text-[#dc2626]">
                Stuffed Paneer Capsicum is unavailable
              </p>
              <p className="text-[10.5px] text-[#7b7b7b]">
                (ingredient). No other vegetarian lunch meal is offered on Thursdays.
              </p>

              <div className="mt-2.5 space-y-2">
                {(
                  [
                    {
                      key: "remove",
                      title: "Remove it for 4 Feb",
                      sub: "Lunch keeps 2 meals",
                    },
                    {
                      key: "add_biryani",
                      title: "Add Paneer Biryani",
                      sub: "Also adds Thursday to its days offered",
                    },
                    {
                      key: "keep",
                      title: "Keep it listed as unavailable",
                      sub: "Hidden from customers",
                    },
                  ] as const
                ).map((opt) => {
                  const active = fixChoice === opt.key;
                  return (
                    <label
                      key={opt.key}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2 transition ${
                        active
                          ? "border-[#414c3c] bg-[#f4f6f0]"
                          : "border-[#ebe0c9] bg-white hover:border-[#c8bfae]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="fix-choice"
                        checked={active}
                        onChange={() => setFixChoice(opt.key)}
                        className="mt-0.5 accent-[#414c3c]"
                      />
                      <div>
                        <p className="text-[11.5px] font-medium text-[#1a1818]">{opt.title}</p>
                        <p className="text-[10px] text-[#7b7b7b]">{opt.sub}</p>
                      </div>
                    </label>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleApplyFixChoice}
                className="mt-2.5 w-full rounded-full bg-[#414c3c] py-2 text-[11.5px] font-medium text-white transition hover:bg-[#343d30]"
              >
                Apply choice
              </button>
            </section>

            {/* Dispatch and Cut-off */}
            <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3">
              <h2 className="text-[14px] font-semibold text-[#1a1818]">Dispatch and cut-off</h2>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="d-bf-disp" className="block text-[10px] text-[#7b7b7b]">
                    Breakfast dispatch
                  </label>
                  <input
                    id="d-bf-disp"
                    type="text"
                    value={bfastDispatch}
                    onChange={(e) => setBfastDispatch(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11px] text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="d-ln-disp" className="block text-[10px] text-[#7b7b7b]">
                    Lunch dispatch
                  </label>
                  <input
                    id="d-ln-disp"
                    type="text"
                    value={lunchDispatch}
                    onChange={(e) => setLunchDispatch(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="d-bf-cut" className="block text-[10px] text-[#7b7b7b]">
                    Breakfast cut-off
                  </label>
                  <input
                    id="d-bf-cut"
                    type="text"
                    value={bfastCutoff}
                    onChange={(e) => setBfastCutoff(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11px] text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="d-ln-cut" className="block text-[10px] text-[#7b7b7b]">
                    Lunch cut-off
                  </label>
                  <input
                    id="d-ln-cut"
                    type="text"
                    value={lunchCutoff}
                    onChange={(e) => setLunchCutoff(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                  />
                </div>
              </div>
              <p className="mt-2 text-[10.5px] text-[#7b7b7b]">Cut-off is 6 hours before dispatch.</p>
              <p className="text-[10.5px] font-medium text-[#b45309]">
                Set breakfast dispatch before publishing.
              </p>
            </section>

            {/* Close This Day */}
            <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3">
              <h2 className="text-[14px] font-semibold text-[#1a1818]">Close this day</h2>
              <label htmlFor="close-reason" className="mt-1.5 block text-[10px] text-[#7b7b7b]">
                Reason
              </label>
              <input
                id="close-reason"
                type="text"
                value={closeReason}
                onChange={(e) => setCloseReason(e.target.value)}
                placeholder="For example, public holiday"
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  setCloseModalError(null);
                  setShowCloseDayModal(true);
                }}
                className="mt-2 w-full rounded-full border border-[#dc2626] bg-white py-1.5 text-[11.5px] font-medium text-[#dc2626] transition hover:bg-[#fef2f2]"
              >
                Mark day closed
              </button>
            </section>
          </aside>
        </div>
      )}

      {/* Popup - Menu cannot be published */}
      <ConfirmModal
        open={Boolean(publishBlockers)}
        title="This menu can't be published yet"
        description="Fix these for the week of 1–5 February, then publish."
        warningItems={publishBlockers ?? []}
        cancelLabel="Close"
        confirmLabel="Open daily menu"
        variant="primary"
        onCancel={() => setPublishBlockers(null)}
        onConfirm={() => {
          setPublishBlockers(null);
          setSelectedDayIdx(3);
          setViewMode("Daily");
        }}
      />

      {/* Popup - Mark unavailable */}
      <ConfirmModal
        open={showUnavailModal}
        title="Mark as unavailable?"
        description="Customers will not be offered it on the chosen date. Anyone who already selected it must choose another meal."
        cancelLabel="Cancel"
        confirmLabel="Mark unavailable"
        variant="danger"
        onCancel={() => setShowUnavailModal(false)}
        onConfirm={executeMarkUnavailable}
      />

      {/* Popup - Close day */}
      <ConfirmModal
        open={showCloseDayModal}
        title={`Close ${currentDay.fullDate}?`}
        description="No meals will be offered or delivered on this day. Affected customers need to be told."
        requireReason
        reasonLabel="Reason (required)"
        reasonPlaceholder="For example, public holiday"
        reasonValue={closeReason}
        onReasonChange={(val) => {
          setCloseReason(val);
          if (closeModalError) setCloseModalError(null);
        }}
        errorMessage={closeModalError}
        cancelLabel="Cancel"
        confirmLabel="Close day"
        variant="danger"
        onCancel={() => {
          setShowCloseDayModal(false);
          setCloseModalError(null);
        }}
        onConfirm={() => {
          if (!closeReason.trim()) {
            setCloseModalError("A reason is required to close this day.");
            return;
          }
          setShowCloseDayModal(false);
          setCloseModalError(null);
          showAdminToast("Day marked closed", "No meals are offered on this day.");
          setToast(`Marked ${currentDay.dayLabel} closed (${closeReason.trim()}).`);
          setCloseReason("");
        }}
      />

      {/* Popup - Add meal to day */}
      {addMealTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-meal-day-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddMealTarget(null);
          }}
        >
          <div className="w-full max-w-[480px] rounded-[20px] bg-white p-6 shadow-2xl">
            <h2 id="add-meal-day-title" className="text-[16px] font-semibold text-[#1a1818]">
              Add a meal to {days[addMealTarget.dayIdx]?.fullDate ?? ""}
            </h2>
            <p className="mt-1 text-[11px] text-[#7b7b7b]">
              Meal time:{" "}
              {addMealTarget.slot === "lunch" ? "Lunch" : "Breakfast"}
            </p>

            <input
              type="search"
              aria-label="Search published meals"
              value={mealSearchQuery}
              onChange={(e) => setMealSearchQuery(e.target.value)}
              placeholder="Search published meals"
              className="mt-2 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />

            <div className="mt-3 space-y-2">
              {PUBLISHED_MEAL_CATALOG.filter((m) =>
                m.name.toLowerCase().includes(mealSearchQuery.trim().toLowerCase()),
              ).map((m) => {
                const targetDay = days[addMealTarget.dayIdx];
                const alreadyOnDay = Boolean(
                  targetDay?.[addMealTarget.slot].some((x) => x.name === m.name),
                );
                const disabled =
                  alreadyOnDay ||
                  (targetDay?.dayLabel.startsWith("Thu") && !m.offeredOnThu);
                const checked = selectedNewMeals.includes(m.name);

                return (
                  <button
                    key={m.name}
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      setSelectedNewMeals((prev) =>
                        prev.includes(m.name)
                          ? prev.filter((x) => x !== m.name)
                          : [...prev, m.name],
                      )
                    }
                    className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                      checked
                        ? "border-[#414c3c] bg-[#f4f6f0]"
                        : disabled
                          ? "cursor-not-allowed border-[#ebe0c9]/70 bg-[#fcfaf5] opacity-60"
                          : "border-[#ebe0c9] bg-white hover:bg-[#f8f4ec]"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] ${
                        checked
                          ? "border-[#414c3c] bg-[#414c3c] text-white"
                          : "border-[#d6cfc0] bg-white"
                      }`}
                    >
                      {checked ? "✓" : ""}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium text-[#1a1818]">{m.name}</p>
                      <p className="text-[10.5px] text-[#7b7b7b]">
                        {alreadyOnDay ? "Already on this day" : m.sub}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
              <div className="w-40">
                <label htmlFor="am-day-limit" className="block text-[11px] text-[#7b7b7b]">
                  Daily limit for this day
                </label>
                <input
                  id="am-day-limit"
                  type="text"
                  inputMode="numeric"
                  value={newMealDailyLimit}
                  onChange={(e) => setNewMealDailyLimit(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-1.5 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setAddMealTarget(null)}
                  className="rounded-full border border-[#414c3c]/60 bg-white px-5 py-2 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={selectedNewMeals.length === 0}
                  onClick={executeAddMealsToDay}
                  className="rounded-full bg-[#414c3c] px-5 py-2 text-[12px] font-medium text-white transition hover:bg-[#343d30] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Add {selectedNewMeals.length}{" "}
                  {selectedNewMeals.length === 1 ? "meal" : "meals"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
