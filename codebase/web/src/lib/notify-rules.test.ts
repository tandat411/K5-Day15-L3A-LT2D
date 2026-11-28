import { describe, expect, it } from "vitest";
import { canSignup, digest, dueReminderSteps, inAudience, sendAfter } from "./notify-rules";

const vn = (s: string) => new Date(`${s}+07:00`);

describe("sendAfter (quiet hours 23:00–07:00, Vietnam time)", () => {
  it("sends daytime messages immediately", () => {
    expect(sendAfter(vn("2026-11-28T10:00:00"))).toEqual(vn("2026-11-28T10:00:00"));
    expect(sendAfter(vn("2026-11-28T22:59:00"))).toEqual(vn("2026-11-28T22:59:00"));
  });
  it("holds night messages until 07:00", () => {
    expect(sendAfter(vn("2026-11-28T23:30:00"))).toEqual(vn("2026-11-29T07:00:00"));
    expect(sendAfter(vn("2026-11-29T02:15:00"))).toEqual(vn("2026-11-29T07:00:00"));
  });
});

describe("digest", () => {
  it("keeps a single message, merges several", () => {
    const m = { title: "A", body: "a", url: "/x" };
    expect(digest([m])).toBe(m);
    const d = digest([m, { ...m, title: "B" }, { ...m, title: "C" }]);
    expect(d.title).toBe("Bạn có 3 việc cần xem");
    expect(d.body).toContain("• B");
  });
});

describe("inAudience", () => {
  const u = { cohort: "K5", level: "L3", courseIds: ["c1"], roles: ["student"] };
  const none = { cohorts: [], levels: [], courseIds: [], roles: [] };
  it("empty audience = everyone; AND across, OR within dimensions", () => {
    expect(inAudience(none, u)).toBe(true);
    expect(inAudience({ ...none, cohorts: ["K5", "K6"], levels: ["L3"] }, u)).toBe(true);
    expect(inAudience({ ...none, cohorts: ["K5"], levels: ["L2"] }, u)).toBe(false);
    expect(inAudience({ ...none, roles: ["mentor"] }, u)).toBe(false);
    expect(inAudience({ ...none, courseIds: ["c2", "c1"] }, u)).toBe(true);
    expect(inAudience({ ...none, cohorts: ["K5"] }, { ...u, cohort: null })).toBe(false);
  });
});

describe("dueReminderSteps", () => {
  const starts = vn("2026-11-25T08:00:00");
  const ends = vn("2026-12-05T23:59:00");
  it("fires 72 h / 24 h steps, and 3 h only for important notices", () => {
    expect(dueReminderSteps("normal", ends, starts, vn("2026-12-03T00:30:00"))).toEqual([72]);
    expect(dueReminderSteps("normal", ends, starts, vn("2026-12-05T01:00:00"))).toEqual([24]);
    expect(dueReminderSteps("normal", ends, starts, vn("2026-12-05T21:00:00"))).toEqual([]);
    expect(dueReminderSteps("important", ends, starts, vn("2026-12-05T21:00:00"))).toEqual([3]);
  });
  it("never fires before the notice is visible or after the deadline", () => {
    expect(dueReminderSteps("important", ends, vn("2026-12-05T22:00:00"), vn("2026-12-05T21:00:00"))).toEqual([]);
    expect(dueReminderSteps("important", ends, starts, vn("2026-12-06T00:00:00"))).toEqual([]);
  });
});

describe("canSignup", () => {
  const base = {
    roles: ["mentor"],
    signupSlots: 2,
    taken: 1,
    alreadyAssigned: false,
    startsAt: vn("2026-12-02T14:00:00"),
    now: vn("2026-11-28T10:00:00"),
  };
  it("lets eligible staff take a free slot", () => {
    expect(canSignup(base)).toEqual({ ok: true });
  });
  it("refuses closed, full, started, duplicate and student sign-ups", () => {
    expect(canSignup({ ...base, signupSlots: null }).ok).toBe(false);
    expect(canSignup({ ...base, taken: 2 }).ok).toBe(false);
    expect(canSignup({ ...base, now: vn("2026-12-02T15:00:00") }).ok).toBe(false);
    expect(canSignup({ ...base, alreadyAssigned: true }).ok).toBe(false);
    expect(canSignup({ ...base, roles: ["student"] }).ok).toBe(false);
  });
});
