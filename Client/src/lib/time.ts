/**
 * Asia/Kolkata (IST, UTC+05:30) time and 6-hour dispatch cutoff helpers.
 * Rule: Meals lock at or after 6 hours before DISPATCH time.
 */

export const IST_TIMEZONE = "Asia/Kolkata";
export const DISPATCH_CUTOFF_HOURS = 6;
const MS_PER_HOUR = 60 * 60 * 1000;
const IST_OFFSET_MS = 5.5 * MS_PER_HOUR;

/**
 * Formats a Date in Asia/Kolkata as YYYY-MM-DD.
 */
export function formatIstDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

/**
 * Builds a UTC Date representing an Asia/Kolkata local date (YYYY-MM-DD) and time (HH:mm).
 */
export function parseIstDateTime(dateStr: string, timeStr: string): Date {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeStr);
  if (!dateMatch || !timeMatch) {
    throw new RangeError(`Invalid IST date/time: ${dateStr} ${timeStr}`);
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  const utcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0) - IST_OFFSET_MS;
  return new Date(utcMs);
}

/**
 * Returns the exact cutoff timestamp (6 hours before dispatchTime).
 */
export function getDispatchCutoffAt(dispatchTime: Date): Date {
  return new Date(dispatchTime.getTime() - DISPATCH_CUTOFF_HOURS * MS_PER_HOUR);
}

/**
 * Returns true if self-service edits are allowed (strictly BEFORE cutoff).
 * At or after cutoff (now >= dispatchTime - 6h), returns false (locked).
 */
export function isBeforeDispatchCutoff(dispatchTime: Date, now: Date = new Date()): boolean {
  const cutoffAt = getDispatchCutoffAt(dispatchTime);
  return now.getTime() < cutoffAt.getTime();
}

/**
 * Formats a Date into a readable Asia/Kolkata timestamp string.
 */
export function formatIstDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/**
 * Returns tomorrow's date in Asia/Kolkata as YYYY-MM-DD.
 */
export function getTomorrowIstDate(): string {
  return formatIstDate(new Date(Date.now() + 24 * MS_PER_HOUR));
}
