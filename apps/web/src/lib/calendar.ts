/** Small date helpers for the jobs calendar. All dates are Malaysian calendar dates written YYYY-MM-DD. */
const DAY = 86_400_000;
const utc = (d: string) => new Date(`${d}T00:00:00Z`);
const fmt = (t: Date) => t.toISOString().slice(0, 10);

export const isDateKey = (v: unknown): v is string =>
  typeof v === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(utc(v).getTime());

export function addDays(d: string, n: number): string {
  return fmt(new Date(utc(d).getTime() + n * DAY));
}

/** The Monday of the week that contains `d`. */
export function weekStart(d: string): string {
  const dow = (utc(d).getUTCDay() + 6) % 7;
  return addDays(d, -dow);
}

export function weekDays(d: string): string[] {
  const s = weekStart(d);
  return Array.from({ length: 7 }, (_, i) => addDays(s, i));
}

/** Six Monday-first weeks that cover the month of `d`. */
export function monthGrid(d: string): string[] {
  const first = `${d.slice(0, 7)}-01`;
  const s = weekStart(first);
  return Array.from({ length: 42 }, (_, i) => addDays(s, i));
}

export function addMonths(d: string, n: number): string {
  const t = utc(`${d.slice(0, 7)}-01`);
  t.setUTCMonth(t.getUTCMonth() + n);
  return fmt(t);
}

export function monthLabel(d: string): string {
  return utc(d).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
export function dayLabel(d: string): string {
  return utc(d).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}
export const dayNumber = (d: string) => String(Number(d.slice(8, 10)));

/** The Malaysian calendar date of a timestamp. */
export function myDateKey(iso: string): string {
  return fmt(new Date(new Date(iso).getTime() + 8 * 3_600_000));
}
