"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { MealSummary } from "@/models/meal.model";
import type { PriceQuoteResult } from "@/services/pricing.service";
import { formatPaiseInr } from "@/lib/money";
import { BlockedState, ErrorState } from "@/components/StateBlocks";

interface PlanBuilderViewProps {
  goals: Array<{ id: string; slug: string; name: string }>;
  diets: Array<{ id: string; slug: string; name: string }>;
  allergens: Array<{ id: string; code: string; name: string }>;
  cuisines: Array<{ id: string; slug: string; name: string }>;
  ingredients: Array<{ id: string; name: string }>;
  meals: MealSummary[];
  defaultStartDate: string;
  initialContact?: {
    isLoggedIn: boolean;
    phone: string;
    fullName: string;
    email: string;
  } | null;
}

const GOAL_IMAGE_BY_SLUG: Record<string, string> = {
  weight_loss: "/images/goal-lose-weight.png",
  muscle_building: "/images/goal-gain-muscles.png",
  general_fitness: "/images/goal-maintain-weight.png",
  weight_gain: "/images/goal-eat-healthy.png",
};

const GOAL_ORDER: Record<string, number> = {
  weight_loss: 0,
  muscle_building: 1,
  general_fitness: 2,
  weight_gain: 3,
};

const GOAL_META_BY_SLUG: Record<
  string,
  {
    badge: string;
    subtitle: string;
    defaultDiet: "balanced" | "low_carb" | "high_protein";
  }
> = {
  weight_loss: {
    badge: "350–450 kcal · Low Carb",
    subtitle: "Calorie-smart, high-satiety bowls",
    defaultDiet: "low_carb",
  },
  muscle_building: {
    badge: "450–580 kcal · High Protein",
    subtitle: "Extra lean protein for strength",
    defaultDiet: "high_protein",
  },
  general_fitness: {
    badge: "400–500 kcal · Balanced",
    subtitle: "Everyday clean macro balance",
    defaultDiet: "balanced",
  },
  weight_gain: {
    badge: "550–650 kcal · High Protein",
    subtitle: "Nutrient-dense surplus meals",
    defaultDiet: "high_protein",
  },
};

const CALORIE_TARGETS = [
  { id: "light", label: "Light", range: "350–450 kcal", desc: "Portion-controlled & lean" },
  { id: "standard", label: "Standard", range: "450–550 kcal", desc: "Everyday sustained energy" },
  { id: "heavy", label: "Heavy", range: "550–700 kcal", desc: "High-volume performance bowls" },
] as const;

const SLOT_STYLE_OPTIONS = ["Light", "Balanced", "Heavy", "Low Carb", "High Protein"] as const;

const DIET_STYLES = [
  {
    id: "balanced" as const,
    name: "Balanced",
    desc: "A perfect balance of protein, carbs, and healthy fats to fuel your body and keep you going strong.",
    calories: "400-500 Calories",
    protein: "20-25%",
    carbs: "40-50%",
    fat: "25-30%",
  },
  {
    id: "low_carb" as const,
    name: "Low Carb",
    desc: "Reduced carbohydrates with higher healthy fats and clean protein for steady energy.",
    calories: "350-450 Calories",
    protein: "30-35%",
    carbs: "15-20%",
    fat: "45-50%",
  },
  {
    id: "high_protein" as const,
    name: "High Protein",
    desc: "Extra lean protein in every bowl to support muscle recovery and strength goals.",
    calories: "450-580 Calories",
    protein: "35-45%",
    carbs: "35-40%",
    fat: "20-25%",
  },
];

const PROTEIN_OPTIONS = [
  { name: "Paneer", cropClass: "h-[182.78%] left-[-444.56%] top-[-38.95%] w-[548.34%]" },
  { name: "Eggs", cropClass: "h-[182.78%] left-[-0.92%] top-[-38.95%] w-[548.34%]" },
  { name: "Chicken", cropClass: "h-[182.78%] left-[-111.81%] top-[-38.7%] w-[548.34%]" },
  { name: "Fish", cropClass: "h-[182.78%] left-[-222.36%] top-[-38.95%] w-[548.34%]" },
  { name: "Tofu", cropClass: "h-[182.78%] left-[-332.43%] top-[-38.95%] w-[548.34%]" },
];

const CUISINE_ORDER: Record<string, number> = {
  indian: 0,
  north_indian: 0,
  mexican: 1,
  thai: 2,
  italian: 3,
  continental: 4,
  mediterranean: 5,
};

const CUISINE_DESCRIPTIONS: Record<string, { desc: string; image: string }> = {
  indian: { desc: "Dal Chilla, Poha, Paneer Tikka, Makhani, Palak", image: "/images/cuisine-indian.png" },
  north_indian: { desc: "Dal Chilla, Poha, Paneer Tikka, Makhani, Palak", image: "/images/cuisine-indian.png" },
  mexican: { desc: "Burrito Bowls, Burrito Wraps, Guacamole", image: "/images/cuisine-mexican.png" },
  asian: { desc: "Thai Green Curry, Stir-Fry Bowls", image: "/images/cuisine-thai.png" },
  thai: { desc: "Thai Green Curry", image: "/images/cuisine-thai.png" },
  italian: { desc: "Arrabbiata Pasta, Alfredo Pasta, Pesto Pasta", image: "/images/cuisine-italian.png" },
  continental: { desc: "Grilled Sandwiches, Omelettes, Burgers", image: "/images/cuisine-continental.png" },
  mediterranean: { desc: "Hummus Salad, Falafel, Tzatziki", image: "/images/cuisine-mediterranean.png" },
};

function OptionCheckCircle({ selected }: { selected: boolean }) {
  return (
    <span
      className={`inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full text-[10px] transition ${
        selected
          ? "bg-[#414c3c] text-white"
          : "border border-[#d8d3c8] bg-white text-transparent"
      }`}
    >
      ✓
    </span>
  );
}

const MEAL_SLOT_OPTIONS = [
  { id: "breakfast", label: "Breakfast", window: "6:00 AM – 9:00 AM" },
  { id: "lunch", label: "Lunch", window: "12:00 PM – 2:00 PM" },
  { id: "snack", label: "Evening Snacks", window: "4:00 PM – 6:00 PM" },
  { id: "dinner", label: "Dinner", window: "7:30 PM – 9:30 PM" },
];

const WEEKDAY_LABELS = [
  { id: 7, label: "S", name: "Sunday" },
  { id: 1, label: "M", name: "Monday" },
  { id: 2, label: "T", name: "Tuesday" },
  { id: 3, label: "W", name: "Wednesday" },
  { id: 4, label: "T", name: "Thursday" },
  { id: 5, label: "F", name: "Friday" },
  { id: 6, label: "S", name: "Saturday" },
];

const DURATION_OPTIONS = [
  { id: "weekly" as const, label: "Weekly", days: 5, rateInr: 260, saveLabel: null, isTrial: false },
  { id: "monthly" as const, label: "Monthly", days: 22, rateInr: 240, saveLabel: "Save ₹440", isTrial: false },
  { id: "quarterly" as const, label: "Quarterly", days: 66, rateInr: 220, saveLabel: "Save ₹2,640", isTrial: false },
  { id: "yearly" as const, label: "Yearly", days: 264, rateInr: 200, saveLabel: "Save ₹15,840", isTrial: false },
  { id: "trial" as const, label: "Trial meal", days: 1, rateInr: 99, saveLabel: null, isTrial: true },
];

