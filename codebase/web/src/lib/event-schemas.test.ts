import { describe, expect, it } from "vitest";
import { formatVnRange, parseVnLocal, toVnLocalInput } from "./datetime";
import { eventInput, eventRangeQuery, formDataToEventObject } from "./event-schemas";

describe("datetime (Vietnam, UTC+7)", () => {
  it("parses a wall-clock time into the right UTC instant", () => {
    expect(parseVnLocal("2026-11-28T14:00")?.toISOString()).toBe("2026-11-28T07:00:00.000Z");
  });
  it("crosses midnight correctly", () => {
    expect(parseVnLocal("2026-11-28T03:30")?.toISOString()).toBe("2026-11-27T20:30:00.000Z");
  });
  it("rejects malformed and impossible dates", () => {
    expect(parseVnLocal("2026-02-31T10:00")).toBeNull();
    expect(parseVnLocal("28/11/2026 14:00")).toBeNull();
    expect(parseVnLocal("2026-11-28T25:00")).toBeNull();
  });
  it("round-trips for datetime-local inputs", () => {
    expect(toVnLocalInput(parseVnLocal("2026-11-28T09:30")!)).toBe("2026-11-28T09:30");
  });
  it("formats a same-day range", () => {
    expect(formatVnRange(parseVnLocal("2026-11-28T14:00")!, parseVnLocal("2026-11-28T18:00")!)).toContain(
      "14:00–18:00",
    );
  });
});

const base = {
  typeKey: "office_hour",
  title: "Office hour Track A",
  startsAt: "2026-11-28T20:00",
  endsAt: "2026-11-28T21:00",
  visibility: "internal",
};

describe("eventInput", () => {
  it("accepts a valid event and converts times to UTC", () => {
    const r = eventInput.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.startsAt.toISOString()).toBe("2026-11-28T13:00:00.000Z");
      expect(r.data.assigneeIds).toEqual([]);
      expect(r.data.confirmConflicts).toBe(false);
    }
  });
  it("rejects end before or equal to start", () => {
    const r = eventInput.safeParse({ ...base, endsAt: "2026-11-28T20:00" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].path).toEqual(["endsAt"]);
  });
  it("rejects non-https meeting links and unknown types", () => {
    expect(eventInput.safeParse({ ...base, onlineUrl: "http://meet.example/x" }).success).toBe(false);
    expect(eventInput.safeParse({ ...base, onlineUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(eventInput.safeParse({ ...base, typeKey: "party" }).success).toBe(false);
  });
  it("treats empty optional selects as missing", () => {
    const r = eventInput.safeParse({ ...base, courseId: "", locationId: "", onlineUrl: "" });
    expect(r.success).toBe(true);
    if (r.success)
      expect([r.data.courseId, r.data.locationId, r.data.onlineUrl]).toEqual([undefined, undefined, undefined]);
  });
  it("rejects malformed assignee ids", () => {
    expect(eventInput.safeParse({ ...base, assigneeIds: ["not-a-uuid"] }).success).toBe(false);
  });
});

describe("eventRangeQuery", () => {
  it("parses filters", () => {
    const r = eventRangeQuery.safeParse({ from: "2026-11-23", to: "2026-11-30", types: "class,workshop", mine: "1" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.types).toEqual(["class", "workshop"]);
      expect(r.data.mine).toBe(true);
    }
  });
  it("rejects ranges over 62 days, reversed ranges and unknown types", () => {
    expect(eventRangeQuery.safeParse({ from: "2026-01-01", to: "2026-06-01" }).success).toBe(false);
    expect(eventRangeQuery.safeParse({ from: "2026-11-30", to: "2026-11-23" }).success).toBe(false);
    expect(eventRangeQuery.safeParse({ from: "2026-11-23", to: "2026-11-30", types: "secret" }).success).toBe(false);
  });
});

describe("formDataToEventObject", () => {
  it("collects repeated assigneeIds into an array", () => {
    const f = new FormData();
    f.append("title", "x");
    f.append("assigneeIds", "a");
    f.append("assigneeIds", "b");
    expect(formDataToEventObject(f)).toEqual({ title: "x", assigneeIds: ["a", "b"] });
  });
});
