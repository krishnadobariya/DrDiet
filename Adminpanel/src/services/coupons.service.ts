import "server-only";
import { formatInrFromPaise } from "@/lib/money";
import { formatShortIstDate } from "@/lib/time";
import { listCouponsRaw, type RawCouponRow } from "@/models/coupons.model";

export type CouponUiStatus = "Active" | "Scheduled" | "Expired";
export type DiscountUiType = "Fixed amount" | "Percentage";

export interface CouponItemDto {
  id: string;
  code: string;
  outletId: string | null;
  outletName: string;
  discountType: DiscountUiType;
  valueNum: number; // paise if Fixed amount, percent integer if Percentage
  minOrderPaise: number;
  maxDiscountPaise: number | null;
  validFromDate: string; // YYYY-MM-DD
  validToDate: string; // YYYY-MM-DD or ""
  validLabel: string;
  usedCount: number;
  totalUsageLimit: number | null;
  perCustomerLimit: number;
  isActive: boolean;
  status: CouponUiStatus;
  discountSummary: string;
}

function computeStatus(row: RawCouponRow): CouponUiStatus {
  const now = Date.now();
  const validFromMs = new Date(row.valid_from).getTime();
  const validToMs = row.valid_to ? new Date(row.valid_to).getTime() : null;

  if (!row.is_active) return "Expired";
  if (validToMs !== null && validToMs < now) return "Expired";
  if (row.total_usage_limit !== null && row.usage_count >= row.total_usage_limit) {
    return "Expired";
  }
  if (validFromMs > now) return "Scheduled";
  return "Active";
}

export async function getCouponsList(outletId: string | null = null): Promise<CouponItemDto[]> {
  const rows = await listCouponsRaw(outletId);
  return rows.map((row) => {
    const validFromDate = row.valid_from.slice(0, 10);
    const validToDate = row.valid_to ? row.valid_to.slice(0, 10) : "";

    const validLabel = validToDate
      ? `${formatShortIstDate(validFromDate)} – ${formatShortIstDate(validToDate)}`
      : `From ${formatShortIstDate(validFromDate)}`;

    const discountType: DiscountUiType =
      row.discount_type === "fixed" ? "Fixed amount" : "Percentage";

    const discountSummary =
      row.discount_type === "fixed"
        ? `${formatInrFromPaise(row.discount_value)} off`
        : `${row.discount_value}%${
            row.max_discount_paise ? `, max ${formatInrFromPaise(row.max_discount_paise)}` : ""
          }`;

    return {
      id: row.id,
      code: row.code,
      outletId: row.outlet_id,
      outletName: row.outlets?.name ?? "All outlets",
      discountType,
      valueNum: row.discount_value,
      minOrderPaise: row.min_order_paise,
      maxDiscountPaise: row.max_discount_paise,
      validFromDate,
      validToDate,
      validLabel,
      usedCount: row.usage_count,
      totalUsageLimit: row.total_usage_limit,
      perCustomerLimit: row.per_customer_limit,
      isActive: row.is_active,
      status: computeStatus(row),
      discountSummary,
    };
  });
}