const CITY_OPTIONS = ["Bangalore", "Mumbai", "Delhi NCR", "Hyderabad", "Pune"];

const ADDRESS_LABELS = ["Home", "Work", "Other"] as const;

const DELIVERY_INSTRUCTIONS = [
  "Don't ring the bell",
  "Leave at the Door",
  "Leave at the guard",
] as const;

function formatDisplayDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function PlanBuilderView({
  goals,
  diets,
  allergens,
  cuisines,
  ingredients,
  meals,
  defaultStartDate,
  initialContact = null,
}: PlanBuilderViewProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [planMode, setPlanMode] = useState<"goal" | "byop">("goal");
  const [goalId, setGoalId] = useState(goals[0]?.id ?? "");
  const [selectedGoalLabel, setSelectedGoalLabel] = useState("Gain Muscles");
  const [selectedGoalSlug, setSelectedGoalSlug] = useState<string>("muscle_building");
  const [byopCalorieTarget, setByopCalorieTarget] = useState<"light" | "standard" | "heavy">("standard");
  const [slotStyles, setSlotStyles] = useState<Record<string, string>>({
    breakfast: "Low Carb",
    lunch: "Heavy",
    snack: "Light",
    dinner: "Light",
  });

  // Customize Your Plan (Screen 2)
  const [dietStyle, setDietStyle] = useState<"balanced" | "low_carb" | "high_protein">("balanced");
  const [dietaryPreferenceId, setDietaryPreferenceId] = useState(diets[0]?.id ?? "");
  const [selectedAllergenIds, setSelectedAllergenIds] = useState<string[]>([]);
  const [selectedProteins, setSelectedProteins] = useState<string[]>(["Paneer", "Eggs"]);
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>(
    cuisines.slice(0, 2).map((c) => c.slug)
  );
  const [dislikedIngredients, setDislikedIngredients] = useState<string[]>([]);
  const [showDislikesPicker, setShowDislikesPicker] = useState(false);
  const [mealSlots, setMealSlots] = useState<string[]>(["breakfast", "lunch"]);
  const [serveQuantity, setServeQuantity] = useState<1 | 2 | 3>(1);
  const [spiceLevel, setSpiceLevel] = useState<"mild" | "medium" | "spicy">("medium");
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Delivery & Price Quote (Screen 3)
  const [contactPhone, setContactPhone] = useState(initialContact?.phone ?? "");
  const [contactOtpSent, setContactOtpSent] = useState(false);
  const [contactOtp, setContactOtp] = useState("");
  const [contactOtpCountdown, setContactOtpCountdown] = useState(0);
  const [contactVerified, setContactVerified] = useState(Boolean(initialContact?.isLoggedIn));
  const [contactOtpError, setContactOtpError] = useState<string | null>(null);
  const [contactSendingOtp, setContactSendingOtp] = useState(false);
  const [contactVerifyingOtp, setContactVerifyingOtp] = useState(false);
  const [contactName, setContactName] = useState(initialContact?.fullName ?? "");
  const [contactEmail, setContactEmail] = useState(initialContact?.email ?? "");
  const [selectedDuration, setSelectedDuration] = useState<(typeof DURATION_OPTIONS)[number]["id"]>("monthly");
  const [deliveryDaysCount, setDeliveryDaysCount] = useState(22);
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [addressLabel, setAddressLabel] = useState<(typeof ADDRESS_LABELS)[number]>("Home");
  const [city, setCity] = useState("Bangalore");
  const [pinCode, setPinCode] = useState("");
  const [fullAddress, setFullAddress] = useState("");
  const [deliveryInstruction, setDeliveryInstruction] =
    useState<(typeof DELIVERY_INSTRUCTIONS)[number]>("Don't ring the bell");
  const [deliveryPreference, setDeliveryPreference] = useState<"separate" | "consolidated">("separate");
  const [couponCode, setCouponCode] = useState("");
  const [quote, setQuote] = useState<PriceQuoteResult | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeDuration =
    DURATION_OPTIONS.find((d) => d.id === selectedDuration) ?? DURATION_OPTIONS[1]!;
  const mealsPerDayCount = Math.max(1, mealSlots.length) * serveQuantity;
  const estimatedMeals = activeDuration.isTrial ? 1 : activeDuration.days * mealsPerDayCount;
  const estimatedTotalInr = activeDuration.isTrial
    ? 99
    : estimatedMeals * activeDuration.rateInr;

  const activeDietInfo = DIET_STYLES.find((d) => d.id === dietStyle) ?? DIET_STYLES[0]!;

  function handleSelectGoalCard(slug: string, title: string) {
    const matched = goals.find((g) => g.slug === slug) ?? goals[0];
    if (matched) setGoalId(matched.id);
    setPlanMode("goal");
    setSelectedGoalSlug(slug);
    setSelectedGoalLabel(title);
    const meta = GOAL_META_BY_SLUG[slug];
    if (meta) setDietStyle(meta.defaultDiet);
    setStep(2);
  }

  function handleBuildOwnPlan() {
    setPlanMode("byop");
    setSelectedGoalLabel("Build Your Own Plan");
    setStep(2);
  }

  useEffect(() => {
    if (!contactOtpSent || contactVerified || contactOtpCountdown <= 0) return;
    const timer = setTimeout(() => setContactOtpCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [contactOtpSent, contactVerified, contactOtpCountdown]);

  async function handleContactSendOtp() {
    const cleanPhone = contactPhone.replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      setContactOtpError("Please enter a valid 10-digit mobile number.");
      return;
    }
    setContactSendingOtp(true);
    setContactOtpError(null);
    try {
      const res = await fetch("/api/auth/mobile/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone }),
      });
      const json = await res.json();
      if (!res.ok) {
        setContactOtpError(json.error?.message ?? "Could not send OTP.");
        return;
      }
      setContactOtpSent(true);
      setContactOtp("");
      setContactOtpCountdown(30);
    } catch {
      setContactOtpError("Network error. Please try again.");
    } finally {
      setContactSendingOtp(false);
    }
  }

  async function handleContactVerifyOtp(code: string) {
    const cleanPhone = contactPhone.replace(/\D/g, "");
    setContactVerifyingOtp(true);
    setContactOtpError(null);
    try {
      const res = await fetch("/api/auth/mobile/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone, token: code }),
      });
      const json = await res.json();
      if (!res.ok) {
        setContactOtpError(json.error?.message ?? "Incorrect OTP. Please try 111111.");
        return;
      }
      setContactVerified(true);
      setContactOtpError(null);
    } catch {
      setContactOtpError("Network error. Please try again.");
    } finally {
      setContactVerifyingOtp(false);
    }
  }

  function toggleItem(list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>, value: string) {
    setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  }

  function toggleWeekday(day: number) {
    setWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  }

  async function handleSaveCustomizeAndContinue() {
    setSavingPrefs(true);
    setError(null);
    try {
      await fetch("/api/plans/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId: goalId || null,
          dietStyle,
          dietaryPreferenceId: dietaryPreferenceId || null,
          allergenIds: selectedAllergenIds,
          proteins: selectedProteins,
          cuisines: selectedCuisines,
          dislikedIngredients,
          mealSlots: mealSlots.length > 0 ? mealSlots : ["lunch"],
          serveQuantity,
          spiceLevel,
        }),
      });
      setStep(3);
    } catch {
      setError("Could not save preferences. Please try again.");
    } finally {
      setSavingPrefs(false);
    }
  }

  async function fetchServerQuote() {
    setLoadingQuote(true);
    setError(null);
    setQuote(null);

    try {
      const res = await fetch("/api/plans/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate,
          deliveryDaysCount,
          mealsPerDay: Math.max(1, mealSlots.length) * serveQuantity,
          weekdays,
          pinCode,
          couponCode: couponCode.trim() || undefined,
          deliveryPreference,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Could not calculate price.");
        return;
      }
      setQuote(json.data);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoadingQuote(false);
    }
  }

  async function handleDeliveryContinue() {
    if (pinCode.trim().length === 6 && !quote) {
      await fetchServerQuote();
    }
    if (pinCode.trim().length === 6 && fullAddress.trim().length >= 4) {
      const cleanPhone = contactPhone.replace(/\D/g, "");
      await fetch("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: addressLabel,
          recipientName: `${addressLabel} Recipient`,
          phone: cleanPhone.length >= 10 ? cleanPhone : "9999999999",
          line1: fullAddress.trim(),
          locality: city,
          city,
          state: city === "Bangalore" ? "Karnataka" : city,
          pinCode: pinCode.trim(),
          instructions: deliveryInstruction,
          isDefault: true,
        }),
      }).catch(() => {});
    }
    setStep(4);
  }

  return (
    <main className="min-h-[calc(100vh-108px)] bg-[#f8f4ec] px-4 pt-6 pb-16 sm:px-6 sm:pt-[48px] sm:pb-[96px]">
      {/* SCREEN 1: What's Your Goal? (Figma 1696:154650) */}
      {step === 1 ? (
        <div className="mx-auto max-w-[1056px] space-y-[16px]">
          <h1 className="text-[24px] leading-[32px] font-medium text-[#414c3c] sm:text-[28px] sm:leading-[36px]">
            What&apos;s Your Goal?
          </h1>

          {goals.length === 0 ? (
            <ErrorState message="No health goals found in the database yet." />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-[16px] lg:grid-cols-4">
              {[...goals]
                .sort((a, b) => (GOAL_ORDER[a.slug] ?? 99) - (GOAL_ORDER[b.slug] ?? 99))
                .map((g) => {
                  const meta = GOAL_META_BY_SLUG[g.slug];
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => handleSelectGoalCard(g.slug, g.name)}
                      className="group flex cursor-pointer flex-col gap-[10px] rounded-[14px] border border-[#ebe0c9] bg-white p-[12px] text-left transition hover:border-[#414c3c] hover:shadow-md"
                    >
                      <div className="relative aspect-square w-full overflow-hidden rounded-[10px] bg-[#f8f4ec]">
                        <Image
                          src={GOAL_IMAGE_BY_SLUG[g.slug] ?? "/images/goal-eat-healthy.png"}
                          alt={g.name}
                          fill
                          unoptimized
                          className="object-cover transition duration-300 group-hover:scale-105"
                        />
                        {meta ? (
                          <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-medium text-[#414c3c] shadow-xs backdrop-blur-xs">
                            {meta.badge}
                          </span>
                        ) : null}
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex w-full items-center justify-between text-[#414c3c]">
                          <span className="text-[15px] leading-[22px] font-semibold sm:text-[16px] sm:leading-[24px]">
                            {g.name}
                          </span>
                          <span className="text-[18px] leading-none transition-transform group-hover:translate-x-1">
                            →
                          </span>
                        </div>
                        {meta ? (
                          <p className="text-[12px] leading-[17px] text-[#7b7b7b]">
                            {meta.subtitle}
                          </p>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
            </div>
          )}

          <div className="pt-[4px] text-center text-[18px] leading-[26px] font-normal text-[#414c3c]">
            or
          </div>

          <button
            type="button"
            onClick={handleBuildOwnPlan}
            style={{
              backgroundImage:
                "radial-gradient(ellipse at 103% 150%, #a6be9c 0%, #8da184 25%, #74856c 50%, #5a6854 75%, #414c3c 100%)",
            }}
            className="group relative flex min-h-[260px] w-full cursor-pointer flex-col items-start justify-between overflow-hidden rounded-[18px] px-[20px] py-[22px] text-left text-white shadow-sm transition hover:brightness-105 sm:h-[188px] sm:min-h-0 sm:flex-row sm:items-center sm:px-[39px] sm:py-[30px]"
          >
            <div className="relative z-10 flex max-w-full flex-col gap-[12px] sm:max-w-[520px]">
              <h2 className="pr-8 text-[24px] leading-[30px] font-medium text-white sm:pr-0 sm:text-[32px] sm:leading-[40px]">
                Build Your Own Plan
              </h2>
              <div className="text-[13px] leading-[20px] font-medium tracking-[0.15px] sm:text-[16px] sm:leading-[24px]">
                <p className="text-white">
                  Heavy lunch? Light dinner? Low-carb breakfast?
                </p>
                <p className="text-[#e2e573]">Your day decides your plan.</p>
              </div>
              <div className="flex max-w-[58%] flex-col items-start gap-[10px] pt-[4px] text-[12px] leading-[17px] font-medium text-white sm:max-w-none sm:flex-row sm:flex-wrap sm:items-center sm:gap-[12px] sm:pt-[2px] sm:text-[14px] sm:leading-[20px]">
                <span className="inline-flex items-center gap-[8px]">
                  <span className="inline-flex h-[25px] w-[25px] shrink-0 items-center justify-center rounded-full bg-[#f8f4ec] text-[12px] text-[#414c3c]">
                    ◎
                  </span>
                  Custom meal size, types &amp; calories
                </span>
                <span className="inline-flex items-center gap-[8px]">
                  <span className="inline-flex h-[25px] w-[25px] shrink-0 items-center justify-center rounded-full bg-[#f8f4ec] text-[12px] text-[#414c3c]">
                    👥
                  </span>
                  Solo or shared plans
                </span>
              </div>
            </div>

            <div className="pointer-events-none absolute -right-8 -bottom-10 h-[195px] w-[195px] shrink-0 sm:relative sm:right-auto sm:bottom-auto sm:mt-0 sm:h-full sm:w-[420px]">
              <Image
                src="/images/byop-bowl.png"
                alt="Build your own healthy bowl"
                width={480}
                height={480}
                unoptimized
                className="h-full w-full object-cover sm:absolute sm:top-[-73px] sm:right-[-20px] sm:h-[420px] sm:w-[420px]"
              />
            </div>

            <span className="absolute top-[22px] right-[20px] z-10 text-[22px] leading-none text-white transition-transform group-hover:translate-x-1 sm:top-[30px] sm:right-[32px]">
              →
            </span>
          </button>
        </div>
      ) : null}

      {/* SCREEN 2: Customize Your Plan (Figma 1696:154718) */}
      {step === 2 ? (
        <div className="mx-auto max-w-[660px] space-y-[16px] pb-24">
          {/* Top 3-segment Progress Bar */}
          <div className="grid grid-cols-3 gap-2">
            <div className="h-[3px] rounded-full bg-[#414c3c]" />
            <div className="h-[3px] rounded-full bg-[#e6dfd1]" />
            <div className="h-[3px] rounded-full bg-[#e6dfd1]" />
          </div>

          <div>
            <h1 className="text-[24px] leading-[32px] font-medium text-[#414c3c] sm:text-[28px] sm:leading-[36px]">
              {planMode === "byop"
                ? "Build Your Own Plan"
                : `Customize Your ${selectedGoalLabel} Plan`}
            </h1>
            <p className="mt-1 text-[13px] text-[#7b7b7b]">
              {planMode === "byop"
                ? "Customize each meal slot, portion size, calorie target & solo or shared servings."
                : GOAL_META_BY_SLUG[selectedGoalSlug]?.subtitle ??
                  "Tailored macros and meals matched to your health goal."}
            </p>
          </div>

          {/* Selected Goal / Mode Pill Bar */}
          <div className="flex items-center justify-between rounded-[12px] border border-[#ebe0c9] bg-white px-[16px] py-[12px] text-[15px]">
            <div className="flex items-center gap-2.5">
              <span className="rounded-full bg-[#414c3c] px-2.5 py-0.5 text-[11px] font-medium text-[#e2e573]">
                {planMode === "byop" ? "Custom" : "Goal Plan"}
              </span>
              <span className="font-medium text-[#414c3c]">{selectedGoalLabel}</span>
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="cursor-pointer text-[13px] font-medium text-[#414c3c] underline underline-offset-2"
            >
              Change
            </button>
          </div>

          {error ? <ErrorState message={error} /> : null}

          {planMode === "byop" ? (
            <>
              {/* BYOP Card A: Solo or Shared Plan */}
              <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
                <div className="flex items-center justify-between">
                  <h2 className="text-[20px] leading-[28px] font-medium text-[#414c3c] sm:text-[24px] sm:leading-[32px]">
                    Solo or Shared Plan
                  </h2>
                  <span className="text-[12px] font-medium text-[#5a6554]">
                    {serveQuantity} {serveQuantity === 1 ? "person" : "people"}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-[10px] sm:grid-cols-3">
                  {([
                    { qty: 1 as const, title: "Solo Plan", sub: "1 serve per meal" },
                    { qty: 2 as const, title: "Shared (2x)", sub: "2 serves per meal" },
                    { qty: 3 as const, title: "Family (3x)", sub: "3 serves per meal" },
                  ]).map((opt) => {
                    const selected = serveQuantity === opt.qty;
                    return (
                      <button
                        key={opt.qty}
                        type="button"
                        onClick={() => setServeQuantity(opt.qty)}
                        className={`flex cursor-pointer items-center justify-between rounded-[12px] border px-[12px] py-[10px] text-left transition ${
                          selected
                            ? "border-[#a4a8a2] bg-[#f2f5f1]"
                            : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                        }`}
                      >
                        <div>
                          <p className="text-[14px] font-semibold text-[#414c3c]">{opt.title}</p>
                          <p className="text-[11px] text-[#7b7b7b]">{opt.sub}</p>
                        </div>
                        <OptionCheckCircle selected={selected} />
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* BYOP Card B: Custom Calorie Target */}
              <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
                <h2 className="text-[20px] leading-[28px] font-medium text-[#414c3c] sm:text-[24px] sm:leading-[32px]">
                  Calorie Target Per Meal
                </h2>
                <div className="grid grid-cols-1 gap-[10px] sm:grid-cols-3">
                  {CALORIE_TARGETS.map((ct) => {
                    const selected = byopCalorieTarget === ct.id;
                    return (
                      <button
                        key={ct.id}
                        type="button"
                        onClick={() => setByopCalorieTarget(ct.id)}
                        className={`flex cursor-pointer flex-col justify-between rounded-[12px] border px-[12px] py-[10px] text-left transition ${
                          selected
                            ? "border-[#a4a8a2] bg-[#f2f5f1]"
                            : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className="text-[14px] font-semibold text-[#414c3c]">{ct.label}</span>
                          <OptionCheckCircle selected={selected} />
                        </div>
                        <p className="mt-1 text-[12px] font-medium text-[#414c3c]">{ct.range}</p>
                        <p className="text-[11px] text-[#7b7b7b]">{ct.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          ) : null}

          {/* Card 1: Select Your Diet */}
          <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
              Select Your Diet
            </h2>
            <div className="grid grid-cols-2 gap-[10px]">
              {DIET_STYLES.map((d) => {
                const selected = dietStyle === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDietStyle(d.id)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-[12px] border px-[10px] py-[10px] text-[14px] leading-[20px] font-medium text-[#414c3c] transition sm:px-[12px] sm:text-[15px] sm:leading-[22px] ${
                      selected
                        ? "border-[#a4a8a2] bg-[#f2f5f1]"
                        : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                    }`}
                  >
                    <span>{d.name}</span>
                    <OptionCheckCircle selected={selected} />
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5 rounded-[12px] bg-[#f8f4ec] p-4 text-xs text-[#5a6554]">
              <p className="leading-relaxed text-[#414c3c]">{activeDietInfo.desc}</p>
              <p className="text-[14px] font-semibold text-[#414c3c]">{activeDietInfo.calories}</p>
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#e6dfd1]">
                <div className="w-[25%] bg-[#414c3c]" />
                <div className="w-[48%] bg-[#e2e573]" />
                <div className="w-[27%] bg-[#e67e22]" />
              </div>
              <div className="grid grid-cols-3 text-[11px]">
                <div>
                  <strong className="text-[#414c3c]">{activeDietInfo.protein}</strong>
                  <br />
                  Protein
                </div>
                <div>
                  <strong className="text-[#414c3c]">{activeDietInfo.carbs}</strong>
                  <br />
                  Carb
                </div>
                <div className="text-right">
                  <strong className="text-[#414c3c]">{activeDietInfo.fat}</strong>
                  <br />
                  Fat
                </div>
              </div>
              <div className="pt-1 text-center">
                <Link href="/meals" className="font-semibold text-[#414c3c] hover:underline">
                  View Menu →
                </Link>
              </div>
            </div>
          </section>

          {/* Card 2: Food Preference */}
          <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
              Food Preference
            </h2>
            <div className="grid grid-cols-2 gap-[10px]">
              {diets.map((d) => {
                const selected = dietaryPreferenceId === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDietaryPreferenceId(d.id)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-[12px] border px-[10px] py-[10px] text-[14px] leading-[20px] font-medium text-[#414c3c] transition sm:px-[12px] sm:text-[15px] sm:leading-[22px] ${
                      selected
                        ? "border-[#a4a8a2] bg-[#f2f5f1]"
                        : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                    }`}
                  >
                    <span>{d.name}</span>
                    <OptionCheckCircle selected={selected} />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 3: Any Allergies? */}
          <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
              Any Allergies?
            </h2>
            <div className="grid grid-cols-2 gap-[10px]">
              {allergens.map((a) => {
                const selected = selectedAllergenIds.includes(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggleItem(selectedAllergenIds, setSelectedAllergenIds, a.id)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-[12px] border px-[10px] py-[10px] text-[14px] leading-[20px] font-medium text-[#414c3c] transition sm:px-[12px] sm:text-[15px] sm:leading-[22px] ${
                      selected
                        ? "border-[#a4a8a2] bg-[#f2f5f1]"
                        : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                    }`}
                  >
                    <span>{a.name}</span>
                    <OptionCheckCircle selected={selected} />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 4: Select Protein */}
          <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
              Select Protein
            </h2>
            <div className="grid grid-cols-2 gap-[10px]">
              {PROTEIN_OPTIONS.map((p) => {
                const selected = selectedProteins.includes(p.name);
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => toggleItem(selectedProteins, setSelectedProteins, p.name)}
                    className={`flex cursor-pointer items-center justify-between gap-1.5 rounded-[12px] border px-[8px] py-[8px] text-[14px] leading-[20px] font-medium text-[#414c3c] transition sm:px-[10px] sm:text-[15px] sm:leading-[22px] ${
                      selected
                        ? "border-[#a4a8a2] bg-[#f2f5f1]"
                        : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-[8px] sm:gap-[10px]">
                      <span className="relative h-[36px] w-[36px] shrink-0 overflow-hidden rounded-[8px] bg-[#f8f4ec] sm:h-[42px] sm:w-[42px]">
                        <img
                          src="/images/protein-sprite.png"
                          alt={p.name}
                          className={`pointer-events-none absolute max-w-none ${p.cropClass}`}
                        />
                      </span>
                      <span>{p.name}</span>
                    </span>
                    <OptionCheckCircle selected={selected} />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 5: Select Cuisine */}
          <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
              Select Cuisine
            </h2>
            <div className="grid grid-cols-1 gap-[10px] sm:grid-cols-2">
              {[...cuisines]
                .sort((a, b) => (CUISINE_ORDER[a.slug] ?? 99) - (CUISINE_ORDER[b.slug] ?? 99))
                .map((c) => {
                const selected = selectedCuisines.includes(c.slug);
                const meta = CUISINE_DESCRIPTIONS[c.slug] ?? {
                  desc: "Chef-crafted balanced bowls",
                  image: "/images/cuisine-indian.png",
                };
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleItem(selectedCuisines, setSelectedCuisines, c.slug)}
                    className={`flex cursor-pointer items-start justify-between gap-[10px] rounded-[12px] border px-[10px] py-[8px] text-left transition ${
                      selected
                        ? "border-[#a4a8a2] bg-[#f2f5f1]"
                        : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                    }`}
                  >
                    <span className="flex items-start gap-[10px]">
                      <span className="relative h-[56px] w-[56px] shrink-0 overflow-hidden rounded-[8px] bg-[#f8f4ec]">
                        <Image
                          src={meta.image}
                          alt={c.name}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </span>
                      <span>
                        <span className="block text-[15px] leading-[22px] font-medium text-[#414c3c]">
                          {c.name}
                        </span>
                        <span className="block text-[12px] leading-[16px] font-normal text-[#7b7b7b]">
                          {meta.desc}
                        </span>
                      </span>
                    </span>
                    <span className="mt-0.5">
                      <OptionCheckCircle selected={selected} />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 6: Select Ingredients You Dislike */}
          <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
              Select Ingredients You Dislike
            </h2>
            <button
              type="button"
              onClick={() => setShowDislikesPicker((p) => !p)}
              className="cursor-pointer rounded-[10px] border border-[#ebe0c9] bg-white px-3.5 py-2 text-[13px] font-medium text-[#414c3c] hover:bg-[#f8f4ec]"
            >
              Add Ingredients +
            </button>
            {showDislikesPicker ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {ingredients.length === 0 ? (
                  <span className="text-xs text-[#7b7b7b]">No ingredients listed yet.</span>
                ) : (
                  ingredients.map((ing) => {
                    const active = dislikedIngredients.includes(ing.id);
                    return (
                      <button
                        key={ing.id}
                        type="button"
                        onClick={() => toggleItem(dislikedIngredients, setDislikedIngredients, ing.id)}
                        className={`cursor-pointer rounded-full border px-3 py-1 text-xs ${
                          active
                            ? "border-[#414c3c] bg-[#414c3c] text-white"
                            : "border-[#ebe0c9] text-[#5a6554]"
                        }`}
                      >
                        {ing.name}
                      </button>
                    );
                  })
                )}
              </div>
            ) : null}
          </section>

          {/* Card 7: Select Meals Per Day */}
          <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <div className="flex items-center justify-between">
              <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
                Select Meals Per Day
              </h2>
              <span
                title="Choose which meal slots you want delivered each day"
                className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#7b7b7b] text-[11px] text-[#7b7b7b]"
              >
                i
              </span>
            </div>
            <div className="grid grid-cols-1 gap-[10px] sm:grid-cols-2">
              {MEAL_SLOT_OPTIONS.map((slot) => {
                const selected = mealSlots.includes(slot.id);
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => toggleItem(mealSlots, setMealSlots, slot.id)}
                    className={`flex cursor-pointer items-center justify-between rounded-[12px] border px-[12px] py-[10px] text-[15px] leading-[22px] font-medium text-[#414c3c] transition ${
                      selected
                        ? "border-[#a4a8a2] bg-[#f2f5f1]"
                        : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                    }`}
                  >
                    <span>{slot.label}</span>
                    <OptionCheckCircle selected={selected} />
                  </button>
                );
              })}
            </div>

            {planMode === "byop" && mealSlots.length > 0 ? (
              <div className="space-y-2.5 border-t border-[#ebe0c9] pt-3">
                <p className="text-[12px] font-medium text-[#5a6554]">
                  Customize meal style per selected slot
                </p>
                <div className="space-y-2">
                  {mealSlots.map((slotId) => (
                    <div
                      key={slotId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-[#f8f4ec] px-3 py-2"
                    >
                      <span className="text-[13px] font-medium capitalize text-[#414c3c]">
                        {slotId === "snack" ? "Evening Snacks" : slotId}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {SLOT_STYLE_OPTIONS.map((styleOpt) => {
                          const active = (slotStyles[slotId] ?? "Balanced") === styleOpt;
                          return (
                            <button
                              key={styleOpt}
                              type="button"
                              onClick={() =>
                                setSlotStyles((prev) => ({ ...prev, [slotId]: styleOpt }))
                              }
                              className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                                active
                                  ? "bg-[#414c3c] text-white"
                                  : "border border-[#ebe0c9] bg-white text-[#414c3c] hover:bg-[#f2f5f1]"
                              }`}
                            >
                              {styleOpt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          {/* Card 8: Select Quantity Per Meal (shown in Goal mode; BYOP uses Solo/Shared above) */}
          {planMode === "goal" ? (
            <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
              Select Quantity Per Meal
            </h2>
            <div className="flex flex-wrap gap-[10px]">
              {([1, 2, 3] as const).map((qty) => (
                <button
                  key={qty}
                  type="button"
                  onClick={() => setServeQuantity(qty)}
                  className={`cursor-pointer rounded-[12px] border py-[10px] text-[15px] leading-[22px] font-medium text-[#414c3c] transition ${
                    qty === 1 ? "px-[18px]" : "flex-1 px-4"
                  } ${
                    serveQuantity === qty
                      ? "border-[#a4a8a2] bg-[#f2f5f1]"
                      : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                  }`}
                >
                  {qty} Serve
                </button>
              ))}
            </div>
          </section>
          ) : null}

          {/* Card 9: Spice Level */}
          <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
              Spice Level
            </h2>
            <div className="grid grid-cols-1 gap-[10px] sm:grid-cols-2">
              {(["medium", "mild", "spicy"] as const).map((lvl) => {
                const selected = spiceLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSpiceLevel(lvl)}
                    className={`flex cursor-pointer items-center justify-between rounded-[12px] border px-[12px] py-[10px] text-[15px] leading-[22px] font-medium text-[#414c3c] capitalize transition ${
                      selected
                        ? "border-[#a4a8a2] bg-[#f2f5f1]"
                        : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                    }`}
                  >
                    <span>{lvl}</span>
                    <OptionCheckCircle selected={selected} />
                  </button>
                );
              })}
            </div>
          </section>

          <p className="text-[11px] text-[#7b7b7b]">
            Nutrition values are estimates, not medical advice.
          </p>

          {/* Sticky Bottom Bar matching Figma Back / Continue */}
          <div className="fixed right-0 bottom-0 left-0 z-20 border-t border-[#ebe0c9] bg-white px-4 py-3">
            <div className="mx-auto flex max-w-[660px] items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-40 cursor-pointer rounded-full border border-[#ebe0c9] bg-white py-2.5 text-sm font-medium text-[#414c3c] hover:bg-[#f8f4ec]"
              >
                Back
              </button>
              <button
                type="button"
                disabled={savingPrefs}
                onClick={() => void handleSaveCustomizeAndContinue()}
                className="w-48 cursor-pointer rounded-full bg-[#414c3c] py-2.5 text-sm font-medium text-white hover:bg-[#323b2e] disabled:opacity-60"
              >
                {savingPrefs ? "Saving..." : "Continue"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* SCREEN 3: Delivery (Figma 1696:156961 + 05b Sticky Price) */}
      {step === 3 ? (
        <div className="mx-auto max-w-[660px] space-y-[16px] pb-48">
          <div className="grid grid-cols-3 gap-2">
            <div className="h-[3px] rounded-full bg-[#414c3c]" />
            <div className="h-[3px] rounded-full bg-[#414c3c]" />
            <div className="h-[3px] rounded-full bg-[#e6dfd1]" />
          </div>

          <h1 className="text-[24px] leading-[32px] font-medium text-[#414c3c] sm:text-[28px] sm:leading-[36px]">
            Delivery
          </h1>

          {error ? (
            <BlockedState
              reason={error}
              nextStep="Check your PIN code (e.g. 560034), weekdays, or coupon code."
            />
          ) : null}

          {/* Card 1: Contact Details (only for unauthenticated/guest users) */}
          {!initialContact?.isLoggedIn ? (
            <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
              Contact Details
            </h2>

            <div className="flex items-center justify-between gap-3 rounded-[12px] border border-[#ebe0c9] bg-white px-[16px] py-[12px] focus-within:border-[#414c3c]">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="text-[15px] text-[#7b7b7b]">+91</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  readOnly={contactVerified}
                  value={contactPhone}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                    setContactPhone(digits);
                    setContactOtpError(null);
                  }}
                  placeholder="Enter Mobile Number"
                  aria-label="Contact mobile number"
                  className="w-full bg-transparent text-[15px] text-[#414c3c] placeholder:text-[#7b7b7b] focus:outline-none"
                />
              </div>

              {contactVerified ? (
                <span
                  aria-label="Phone verified"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#414c3c] text-white"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                </span>
              ) : contactOtpSent ? (
                <div className="shrink-0 text-right">
                  <button
                    type="button"
                    disabled={contactOtpCountdown > 0 || contactSendingOtp}
                    onClick={() => void handleContactSendOtp()}
                    className={`cursor-pointer text-[13px] font-medium underline underline-offset-2 ${
                      contactOtpCountdown > 0
                        ? "cursor-not-allowed text-[#9aa392]"
                        : "text-[#414c3c] hover:opacity-80"
                    }`}
                  >
                    Resend OTP
                  </button>
                  {contactOtpCountdown > 0 ? (
                    <span className="block text-[10px] text-[#7b7b7b]">
                      00:{contactOtpCountdown.toString().padStart(2, "0")} Sec
                    </span>
                  ) : null}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={contactSendingOtp || contactPhone.replace(/\D/g, "").length !== 10}
                  onClick={() => void handleContactSendOtp()}
                  className={`shrink-0 cursor-pointer text-[13px] font-medium underline underline-offset-2 ${
                    contactPhone.replace(/\D/g, "").length === 10
                      ? "text-[#414c3c] hover:opacity-80"
                      : "cursor-not-allowed text-[#9aa392]"
                  }`}
                >
                  {contactSendingOtp ? "Sending..." : "Send OTP"}
                </button>
              )}
            </div>

            {contactOtpSent && !contactVerified ? (
              <div className="space-y-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  disabled={contactVerifyingOtp}
                  value={contactOtp}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                    setContactOtp(digits);
                    setContactOtpError(null);
                    if (digits.length === 6) {
                      void handleContactVerifyOtp(digits);
                    }
                  }}
                  placeholder="Enter OTP"
                  aria-label="Contact verification OTP"
                  className={`w-full rounded-[12px] border bg-white px-[16px] py-[12px] text-[15px] text-[#414c3c] placeholder:text-[#7b7b7b] focus:outline-none ${
                    contactOtpError
                      ? "border-red-600 focus:border-red-600"
                      : "border-[#ebe0c9] focus:border-[#414c3c]"
                  }`}
                />
                {contactOtpError ? (
                  <p role="alert" className="text-[12px] font-medium text-red-600">
                    {contactOtpError}
                  </p>
                ) : (
                  <p className="text-[11px] text-[#7b7b7b]">DEMO OTP: 111111</p>
                )}
              </div>
            ) : null}

            {!contactOtpSent && contactOtpError ? (
              <p role="alert" className="text-[12px] font-medium text-red-600">
                {contactOtpError}
              </p>
            ) : null}

            {contactVerified ? (
              <div className="space-y-[10px]">
                <input
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Enter Full Name"
                  aria-label="Full Name"
                  className="w-full rounded-[12px] border border-[#ebe0c9] bg-white px-[16px] py-[12px] text-[15px] text-[#414c3c] placeholder:text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
                />
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="Enter Email Address"
                  aria-label="Email Address"
                  className="w-full rounded-[12px] border border-[#ebe0c9] bg-white px-[16px] py-[12px] text-[15px] text-[#414c3c] placeholder:text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
                />
              </div>
            ) : null}
          </section>
          ) : null}

          {/* Card 2: Select Duration */}
          <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
              Select Duration
            </h2>
            <div className="space-y-[10px]">
              {DURATION_OPTIONS.map((dur) => {
                const selected = selectedDuration === dur.id;
                const durMeals = dur.isTrial ? 1 : dur.days * mealsPerDayCount;
                const durTotalInr = dur.isTrial ? 99 : durMeals * dur.rateInr;
                return (
                  <button
                    key={dur.id}
                    type="button"
                    onClick={() => {
                      setSelectedDuration(dur.id);
                      setDeliveryDaysCount(dur.days);
                      setQuote(null);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-[12px] border px-[12px] py-[10px] text-left transition ${
                      selected
                        ? "border-[#a4a8a2] bg-[#f2f5f1]"
                        : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                    }`}
                  >
                    <span className="flex items-center gap-[10px]">
                      <OptionCheckCircle selected={selected} />
                      <span className="text-[15px] font-medium text-[#414c3c]">{dur.label}</span>
                      {dur.saveLabel ? (
                        <span className="rounded-[6px] bg-[#ebffee] px-[6px] py-[3px] text-[12px] font-medium text-[#1f8a5c]">
                          {dur.saveLabel}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-right">
                      <span className="block text-[15px] font-medium text-[#1a1818]">
                        {dur.isTrial ? "₹99 once" : `₹${dur.rateInr}/meal`}
                      </span>
                      {!dur.isTrial ? (
                        <span className="block text-[13px] text-[#7b7b7b]">
                          ₹{durTotalInr.toLocaleString("en-IN")} · {durMeals} meals
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 3: Select Days */}
          <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
                Select Days
              </h2>
              <span className="text-[12px] text-[#7b7b7b]">Select Minimum of 5 Days</span>
            </div>
            <div className="grid grid-cols-7 gap-[8px]">
              {WEEKDAY_LABELS.map((w) => {
                const selected = weekdays.includes(w.id);
                return (
                  <button
                    key={`${w.id}-${w.name}`}
                    type="button"
                    aria-label={w.name}
                    onClick={() => toggleWeekday(w.id)}
                    className={`cursor-pointer rounded-[12px] border py-[10px] text-center text-[15px] font-medium text-[#414c3c] transition ${
                      selected
                        ? "border-[#a4a8a2] bg-[#f2f5f1]"
                        : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                    }`}
                  >
                    {w.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 4: Plan Start Date */}
          <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
              Plan Start Date
            </h2>
            <label className="relative inline-flex cursor-pointer items-center gap-[8px] rounded-full border border-[#414c3c] px-[16px] py-[10px] text-[15px] font-medium text-[#414c3c]">
              <span aria-hidden="true">📅</span>
              <span>{formatDisplayDate(startDate)}</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
            <div className="text-[12px] leading-[17px] text-[#414c3c]">
              <p>
                Your first meal arrives on{" "}
                <strong className="font-medium">{formatDisplayDate(startDate)}</strong>.
              </p>
              <p>Pause, skip or reschedule meals up to 6 hours before dispatch.</p>
            </div>
          </section>

          {/* Card 5: Delivery Details */}
          <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
              Delivery Details
            </h2>

            <p className="text-[16px] font-medium text-[#414c3c]">Label</p>
            <div className="grid grid-cols-3 gap-[10px]">
              {ADDRESS_LABELS.map((lbl) => {
                const selected = addressLabel === lbl;
                return (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setAddressLabel(lbl)}
                    className={`flex cursor-pointer items-center gap-[10px] rounded-[12px] border px-[12px] py-[10px] text-[15px] font-medium text-[#414c3c] transition ${
                      selected
                        ? "border-[#a4a8a2] bg-[#f2f5f1]"
                        : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                    }`}
                  >
                    <OptionCheckCircle selected={selected} />
                    <span>{lbl}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-[10px]">
              <LuxurySelect
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-[12px] border border-[#ebe0c9] bg-white px-[16px] py-[12px] text-[15px] text-[#414c3c] focus:border-[#414c3c] focus:outline-none"
              >
                {CITY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </LuxurySelect>

              <div className="flex gap-2">
                <input
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  placeholder="Enter Pincode"
                  maxLength={6}
                  className="flex-1 rounded-[12px] border border-[#ebe0c9] bg-white px-[16px] py-[12px] text-[15px] text-[#414c3c] placeholder:text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={fetchServerQuote}
                  disabled={loadingQuote || pinCode.trim().length < 6}
                  className="cursor-pointer rounded-[12px] border border-[#414c3c] px-4 text-[13px] font-medium text-[#414c3c] hover:bg-[#f2f5f1] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loadingQuote ? "Checking..." : "Check PIN"}
                </button>
              </div>

              <input
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                placeholder="Your full address"
                className="w-full rounded-[12px] border border-[#ebe0c9] bg-white px-[16px] py-[12px] text-[15px] text-[#414c3c] placeholder:text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
              />

              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Coupon code (optional)"
                className="w-full rounded-[12px] border border-[#ebe0c9] bg-white px-[16px] py-[12px] text-[14px] text-[#414c3c] placeholder:text-[#7b7b7b] focus:border-[#414c3c] focus:outline-none"
              />
            </div>

            <p className="pt-1 text-[16px] font-medium text-[#1a1818]">Delivery instructions</p>
            <div className="grid grid-cols-1 gap-[10px] sm:grid-cols-3">
              {DELIVERY_INSTRUCTIONS.map((inst) => {
                const selected = deliveryInstruction === inst;
                return (
                  <button
                    key={inst}
                    type="button"
                    onClick={() => setDeliveryInstruction(inst)}
                    className={`flex cursor-pointer items-center gap-[10px] rounded-[12px] border px-[12px] py-[10px] text-left text-[14px] font-medium text-[#414c3c] transition ${
                      selected
                        ? "border-[#a4a8a2] bg-[#f2f5f1]"
                        : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                    }`}
                  >
                    <OptionCheckCircle selected={selected} />
                    <span>{inst}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Card 6: Delivery Preference */}
          <section className="space-y-[12px] rounded-[18px] bg-white px-[18px] py-[14px]">
            <h2 className="text-[22px] leading-[30px] font-medium text-[#414c3c] sm:text-[26px] sm:leading-[34px]">
              Delivery Preference
            </h2>
            <div className="grid grid-cols-1 gap-[10px] sm:grid-cols-2">
              {(
                [
                  { id: "separate", label: "Separate" },
                  { id: "consolidated", label: "Combined" },
                ] as const
              ).map((pref) => {
                const selected = deliveryPreference === pref.id;
                return (
                  <button
                    key={pref.id}
                    type="button"
                    onClick={() => setDeliveryPreference(pref.id)}
                    className={`flex cursor-pointer items-center justify-between rounded-[12px] border px-[12px] py-[10px] text-[15px] font-medium text-[#414c3c] transition ${
                      selected
                        ? "border-[#a4a8a2] bg-[#f2f5f1]"
                        : "border-[#ebe0c9] bg-white hover:border-[#c9bfa9]"
                    }`}
                  >
                    <span>{pref.label}</span>
                    <OptionCheckCircle selected={selected} />
                  </button>
                );
              })}
            </div>
          </section>

          {quote ? (
            <div className="rounded-[14px] border border-[#ebe0c9] bg-white p-4 text-xs text-[#414c3c]">
              <span className="font-medium">
                Serviceable via {quote.outletName} ({quote.locality})
              </span>
              {quote.couponDiscountPaise > 0 ? (
                <span className="ml-2 text-emerald-700">
                  · Coupon {quote.couponCode} applied (-{formatPaiseInr(quote.couponDiscountPaise)})
                </span>
              ) : null}
            </div>
          ) : null}

          {/* Sticky Price + Back / Continue Footer (Figma 05b) */}
          <div className="fixed right-0 bottom-0 left-0 z-20 shadow-[0_-2px_8px_rgba(0,0,0,0.08)]">
            <div className="bg-[#414c3c] px-4 py-2.5 text-[#f8f4ec]">
              <div className="mx-auto flex max-w-[660px] items-center justify-between text-[15px]">
                <span>
                  {quote
                    ? `${formatPaiseInr(quote.finalPayablePaise)} · ${quote.totalMeals} meals`
                    : `₹${estimatedTotalInr.toLocaleString("en-IN")} · ${estimatedMeals} ${
                        estimatedMeals === 1 ? "meal" : "meals"
                      }`}
                </span>
                <span className="font-semibold text-[#e2e573]">
                  {quote
                    ? `${formatPaiseInr(quote.ratePerMealPaise)}/meal`
                    : activeDuration.isTrial
                      ? "₹99 once"
                      : `₹${activeDuration.rateInr}/meal`}
                </span>
              </div>
            </div>
            <div className="border-t border-[#ebe0c9] bg-white px-4 py-3">
              <div className="mx-auto flex max-w-[660px] items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="w-40 cursor-pointer rounded-full border border-[#414c3c] bg-white py-2.5 text-sm font-medium text-[#414c3c] hover:bg-[#f8f4ec]"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeliveryContinue()}
                  className="inline-flex w-48 cursor-pointer items-center justify-center rounded-full bg-[#414c3c] py-2.5 text-sm font-medium text-white hover:bg-[#323b2e]"
                >
                  Continue
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* SCREEN 4: Summary (Figma 1696:155217) */}
      {step === 4 ? (
        <div className="mx-auto max-w-[660px] space-y-[16px] pb-48">
          <div className="grid grid-cols-3 gap-2">
            <div className="h-[3px] rounded-full bg-[#414c3c]" />
            <div className="h-[3px] rounded-full bg-[#414c3c]" />
            <div className="h-[3px] rounded-full bg-[#414c3c]" />
          </div>

          <h1 className="text-[24px] leading-[32px] font-medium text-[#414c3c] sm:text-[28px] sm:leading-[36px]">
            Summary
          </h1>

          {/* Contact Details */}
          <section className="space-y-1.5 rounded-[18px] bg-white px-[18px] py-[14px] text-[#414c3c]">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] leading-[26px] font-semibold">Contact Details</h2>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="cursor-pointer text-[15px] font-medium text-[#414c3c] hover:underline"
              >
                Edit
              </button>
            </div>
            <p className="text-[15px] font-semibold">
              {contactName.trim() ? contactName.trim() : `${addressLabel} Contact`}
            </p>
            <p className="text-[14px]">
              {contactPhone.trim() ? `+91 ${contactPhone.trim()}` : "+91 Mobile number not entered"}
            </p>
            {contactEmail.trim() ? (
              <p className="text-[13px] text-[#5a6554]">{contactEmail.trim()}</p>
            ) : null}
          </section>

          {/* Plan Summary */}
          <section className="space-y-1.5 rounded-[18px] bg-white px-[18px] py-[14px] text-[#414c3c]">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] leading-[26px] font-semibold">
                {activeDietInfo.name} Meal
              </h2>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="cursor-pointer text-[15px] font-medium text-[#414c3c] hover:underline"
              >
                Edit
              </button>
            </div>
            <p className="text-[14px]">
              {MEAL_SLOT_OPTIONS.filter((s) => mealSlots.includes(s.id))
                .map((s) => s.label)
                .join(", ") || "Lunch"}
              , {serveQuantity} {serveQuantity === 1 ? "Meal" : "Meals"}, {activeDietInfo.calories}
            </p>
            <p className="text-[14px]">
              {quote ? quote.totalMeals : estimatedMeals} meals ×{" "}
              {quote
                ? formatPaiseInr(quote.ratePerMealPaise)
                : activeDuration.isTrial
                  ? "₹99 once"
                  : `₹${activeDuration.rateInr}`}{" "}
              · Starts {formatDisplayDate(startDate)}
            </p>
          </section>

          {/* Delivery Address */}
          <section className="space-y-1.5 rounded-[18px] bg-white px-[18px] py-[14px] text-[#414c3c]">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] leading-[26px] font-semibold">Delivery Address</h2>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="cursor-pointer text-[15px] font-medium text-[#414c3c] hover:underline"
              >
                Edit
              </button>
            </div>
            <p className="text-[14px]">
              {fullAddress.trim() ? fullAddress : `${addressLabel} address not entered yet`}
            </p>
            <p className="text-[14px]">
              {city}
              {pinCode.trim() ? `, ${pinCode.trim()}` : ""}
            </p>
          </section>

          {/* Meal Delivery Times */}
          <section className="space-y-2 rounded-[18px] bg-white px-[18px] py-[14px] text-[#414c3c]">
            <h2 className="text-[18px] leading-[26px] font-semibold">Meal Delivery Times</h2>
            {(mealSlots.length > 0
              ? MEAL_SLOT_OPTIONS.filter((s) => mealSlots.includes(s.id))
              : [MEAL_SLOT_OPTIONS[1]!]
            ).map((slot) => (
              <div key={slot.id} className="flex items-center justify-between text-[15px]">
                <span className="text-[14px]">{slot.label}</span>
                <span className="font-medium">{slot.window}</span>
              </div>
            ))}
          </section>

          {/* Price Breakdown */}
          <section className="space-y-2 rounded-[18px] bg-white px-[18px] py-[14px] text-[16px] text-[#1a1818]">
            <div className="flex items-center justify-between">
              <span>Order total</span>
              <span>
                {quote
                  ? formatPaiseInr(quote.basePricePaise)
                  : `₹${estimatedTotalInr.toLocaleString("en-IN")}`}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Delivery fee</span>
              <span>0.00</span>
            </div>
            {quote && quote.couponDiscountPaise > 0 ? (
              <div className="flex items-center justify-between text-emerald-700">
                <span>Coupon ({quote.couponCode})</span>
                <span>-{formatPaiseInr(quote.couponDiscountPaise)}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between">
              <span>Sub Total</span>
              <span>
                {quote
                  ? formatPaiseInr(quote.finalPayablePaise)
                  : `₹${estimatedTotalInr.toLocaleString("en-IN")}`}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>GST</span>
              <span>₹0</span>
            </div>
            <div className="h-px bg-[#ebe0c9]" />
            <div className="flex items-center justify-between pt-1 font-medium">
              <span>Total</span>
              <span>
                {quote
                  ? formatPaiseInr(quote.finalPayablePaise)
                  : `₹${estimatedTotalInr.toLocaleString("en-IN")}`}
              </span>
            </div>
          </section>

          {/* Sticky Price + Back / Proceed to Checkout Footer */}
          <div className="fixed right-0 bottom-0 left-0 z-20 shadow-[0_-2px_8px_rgba(0,0,0,0.08)]">
            <div className="bg-[#414c3c] px-4 py-2.5 text-[#f8f4ec]">
              <div className="mx-auto flex max-w-[660px] items-center justify-between text-[15px]">
                <span>
                  {quote
                    ? `${formatPaiseInr(quote.finalPayablePaise)} · ${quote.totalMeals} meals`
                    : `₹${estimatedTotalInr.toLocaleString("en-IN")} · ${estimatedMeals} ${
                        estimatedMeals === 1 ? "meal" : "meals"
                      }`}
                </span>
                <span className="font-semibold text-[#e2e573]">
                  {quote
                    ? `${formatPaiseInr(quote.ratePerMealPaise)}/meal`
                    : activeDuration.isTrial
                      ? "₹99 once"
                      : `₹${activeDuration.rateInr}/meal`}
                </span>
              </div>
            </div>
            <div className="border-t border-[#ebe0c9] bg-white px-4 py-3">
              <div className="mx-auto flex max-w-[660px] items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="w-40 cursor-pointer rounded-full border border-[#414c3c] bg-white py-2.5 text-sm font-medium text-[#414c3c] hover:bg-[#f8f4ec]"
                >
                  Back
                </button>
                <Link
                  href={goalId ? `/checkout?goalId=${encodeURIComponent(goalId)}` : "/checkout"}
                  className="inline-flex w-48 items-center justify-center rounded-full bg-[#414c3c] py-2.5 text-sm font-medium text-white hover:bg-[#323b2e]"
                >
                  Proceed to Checkout
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
