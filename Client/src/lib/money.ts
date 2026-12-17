/**
 * Integer-paise money helpers for INR.
 * Rule: Never use floats for stored money. 1 INR = 100 paise.
 */

export const CANCELLATION_FEE_PAISE = 20_000; // 200 INR

/**
 * Asserts that a monetary value is a safe integer in paise.
 */
export function assertPaise(value: number, label = "amount"): number {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${label} must be a safe integer in paise, received: ${value}`);
  }
  return value;
}

/**
 * Converts whole rupees to integer paise.
 */
export function inrToPaise(inr: number): number {
  if (!Number.isFinite(inr)) {
    throw new RangeError(`INR amount must be finite, received: ${inr}`);
  }
  return Math.round(inr * 100);
}

/**
 * Formats integer paise as an Indian Rupee string (e.g. 379940 -> "₹3,799.40").
 */
export function formatPaiseInr(paise: number): string {
  assertPaise(paise, "paise");
  const isNegative = paise < 0;
  const absPaise = Math.abs(paise);
  const rupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;
  const formattedRupees = rupees.toLocaleString("en-IN");
  const formatted = `₹${formattedRupees}.${remPaise.toString().padStart(2, "0")}`;
  return isNegative ? `-${formatted}` : formatted;
}

/**
 * Computes effective per-meal rate in integer paise, rounded to nearest paise BEFORE multiplying.
 * PRD 14.2 test case: 5,99,900 paise / 30 meals = 19,997 paise (₹199.97/meal).
 */
export function calculateEffectiveRatePaise(totalPaidPaise: number, totalMeals: number): number {
  assertPaise(totalPaidPaise, "totalPaidPaise");
  if (totalPaidPaise < 0) {
    throw new RangeError("totalPaidPaise cannot be negative");
  }
  if (!Number.isSafeInteger(totalMeals) || totalMeals <= 0) {
    throw new RangeError("totalMeals must be a positive integer");
  }
  return Math.round(totalPaidPaise / totalMeals);
}

/**
 * Computes eligible unused meal value and cancellation wallet credit in paise.
 * Formula: max(0, (effectiveRatePaise * eligibleUnusedMeals) - feePaise).
 */
export function calculateCancellationCreditPaise(params: {
  totalPaidPaise: number;
  totalMeals: number;
  eligibleUnusedMeals: number;
  feePaise?: number;
  waiveFee?: boolean;
}): {
  effectiveRatePaise: number;
  eligibleUnusedValuePaise: number;
  feeAppliedPaise: number;
  creditPaise: number;
} {
  const {
    totalPaidPaise,
    totalMeals,
    eligibleUnusedMeals,
    feePaise = CANCELLATION_FEE_PAISE,
    waiveFee = false,
  } = params;

  if (!Number.isSafeInteger(eligibleUnusedMeals) || eligibleUnusedMeals < 0) {
    throw new RangeError("eligibleUnusedMeals must be a non-negative integer");
  }
  assertPaise(feePaise, "feePaise");
  if (feePaise < 0) {
    throw new RangeError("feePaise cannot be negative");
  }

  const effectiveRatePaise = calculateEffectiveRatePaise(totalPaidPaise, totalMeals);
  const eligibleUnusedValuePaise = effectiveRatePaise * eligibleUnusedMeals;
  const feeAppliedPaise = waiveFee ? 0 : feePaise;
  const creditPaise = Math.max(0, eligibleUnusedValuePaise - feeAppliedPaise);

  return {
    effectiveRatePaise,
    eligibleUnusedValuePaise,
    feeAppliedPaise,
    creditPaise,
  };
}
