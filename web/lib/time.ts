/**
 * Date and time labels for the order history and activity feed, in the viewer's own timezone.
 * Block timestamps are whole seconds since the epoch. Minute precision is used wherever Unichain and Lasna events sit
 * side by side, because Lasna's clock runs about a second behind Unichain's and exact seconds would look out of order.
 */

export interface TimeOptions {
  /** IANA timezone; defaults to the viewer's. Tests pin it so results don't depend on the machine. */
  timeZone?: string;
}

const dayKeyFormat = (o: TimeOptions) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: o.timeZone, year: "numeric", month: "2-digit", day: "2-digit" });

/** A stable key for the calendar day a timestamp falls on, e.g. "2026-12-03". */
export function dayKey(ts: number, o: TimeOptions = {}): string {
  return dayKeyFormat(o).format(ts * 1000);
}

/** "Today", "Yesterday", or a short date such as "Tue, Dec 1" (with the year when it isn't the current one). */
export function dayLabel(ts: number, nowTs: number, o: TimeOptions = {}): string {
  const key = dayKey(ts, o);
  if (key === dayKey(nowTs, o)) return "Today";
  if (key === dayKey(nowTs - 86_400, o)) return "Yesterday";
  const sameYear = key.slice(0, 4) === dayKey(nowTs, o).slice(0, 4);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: o.timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  }).format(ts * 1000);
}

/** 24-hour time of day, "14:05", or "14:05:09" with seconds. */
export function timeOfDay(ts: number, o: TimeOptions & { seconds?: boolean } = {}): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: o.timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: o.seconds ? "2-digit" : undefined,
    hour12: false,
  }).format(ts * 1000);
}

/** Short date and time for a list row: "Today 14:05", "Yesterday 09:12", "Tue, Dec 1 18:40". */
export function shortDateTime(ts: number, nowTs: number, o: TimeOptions = {}): string {
  return `${dayLabel(ts, nowTs, o)} ${timeOfDay(ts, o)}`;
}

/** Full date and time to the second, for detail views and tooltips: "Dec 3, 2026, 14:05:09". */
export function fullDateTime(ts: number, o: TimeOptions = {}): string {
  const date = new Intl.DateTimeFormat("en-US", { timeZone: o.timeZone, month: "short", day: "numeric", year: "numeric" }).format(
    ts * 1000,
  );
  return `${date}, ${timeOfDay(ts, { ...o, seconds: true })}`;
}

/** Coarse relative age: "just now", "4 min ago", "3 h ago", "2 days ago". */
export function ago(seconds: number): string {
  if (seconds < 60) return "just now";
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.floor(h / 24)} days ago`;
}
