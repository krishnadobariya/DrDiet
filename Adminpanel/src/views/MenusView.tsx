"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { FormModal } from "@/components/FormModal";
import { showAdminToast } from "@/components/AdminToast";
import { AdminErrorState } from "@/components/AdminErrorState";
import { useAdminShell } from "@/components/AdminOutletContext";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { MenusPageDataDto } from "@/services/menus.service";

function shiftDateString(dateStr: string, days: number): string {
  const [y = 2026, m = 1, d = 1] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

interface MenusViewProps {
  initialData: MenusPageDataDto;
}

export function MenusView({ initialData }: MenusViewProps) {
  const { selectedOutletId } = useAdminShell();
  const [data, setData] = useState<MenusPageDataDto>(initialData);
  const [weekStart, setWeekStart] = useState<string>(initialData.weekStartIst);
  const [viewMode, setViewMode] = useState<"Weekly" | "Daily">("Weekly");
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Schedule config inputs
  const [bfastDispatch, setBfastDispatch] = useState(initialData.scheduleSettings.breakfastDispatch);
  const [bfastWindow, setBfastWindow] = useState(initialData.scheduleSettings.breakfastWindow);
  const [lunchDispatch, setLunchDispatch] = useState(initialData.scheduleSettings.lunchDispatch);
  const [lunchWindow, setLunchWindow] = useState(initialData.scheduleSettings.lunchWindow);
  const [cutoffText, setCutoffText] = useState(initialData.scheduleSettings.cutoffText);
  const [deliveryWeekdays, setDeliveryWeekdays] = useState(
    initialData.scheduleSettings.deliveryWeekdays,
  );

  // Modals
  const [addMealTarget, setAddMealTarget] = useState<{
    serviceDate: string;
    dayLabel: string;
    slot: "breakfast" | "lunch" | "dinner";
  } | null>(null);
  const [selectedMealIdToAdd, setSelectedMealIdToAdd] = useState(
    initialData.activeMeals[0]?.id ?? "",
  );

  const [addZoneOpen, setAddZoneOpen] = useState(false);
  const [newZoneArea, setNewZoneArea] = useState("");
  const [newZonePin, setNewZonePin] = useState("");

  const [unavailDate, setUnavailDate] = useState(initialData.days[0]?.serviceDate ?? "");
  const [unavailMealId, setUnavailMealId] = useState(initialData.activeMeals[0]?.id ?? "");
  const [unavailReason, setUnavailReason] = useState("");

  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const isFirstRender = useRef(true);

  const fetchMenus = useCallback(
    async (targetWeek: string, outletId: string, showSpinner = false) => {
      if (showSpinner) setLoading(true);
      try {
        const params = new URLSearchParams();
        if (targetWeek) params.set("weekStart", targetWeek);
        if (outletId && outletId !== "all") params.set("outletId", outletId);
        const res = await fetch(`/api/menus?${params.toString()}`, { cache: "no-store" });
        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error ?? "Failed to load menus");
        }
        const json = (await res.json()) as MenusPageDataDto;
        setData(json);
        setBfastDispatch(json.scheduleSettings.breakfastDispatch);
        setBfastWindow(json.scheduleSettings.breakfastWindow);
        setLunchDispatch(json.scheduleSettings.lunchDispatch);
        setLunchWindow(json.scheduleSettings.lunchWindow);
        setCutoffText(json.scheduleSettings.cutoffText);
        setDeliveryWeekdays(json.scheduleSettings.deliveryWeekdays);
        setUnavailDate((prev) =>
          json.days.some((d) => d.serviceDate === prev)
            ? prev
            : (json.days[0]?.serviceDate ?? ""),
        );
        setLoadError(null);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : "Failed to load menus");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      if (selectedOutletId === "all") return;
    }
    void fetchMenus(weekStart, selectedOutletId, true);
  }, [weekStart, selectedOutletId, fetchMenus]);

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null =
      null;
    try {
      const supabase = createSupabaseBrowserClient();
      const handleRealtime = () => {
        void fetchMenus(weekStart, selectedOutletId, false);
      };
      channel = supabase
        .channel("admin-menus-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "menu_schedules" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "service_zones" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "meal_availability" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "dispatch_schedules" }, handleRealtime)
        .subscribe();
    } catch {
      // Ignore realtime init errors
    }
    return () => {
      if (channel) {
        try {
          const supabase = createSupabaseBrowserClient();
          void supabase.removeChannel(channel);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [weekStart, selectedOutletId, fetchMenus]);

  const targetOutletId =
    selectedOutletId !== "all" ? selectedOutletId : (data.effectiveOutletId ?? "");

  const postMenuAction = async (payload: Record<string, unknown>, successTitle: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/menus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Menu action failed");
      showAdminToast(successTitle, "Synced with Supabase.");
      await fetchMenus(weekStart, selectedOutletId, false);
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Action failed", "error");
    } finally {
      setBusy(false);
    }
  };

  if (loadError && data.days.length === 0) {
    return (
      <AdminErrorState
        title="Unable to load menus"
        description={loadError}
        onRetry={() => void fetchMenus(weekStart, selectedOutletId, true)}
      />
    );
  }

  const visibleDays =
    viewMode === "Weekly" ? data.days : [data.days[selectedDayIdx] ?? data.days[0]!].filter(Boolean);

  return (
    <div className="w-full space-y-3.5">
      {loadError ? (
        <div className="rounded-[12px] border border-[#fecaca] bg-[#fef2f2] px-4 py-2 text-[12px] text-[#b91c1c]">
          {loadError}
        </div>
      ) : null}

      {/* Top Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-full border border-[#ebe0c9] bg-white p-1">
            {(["Weekly", "Daily"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`cursor-pointer rounded-full px-3.5 py-1 text-[11.5px] font-medium transition ${
                  viewMode === mode
                    ? "bg-[#414c3c] text-white"
                    : "text-[#5a6554] hover:bg-[#f8f4ec]"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 rounded-full border border-[#ebe0c9] bg-white px-2 py-1">
            <button
              type="button"
              aria-label="Previous week"
              onClick={() => setWeekStart((w) => shiftDateString(w, -7))}
              className="cursor-pointer rounded-full px-2 py-0.5 text-[12px] text-[#5a6554] hover:bg-[#f8f4ec]"
            >
              ‹
            </button>
            <span className="px-1 text-[12px] font-medium text-[#1a1818]">
              {data.weekRangeLabel}
            </span>
            <button
              type="button"
              aria-label="Next week"
              onClick={() => setWeekStart((w) => shiftDateString(w, 7))}
              className="cursor-pointer rounded-full px-2 py-0.5 text-[12px] text-[#5a6554] hover:bg-[#f8f4ec]"
            >
              ›
            </button>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-[11px] font-medium ${
              data.isWeekPublished
                ? "bg-[#dcfce7] text-[#15803d]"
                : "bg-[#fef3c7] text-[#b45309]"
            }`}
          >
            {data.isWeekPublished ? "Published" : "Draft"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void postMenuAction(
                {
                  action: "copy_last_week",
                  outletId: selectedOutletId !== "all" ? selectedOutletId : null,
                  weekStartIst: data.weekStartIst,
                },
                "Copied last week's menu",
              )
            }
            className="cursor-pointer rounded-full border border-[#d6cfc0] bg-white px-4 py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:opacity-50"
          >
            Copy last week
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setPublishConfirmOpen(true)}
            className="cursor-pointer rounded-full bg-[#414c3c] px-4 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#343d30] disabled:opacity-50"
          >
            Publish menu
          </button>
        </div>
      </div>

      {viewMode === "Daily" ? (
        <div className="flex flex-wrap gap-1.5">
          {data.days.map((d, idx) => (
            <button
              key={d.serviceDate}
              type="button"
              onClick={() => setSelectedDayIdx(idx)}
              className={`cursor-pointer rounded-full px-3.5 py-1 text-[11.5px] font-medium transition ${
                selectedDayIdx === idx
                  ? "bg-[#e2e573] text-[#1a1818]"
                  : "border border-[#ebe0c9] bg-white text-[#5a6554]"
              }`}
            >
              {d.dayLabel}
            </button>
          ))}
        </div>
      ) : null}

      {/* Weekly / Daily Calendar Grid */}
      <div
        className={`grid gap-3 transition-opacity ${
          viewMode === "Weekly" ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-5" : "grid-cols-1"
        } ${loading ? "opacity-60" : "opacity-100"}`}
      >
        {visibleDays.map((day) => (
          <div key={day.serviceDate} className="space-y-2.5">
            <p className="text-center text-[12px] font-medium text-[#1a1818]">{day.dayLabel}</p>

            {/* Breakfast Card */}
            <div className="rounded-[16px] border border-[#ebe0c9] bg-white p-3">
              <p className="mb-2 text-[10.5px] font-medium text-[#8d887e] uppercase">Breakfast</p>
              <div className="space-y-1.5">
                {day.breakfast.map((meal) => (
                  <div
                    key={meal.scheduleId}
                    className={`group flex items-start justify-between gap-2 rounded-xl px-3 py-2 ${
                      meal.unavailableReason ? "bg-[#fef2f2]" : "bg-[#f8f4ec]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`truncate text-[12px] font-medium ${
                          meal.unavailableReason ? "text-[#dc2626]" : "text-[#1a1818]"
                        }`}
                      >
                        {meal.name}
                      </p>
                      <p
                        className={`text-[10.5px] ${
                          meal.unavailableReason ? "text-[#dc2626]" : "text-[#7b7b7b]"
                        }`}
                      >
                        {meal.unavailableReason ?? `Limit ${meal.limit}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${meal.name}`}
                      onClick={() =>
                        void postMenuAction(
                          { action: "remove_meal", scheduleId: meal.scheduleId },
                          `Removed ${meal.name}`,
                        )
                      }
                      className="cursor-pointer text-[11px] text-[#8d887e] opacity-0 transition group-hover:opacity-100 hover:text-[#dc2626]"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setAddMealTarget({
                      serviceDate: day.serviceDate,
                      dayLabel: day.dayLabel,
                      slot: "breakfast",
                    })
                  }
                  className="w-full cursor-pointer pt-1 text-left text-[11.5px] font-medium text-[#5a6554] hover:text-[#1a1818]"
                >
                  + Add meal
                </button>
              </div>
            </div>

            {/* Lunch Card */}
            <div className="rounded-[16px] border border-[#ebe0c9] bg-white p-3">
              <p className="mb-2 text-[10.5px] font-medium text-[#8d887e] uppercase">Lunch</p>
              <div className="space-y-1.5">
                {day.lunch.map((meal) => (
                  <div
                    key={meal.scheduleId}
                    className={`group flex items-start justify-between gap-2 rounded-xl px-3 py-2 ${
                      meal.unavailableReason ? "bg-[#fef2f2]" : "bg-[#f8f4ec]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`truncate text-[12px] font-medium ${
                          meal.unavailableReason ? "text-[#dc2626]" : "text-[#1a1818]"
                        }`}
                      >
                        {meal.name}
                      </p>
                      <p
                        className={`text-[10.5px] ${
                          meal.unavailableReason ? "text-[#dc2626]" : "text-[#7b7b7b]"
                        }`}
                      >
                        {meal.unavailableReason ?? `Limit ${meal.limit}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${meal.name}`}
                      onClick={() =>
                        void postMenuAction(
                          { action: "remove_meal", scheduleId: meal.scheduleId },
                          `Removed ${meal.name}`,
                        )
                      }
                      className="cursor-pointer text-[11px] text-[#8d887e] opacity-0 transition group-hover:opacity-100 hover:text-[#dc2626]"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setAddMealTarget({
                      serviceDate: day.serviceDate,
                      dayLabel: day.dayLabel,
                      slot: "lunch",
                    })
                  }
                  className="w-full cursor-pointer pt-1 text-left text-[11.5px] font-medium text-[#5a6554] hover:text-[#1a1818]"
                >
                  + Add meal
                </button>
              </div>
            </div>

            {/* Dinner Card */}
            <div className="rounded-[16px] border border-[#ebe0c9] bg-white p-3">
              <p className="mb-2 text-[10.5px] font-medium text-[#8d887e] uppercase">Dinner</p>
              <div className="space-y-1.5">
                {day.dinner.map((meal) => (
                  <div
                    key={meal.scheduleId}
                    className={`group flex items-start justify-between gap-2 rounded-xl px-3 py-2 ${
                      meal.unavailableReason ? "bg-[#fef2f2]" : "bg-[#f8f4ec]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`truncate text-[12px] font-medium ${
                          meal.unavailableReason ? "text-[#dc2626]" : "text-[#1a1818]"
                        }`}
                      >
                        {meal.name}
                      </p>
                      <p
                        className={`text-[10.5px] ${
                          meal.unavailableReason ? "text-[#dc2626]" : "text-[#7b7b7b]"
                        }`}
                      >
                        {meal.unavailableReason ?? `Limit ${meal.limit}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${meal.name}`}
                      onClick={() =>
                        void postMenuAction(
                          { action: "remove_meal", scheduleId: meal.scheduleId },
                          `Removed ${meal.name}`,
                        )
                      }
                      className="cursor-pointer text-[11px] text-[#8d887e] opacity-0 transition group-hover:opacity-100 hover:text-[#dc2626]"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setAddMealTarget({
                      serviceDate: day.serviceDate,
                      dayLabel: day.dayLabel,
                      slot: "dinner",
                    })
                  }
                  className="w-full cursor-pointer pt-1 text-left text-[11.5px] font-medium text-[#5a6554] hover:text-[#1a1818]"
                >
                  + Add meal
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom 3-Column Section */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        {/* 1. Dispatch and cut-off */}
        <section className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white p-4">
          <div className="space-y-2.5">
            <h2 className="text-[14px] font-semibold text-[#1a1818]">Dispatch and cut-off</h2>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Breakfast dispatch</label>
                <input
                  type="time"
                  value={bfastDispatch}
                  onChange={(e) => setBfastDispatch(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Breakfast window</label>
                <input
                  type="text"
                  value={bfastWindow}
                  onChange={(e) => setBfastWindow(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Lunch dispatch</label>
                <input
                  type="time"
                  value={lunchDispatch}
                  onChange={(e) => setLunchDispatch(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Lunch window</label>
                <input
                  type="text"
                  value={lunchWindow}
                  onChange={(e) => setLunchWindow(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10.5px] text-[#7b7b7b]">Change and cancel cut-off</label>
              <input
                type="text"
                value={cutoffText}
                onChange={(e) => setCutoffText(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818]"
              />
            </div>

            <div>
              <label className="block text-[10.5px] text-[#7b7b7b]">Delivery weekdays</label>
              <input
                type="text"
                value={deliveryWeekdays}
                onChange={(e) => setDeliveryWeekdays(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px] text-[#1a1818]"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={busy || !targetOutletId}
            onClick={() =>
              void postMenuAction(
                {
                  action: "save_schedule",
                  outletId: targetOutletId,
                  breakfastDispatch: bfastDispatch,
                  lunchDispatch,
                  breakfastWindow: bfastWindow,
                  lunchWindow,
                  cutoffText,
                  deliveryWeekdays,
                },
                "Schedule saved",
              )
            }
            className="mt-3 w-full cursor-pointer rounded-full border border-[#414c3c] bg-white py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:opacity-50"
          >
            Save schedule
          </button>
        </section>

        {/* 2. Delivery zones */}
        <section className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white p-4">
          <div>
            <h2 className="text-[14px] font-semibold text-[#1a1818]">Delivery zones</h2>
            <ul className="mt-2.5 divide-y divide-[#ebe0c9]/70 text-[12px]">
              {data.zones.length === 0 ? (
                <li className="py-4 text-center text-[#7b7b7b]">No service zones configured yet.</li>
              ) : (
                data.zones.map((z) => (
                  <li key={z.id} className="flex items-center justify-between py-2">
                    <span className="font-medium text-[#1a1818]">{z.area}</span>
                    <div className="flex items-center gap-2.5">
                      <span className="text-[#7b7b7b] tabular-nums">{z.pincode}</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void postMenuAction(
                            {
                              action: "toggle_zone",
                              zoneId: z.id,
                              isServiceable: !z.active,
                            },
                            `${z.area} ${!z.active ? "activated" : "paused"}`,
                          )
                        }
                        className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${
                          z.active
                            ? "bg-[#dcfce7] text-[#15803d]"
                            : "bg-[#fef3c7] text-[#b45309]"
                        }`}
                      >
                        {z.active ? "Active" : "Paused"}
                      </button>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => setAddZoneOpen(true)}
            className="mt-3 w-full cursor-pointer rounded-full border border-[#414c3c] bg-white py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            + Add PIN code
          </button>
        </section>

        {/* 3. Unavailable dates and stock */}
        <section className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white p-4">
          <div className="space-y-2.5">
            <h2 className="text-[14px] font-semibold text-[#1a1818]">Unavailable dates and stock</h2>

            {data.unavailableItems.length === 0 ? (
              <p className="text-[11.5px] text-[#7b7b7b]">No unavailable meals marked this week.</p>
            ) : (
              <div className="space-y-1.5">
                {data.unavailableItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#fef2f2] px-3 py-2"
                  >
                    <div>
                      <p className="text-[12px] font-medium text-[#dc2626]">{item.mealName}</p>
                      <p className="text-[10.5px] text-[#7b7b7b]">
                        {item.dateLabel} · Hidden from swaps
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void postMenuAction(
                          { action: "restore_availability", availabilityId: item.id },
                          `Restored ${item.mealName}`,
                        )
                      }
                      className="cursor-pointer rounded-full border border-[#dc2626]/40 bg-white px-2.5 py-0.5 text-[10.5px] font-medium text-[#dc2626]"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Date</label>
                <LuxurySelect
                  value={unavailDate}
                  onChange={(e) => setUnavailDate(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[11.5px]"
                >
                  {data.days.map((d) => (
                    <option key={d.serviceDate} value={d.serviceDate}>
                      {d.dayLabel}
                    </option>
                  ))}
                </LuxurySelect>
              </div>
              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Meal</label>
                <LuxurySelect
                  value={unavailMealId}
                  onChange={(e) => setUnavailMealId(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2 py-1 text-[11.5px]"
                >
                  {data.activeMeals.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </LuxurySelect>
              </div>
            </div>

            <div>
              <label className="block text-[10.5px] text-[#7b7b7b]">Reason</label>
              <input
                type="text"
                value={unavailReason}
                onChange={(e) => setUnavailReason(e.target.value)}
                placeholder="Add a reason"
                className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[12px]"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={busy || !targetOutletId || !unavailMealId || !unavailDate}
            onClick={() => {
              if (!unavailReason.trim()) {
                showAdminToast("Reason is required", "error");
                return;
              }
              void postMenuAction(
                {
                  action: "mark_unavailable",
                  outletId: targetOutletId,
                  mealId: unavailMealId,
                  serviceDate: unavailDate,
                  reason: unavailReason.trim(),
                },
                "Marked meal unavailable",
              ).then(() => setUnavailReason(""));
            }}
            className="mt-3 w-full cursor-pointer rounded-full border border-[#414c3c] bg-white py-1.5 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec] disabled:opacity-50"
          >
            Mark unavailable
          </button>
        </section>
      </div>

      {/* Add Meal to Schedule Modal */}
      <FormModal
        open={Boolean(addMealTarget)}
        title={
          addMealTarget
            ? `Add ${addMealTarget.slot} meal · ${addMealTarget.dayLabel}`
            : "Add meal"
        }
        submitLabel={busy ? "Adding..." : "Add to menu"}
        onCancel={() => setAddMealTarget(null)}
        onSubmit={(e) => {
          e.preventDefault();
          if (!addMealTarget || !selectedMealIdToAdd || !targetOutletId) return;
          void postMenuAction(
            {
              action: "add_meal",
              outletId: targetOutletId,
              serviceDate: addMealTarget.serviceDate,
              mealSlot: addMealTarget.slot,
              mealId: selectedMealIdToAdd,
              isPublished: data.isWeekPublished,
            },
            "Meal added to menu",
          ).then(() => setAddMealTarget(null));
        }}
      >
        <div>
          <label className="block text-[11.5px] font-medium text-[#1a1818]">Select meal</label>
          <LuxurySelect
            value={selectedMealIdToAdd}
            onChange={(e) => setSelectedMealIdToAdd(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
          >
            {data.activeMeals.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </LuxurySelect>
        </div>
      </FormModal>

      {/* Add PIN Code Modal */}
      <FormModal
        open={addZoneOpen}
        title="Add delivery PIN code"
        submitLabel={busy ? "Adding..." : "Add PIN code"}
        onCancel={() => {
          setAddZoneOpen(false);
          setNewZoneArea("");
          setNewZonePin("");
        }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!targetOutletId) return;
          void postMenuAction(
            {
              action: "add_zone",
              outletId: targetOutletId,
              locality: newZoneArea,
              pinCode: newZonePin,
            },
            "Delivery zone added",
          ).then(() => {
            setAddZoneOpen(false);
            setNewZoneArea("");
            setNewZonePin("");
          });
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-[11.5px] font-medium text-[#1a1818]">Area / Locality</label>
            <input
              type="text"
              required
              value={newZoneArea}
              onChange={(e) => setNewZoneArea(e.target.value)}
              placeholder="e.g. Indiranagar"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
            />
          </div>
          <div>
            <label className="block text-[11.5px] font-medium text-[#1a1818]">6-digit PIN code</label>
            <input
              type="text"
              required
              maxLength={6}
              value={newZonePin}
              onChange={(e) => setNewZonePin(e.target.value)}
              placeholder="e.g. 560038"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
            />
          </div>
        </div>
      </FormModal>

      {/* Confirm Publish Week */}
      <ConfirmModal
        open={publishConfirmOpen}
        title={`Publish menu for ${data.weekRangeLabel}?`}
        description="Customers will see these scheduled meals for selection and swaps."
        cancelLabel="Cancel"
        confirmLabel={busy ? "Publishing..." : "Publish menu"}
        variant="primary"
        onCancel={() => setPublishConfirmOpen(false)}
        onConfirm={() => {
          void postMenuAction(
            {
              action: "publish_week",
              outletId: selectedOutletId !== "all" ? selectedOutletId : null,
              weekStartIst: data.weekStartIst,
              weekEndIst: data.weekEndIst,
            },
            "Weekly menu published",
          ).then(() => setPublishConfirmOpen(false));
        }}
      />
    </div>
  );
}
