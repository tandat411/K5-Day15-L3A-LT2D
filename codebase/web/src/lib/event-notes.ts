// Notices on the calendar — the same matching the "Hỏi lịch" assistant uses (core.ts `mentions`,
// `findConflicts`), so the calendar and the assistant never disagree:
//  - class announcements (Discord / Phoenix / email / Zalo pasted by admin) + Bảng tin "Thay đổi lịch"
//    that talk about a session (same day + names the session / class / room) → attached to that event;
//  - Bảng tin registrations not done yet → a "Hạn: …" marker on the deadline day.
import "server-only";
import { findConflicts, mentions, type Announcement, type Session } from "@/lib/assistant/core";
import { loadAnnouncements } from "@/lib/assistant/run";
import { formatVnTime, vnDayKey } from "@/lib/datetime";
import { activeNoticesFor } from "@/lib/notices";
import type { CurrentUser } from "@/lib/session";

export type EventNote = Pick<Announcement, "id" | "channel" | "official" | "author" | "postedAt" | "content">;
export type EventNotes = { notes: EventNote[]; official: number; conflict: boolean };

type EventRow = {
  id: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  courseCode: string | null;
  locationCode: string | null;
  onlineUrl: string | null;
};

export async function notesForEvents(user: CurrentUser, rows: EventRow[], now = new Date()) {
  const out = new Map<string, EventNotes>();
  if (!rows.length) return out;
  const days = rows.map((r) => vnDayKey(r.startsAt)).sort();
  const seesAll = user.roles.includes("admin") || user.roles.includes("staff");
  const anns = await loadAnnouncements(user, days[0], days[days.length - 1], now, { everyCourse: seesAll });
  if (!anns.length) return out;
  const sessions: Session[] = rows.map((r) => ({
    key: r.id,
    eventId: r.id,
    title: r.title,
    typeLabel: "",
    dayKey: vnDayKey(r.startsAt),
    start: formatVnTime(r.startsAt),
    end: formatVnTime(r.endsAt),
    room: r.locationCode,
    online: !r.locationCode && !!r.onlineUrl,
    courseCode: r.courseCode,
    people: [],
    past: r.endsAt < now,
  }));
  const conflicts = new Set(findConflicts(sessions, anns).map((c) => c.key));
  for (const s of sessions) {
    const related = anns.filter((a) => mentions(a, s));
    if (!related.length) continue;
    out.set(s.key, {
      notes: related.map(({ id, channel, official, author, postedAt, content }) => ({
        id,
        channel,
        official,
        author,
        postedAt,
        content,
      })),
      official: related.filter((a) => a.official).length,
      conflict: conflicts.has(s.key),
    });
  }
  return out;
}

// Registrations from the Bảng tin this person has not marked done, due inside [from, to).
export async function deadlinesFor(user: CurrentUser, from: Date, to: Date, now = new Date()) {
  return (await activeNoticesFor(user, now)).filter(
    (n) => n.kind === "registration" && !n.done && n.endsAt >= from && n.endsAt < to,
  );
}
