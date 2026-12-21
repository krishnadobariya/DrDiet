import "server-only";
import { z } from "zod";
import { uuidLikeSchema } from "@/lib/validation";
import { getFailedDeliveriesList, getReportsData } from "@/services/reports.service";

const querySchema = z.object({
  period: z.enum(["month", "7d", "custom"]).default("month"),
  fromDate: z.string().nullable().optional(),
  toDate: z.string().nullable().optional(),
  outletId: uuidLikeSchema.nullable().optional(),
});

export async function handleGetReports(params: {
  period: string | null;
  fromDate: string | null;
  toDate: string | null;
  outletId: string | null;
}) {
  const parsed = querySchema.safeParse({
    period: params.period ?? "month",
    fromDate: params.fromDate || null,
    toDate: params.toDate || null,
    outletId: params.outletId && params.outletId !== "all" ? params.outletId : null,
  });

  return getReportsData({
    period: parsed.success ? parsed.data.period : "month",
    fromDate: parsed.success ? (parsed.data.fromDate ?? null) : null,
    toDate: parsed.success ? (parsed.data.toDate ?? null) : null,
    outletId: parsed.success ? (parsed.data.outletId ?? null) : null,
  });
}

export async function handleGetFailedDeliveries(rawOutletId: string | null) {
  const outletId =
    rawOutletId && rawOutletId !== "all" && uuidLikeSchema.safeParse(rawOutletId).success
      ? rawOutletId
      : null;
  return getFailedDeliveriesList(outletId);
}
