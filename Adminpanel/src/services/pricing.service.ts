import "server-only";
import { formatInrFromPaise } from "@/lib/money";
import { fetchPricingDataRaw } from "@/models/pricing.model";

export interface PricingBandDto {
  id: string;
  label: string;
  minMeals: number;
  maxMeals: number | null;
  ratePerMealPaise: number;
  isProposed: boolean;
}

export interface LegacyPackageDto {
  id: string;
  meals: string;
  pricePaise: number;
  isActive: boolean;
}

export interface PricingPageDataDto {
  bands: PricingBandDto[];
  isProposed: boolean;
  effectiveFrom: string;
  trialMealPaise: number;
  gstPercent: number;
  approvedBy: string;
  legacyPackages: LegacyPackageDto[];
  changeHistory: string[];
}

function formatHistoryTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export async function getPricingPageData(): Promise<PricingPageDataDto> {
  const raw = await fetchPricingDataRaw();

  const bands: PricingBandDto[] = raw.bands.map((b) => ({
    id: b.id,
    label: b.name,
    minMeals: b.min_meals,
    maxMeals: b.max_meals,
    ratePerMealPaise: b.rate_per_meal_paise,
    isProposed: b.is_proposed,
  }));

  const trialPlan = raw.plans.find((p) => p.is_trial);
  const legacyPackages: LegacyPackageDto[] = raw.plans
    .filter((p) => p.is_legacy)
    .map((p) => ({
      id: p.id,
      meals: p.fixed_meals ? `${p.fixed_meals} meals` : p.name,
      pricePaise: p.fixed_price_paise ?? 0,
      isActive: p.is_active,
    }));

  const changeHistory = raw.auditLogs.map((log) => {
    const timeStr = formatHistoryTime(log.created_at);
    const label =
      log.action === "pricing.publish"
        ? "Published"
        : log.action === "pricing.add_band"
          ? "Band added"
          : "Draft saved";
    return `${timeStr} · ${label}${log.reason ? ` — ${log.reason}` : ""}`;
  });

  const isProposed = bands.some((b) => b.isProposed);

  return {
    bands,
    isProposed,
    effectiveFrom: raw.config?.effectiveFrom ?? "",
    trialMealPaise: trialPlan?.fixed_price_paise ?? 9900,
    gstPercent: raw.config?.gstPercent ?? 5,
    approvedBy: raw.config?.approvedBy ?? "",
    legacyPackages,
    changeHistory,
  };
}

export function formatPricingInr(paise: number): string {
  return formatInrFromPaise(paise);
}
