import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, offsetLabel, planReminders, typeAllowed, type Prefs, type ReminderEvent } from "./reminders";

const now = new Date("2026-12-01T01:30:00Z"); // 08:30 Vietnam
const event = (id: string, minutesFromNow: number, typeKey = "class", recipients = ["u1"]): ReminderEvent => ({
  id,
  typeKey,
  title: `Buổi ${id}`,
  startsAt: new Date(now.getTime() + minutesFromNow * 60_000),
  place: "H209",
  recipients,
});
const base = {
  now,
  intervalMinutes: 5,
  prefs: new Map<string, Prefs>(),
  alreadySent: new Set<string>(),
  sentLastHour: new Map<string, number>(),
};

describe("planReminders", () => {
  it("sends the 30-minute reminder when its moment falls in the last interval", () => {
    const out = planReminders({ ...base, events: [event("e1", 28)] });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ userId: "u1", eventId: "e1", offset: 30, url: "/calendar/events/e1" });
    expect(out[0].title).toBe("Còn 30 phút: Buổi e1");
    expect(out[0].body).toContain("H209");
  });

  it("does not send too early, nor stale reminders after downtime", () => {
    expect(planReminders({ ...base, events: [event("early", 40)] })).toEqual([]);
    expect(planReminders({ ...base, events: [event("stale", 10)] })).toEqual([]); // 30-min moment was 20 min ago
  });

  it("never sends for events that already started", () => {
    expect(planReminders({ ...base, events: [event("past", -1)] })).toEqual([]);
  });

  it("dedupes: an already-sent (user, event, offset) is skipped", () => {
    const out = planReminders({ ...base, alreadySent: new Set(["u1|e1|30"]), events: [event("e1", 28)] });
    expect(out).toEqual([]);
  });

  it("respects per-type preferences and chosen offsets", () => {
    const prefs = new Map<string, Prefs>([
      ["u1", { ...DEFAULT_PREFS, mentorDuty: false, remindBeforeMinutes: [15, 1440] }],
    ]);
    expect(planReminders({ ...base, prefs, events: [event("duty", 13, "mentor_duty")] })).toEqual([]);
    const out = planReminders({ ...base, prefs, events: [event("cls", 13), event("tomorrow", 1438)] });
    expect(out.map((r) => [r.eventId, r.offset])).toEqual([
      ["cls", 15],
      ["tomorrow", 1440],
    ]);
  });

  it("rate-limits each user per hour", () => {
    const events = Array.from({ length: 5 }, (_, i) => event(`e${i}`, 28));
    const out = planReminders({ ...base, events, sentLastHour: new Map([["u1", 8]]), rateLimitPerHour: 10 });
    expect(out).toHaveLength(2);
  });

  it("each recipient is handled independently and only once per event", () => {
    const out = planReminders({ ...base, events: [event("e1", 28, "workshop", ["u1", "u2", "u1"])] });
    expect(out.map((r) => r.userId).sort()).toEqual(["u1", "u2"]);
  });
});

describe("helpers", () => {
  it("maps event types to preference switches", () => {
    expect(typeAllowed("teaching", { ...DEFAULT_PREFS, classReminder: false })).toBe(false);
    expect(typeAllowed("office_hour", DEFAULT_PREFS)).toBe(true);
    expect(typeAllowed("unknown", DEFAULT_PREFS)).toBe(false);
  });
  it("labels offsets in Vietnamese", () => {
    expect([15, 60, 1440].map(offsetLabel)).toEqual(["15 phút", "1 giờ", "1 ngày"]);
  });
});
