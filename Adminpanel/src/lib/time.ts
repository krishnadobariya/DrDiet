import "server-only";

const IST_TIMEZONE = "Asia/Kolkata";

/**
 * Returns YYYY-MM-DD in Asia/Kolkata for a given Date (defaults to now).
 */
export function getIstDateString(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/**
 * Adds `days` to a YYYY-MM-DD date string and returns YYYY-MM-DD.
 */
export function addDaysToIstDate(istDate: string, days: number): string {
  const [y = 1970, m = 1, d = 1] = istDate.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return utc.toISOString().slice(0, 10);
}

/**
 * Returns the UTC ISO timestamp for the start of a YYYY-MM-DD day in IST (+05:30).
 */
export function istDateStartToUtcIso(istDate: string): string {
  return new Date(`${istDate}T00:00:00.000+05:30`).toISOString();
}

/**
 * Returns the UTC ISO timestamp for the start of the current IST month.
 */
export function getIstMonthStartIso(date: Date = new Date()): string {
  const todayIst = getIstDateString(date);
  const monthStart = `${todayIst.slice(0, 7)}-01`;
  return istDateStartToUtcIso(monthStart);
}

/**
 * Formats a YYYY-MM-DD date as e.g. "19 Dec".
 */
export function formatShortIstDate(istDate: string): string {
  const dt = new Date(`${istDate}T12:00:00+05:30`);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "numeric",
    month: "short",
  }).format(dt);
}

/**
 * Formats the current IST month range label, e.g. "1–19 Dec".
 */
export function getIstMonthRangeLabel(date: Date = new Date()): string {
  const todayIst = getIstDateString(date);
  const dayNum = Number(todayIst.slice(8, 10));
  const monthName = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    month: "short",
  }).format(date);
  return dayNum === 1 ? `1 ${monthName}` : `1–${dayNum} ${monthName}`;
}

/**
 * Formats the header subtitle, e.g. "Saturday, 19 December 2026 · updated 10:02 AM".
 */
export function formatAdminHeaderTimestamp(date: Date = new Date()): string {
  const datePart = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);

  const timePart = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(date)
    .toUpperCase();

  return `${datePart} · updated ${timePart}`;
}
