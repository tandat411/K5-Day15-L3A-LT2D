// Vietnam time helpers. Vietnam is UTC+7 all year (no daylight saving), so a fixed offset is exact.
// The database stores UTC (timestamptz); forms use <input type="datetime-local"> in Vietnam time.

export const VN_TZ = "Asia/Ho_Chi_Minh";
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

// "2026-11-28T14:00" (Vietnam wall clock) → Date (UTC instant). Returns null when malformed.
export function parseVnLocal(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  const utc = Date.UTC(y, mo - 1, d, h, mi) - VN_OFFSET_MS;
  const check = new Date(utc + VN_OFFSET_MS);
  // reject impossible dates such as 2026-02-31 (Date.UTC would roll them over)
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d || h > 23 || mi > 59) return null;
  return new Date(utc);
}

// Date → "2026-11-28T14:00" in Vietnam time, for datetime-local inputs.
export function toVnLocalInput(date: Date): string {
  return new Date(date.getTime() + VN_OFFSET_MS).toISOString().slice(0, 16);
}

const dayFmt = new Intl.DateTimeFormat("vi-VN", { timeZone: VN_TZ, weekday: "long", day: "2-digit", month: "2-digit" });
const timeFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: VN_TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

// "Thứ Bảy, 28/11 · 14:00–18:00" (adds the end day when the event spans days)
export function formatVnRange(start: Date, end: Date): string {
  const sameDay = toVnLocalInput(start).slice(0, 10) === toVnLocalInput(end).slice(0, 10);
  const head = `${dayFmt.format(start)} · ${timeFmt.format(start)}`;
  return sameDay ? `${head}–${timeFmt.format(end)}` : `${head} → ${dayFmt.format(end)} ${timeFmt.format(end)}`;
}

export function formatVnDay(date: Date): string {
  return dayFmt.format(date);
}

// "Thứ Bảy, 28/11 · 14:00"
export function formatVnDateTime(date: Date): string {
  return `${dayFmt.format(date)} · ${timeFmt.format(date)}`;
}

// Default slot for new forms: the next full hour, `daysAhead` days from now, lasting `minutes`.
export function defaultSlot(daysAhead: number, minutes: number): { start: Date; end: Date } {
  const start = new Date();
  start.setDate(start.getDate() + daysAhead);
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  return { start, end: new Date(start.getTime() + minutes * 60_000) };
}

export function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 3_600_000);
}

// "2026-11-28" — the Vietnam calendar day of an instant (for "today" grouping).
export function vnDayKey(date: Date): string {
  return toVnLocalInput(date).slice(0, 10);
}

// Snapshot of "now" in Vietnam time for a server render (greeting, today's date).
export function vnNow(): { now: Date; dayKey: string; hour: number; label: string } {
  const now = new Date();
  const local = toVnLocalInput(now);
  return { now, dayKey: local.slice(0, 10), hour: Number(local.slice(11, 13)), label: dayFmt.format(now) };
}

export function formatVnTime(date: Date): string {
  return timeFmt.format(date);
}

const rtf = new Intl.RelativeTimeFormat("vi", { numeric: "always" }); // "sau 2 ngày nữa", not "ngày kia"
// "sau 25 phút", "sau 3 giờ", "3 ngày nữa"… relative to `now`.
export function formatRelative(target: Date, now: Date): string {
  const minutes = Math.round((target.getTime() - now.getTime()) / 60_000);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  if (Math.abs(minutes) < 1440) return rtf.format(Math.round(minutes / 60), "hour");
  return rtf.format(Math.round(minutes / 1440), "day");
}
