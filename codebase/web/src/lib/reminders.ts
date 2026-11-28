// Reminder planning. Pure → unit-tested in reminders.test.ts. The worker calls it every few
// minutes with what is in the database and sends only what this returns.

export const REMINDER_OFFSETS = [15, 30, 60, 1440] as const; // minutes before start
export type ReminderOffset = (typeof REMINDER_OFFSETS)[number];
export const RATE_LIMIT_PER_HOUR = 10;

export type Prefs = {
  classReminder: boolean;
  mentorDuty: boolean;
  workshop: boolean;
  officeHour: boolean;
  remindBeforeMinutes: number[];
};
export const DEFAULT_PREFS: Prefs = {
  classReminder: true,
  mentorDuty: true,
  workshop: true,
  officeHour: true,
  remindBeforeMinutes: [30],
};

export type ReminderEvent = {
  id: string;
  typeKey: string;
  title: string;
  startsAt: Date;
  place: string; // room code, "online" or ""
  recipients: string[]; // user ids who should hear about it
};

export type PlannedReminder = {
  userId: string;
  eventId: string;
  offset: number;
  title: string;
  body: string;
  url: string;
  tag: string;
};

export function typeAllowed(typeKey: string, p: Prefs): boolean {
  if (typeKey === "class" || typeKey === "teaching" || typeKey === "preclass") return p.classReminder;
  if (typeKey === "mentor_duty") return p.mentorDuty;
  if (typeKey === "workshop") return p.workshop;
  if (typeKey === "office_hour") return p.officeHour;
  return false;
}

export function offsetLabel(minutes: number): string {
  if (minutes >= 1440) return `${minutes / 1440} ngày`;
  if (minutes >= 60) return `${minutes / 60} giờ`;
  return `${minutes} phút`;
}

const timeFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

// A reminder is due when its moment (start − offset) fell inside the last run interval.
// Moments older than that are skipped on purpose: if the worker was down, users do not get a burst
// of stale reminders when it comes back.
export function planReminders(input: {
  now: Date;
  intervalMinutes: number;
  events: ReminderEvent[];
  prefs: Map<string, Prefs>;
  alreadySent: Set<string>; // `${userId}|${eventId}|${offset}`
  sentLastHour: Map<string, number>;
  rateLimitPerHour?: number;
}): PlannedReminder[] {
  const limit = input.rateLimitPerHour ?? RATE_LIMIT_PER_HOUR;
  const windowStart = input.now.getTime() - input.intervalMinutes * 60_000;
  const counts = new Map(input.sentLastHour);
  const out: PlannedReminder[] = [];
  const events = [...input.events].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  for (const e of events) {
    if (e.startsAt <= input.now) continue;
    for (const userId of new Set(e.recipients)) {
      const p = input.prefs.get(userId) ?? DEFAULT_PREFS;
      if (!typeAllowed(e.typeKey, p)) continue;
      for (const offset of [...new Set(p.remindBeforeMinutes)].sort((a, b) => b - a)) {
        const moment = e.startsAt.getTime() - offset * 60_000;
        if (moment <= windowStart || moment > input.now.getTime()) continue;
        if (input.alreadySent.has(`${userId}|${e.id}|${offset}`)) continue;
        const used = counts.get(userId) ?? 0;
        if (used >= limit) continue;
        counts.set(userId, used + 1);
        out.push({
          userId,
          eventId: e.id,
          offset,
          title: `Còn ${offsetLabel(offset)}: ${e.title}`,
          body: `${timeFmt.format(e.startsAt)}${e.place ? ` · ${e.place}` : ""}`,
          url: `/calendar/events/${e.id}`,
          tag: `${e.id}-${offset}`,
        });
      }
    }
  }
  return out;
}
