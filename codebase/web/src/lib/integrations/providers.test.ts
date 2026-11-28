import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken } from "../crypto";
import {
  authorizeUrl,
  fetchWithRetry,
  mapDiscordEvent,
  mapGoogleEvent,
  mapGraphEvent,
  needsRefresh,
  planSync,
  ProviderError,
  type ExternalEvent,
} from "./providers";

const KEY = Buffer.alloc(32, 7).toString("base64");

describe("token encryption", () => {
  it("round-trips and never stores the plain token", () => {
    const sealed = encryptToken("ya29.secret-token", KEY);
    expect(sealed).not.toContain("secret-token");
    expect(decryptToken(sealed, KEY)).toBe("ya29.secret-token");
  });
  it("uses a fresh IV every time", () => {
    expect(encryptToken("x", KEY)).not.toBe(encryptToken("x", KEY));
  });
  it("detects tampering and wrong keys", () => {
    const sealed = encryptToken("token", KEY);
    const parts = sealed.split(".");
    parts[3] = Buffer.from("other").toString("base64url");
    expect(() => decryptToken(parts.join("."), KEY)).toThrow();
    expect(() => decryptToken(sealed, Buffer.alloc(32, 9).toString("base64"))).toThrow();
  });
  it("refuses a missing or short key", () => {
    expect(() => encryptToken("x", undefined)).toThrow(/INTEGRATION_TOKEN_KEY/);
    expect(() => encryptToken("x", Buffer.alloc(16).toString("base64"))).toThrow(/32 byte/);
  });
});

describe("OAuth URLs ask for minimal scopes", () => {
  it("microsoft: read calendars only + offline access", () => {
    const u = new URL(
      authorizeUrl("microsoft", { clientId: "c", redirectUri: "http://localhost:3000/cb", state: "s", tenant: "t" }),
    );
    expect(u.pathname).toBe("/t/oauth2/v2.0/authorize");
    expect(u.searchParams.get("scope")).toBe("offline_access User.Read Calendars.Read");
    expect(u.searchParams.get("state")).toBe("s");
  });
  it("google: calendar.readonly + offline", () => {
    const u = new URL(authorizeUrl("google", { clientId: "c", redirectUri: "r", state: "s" }));
    expect(u.searchParams.get("scope")).toContain("calendar.readonly");
    expect(u.searchParams.get("access_type")).toBe("offline");
  });
});

describe("mappers", () => {
  it("Graph: UTC times, join URL, cancelled flag, skips all-day", () => {
    const e = mapGraphEvent({
      id: "AAMk",
      subject: "Họp lớp",
      start: { dateTime: "2026-12-01T02:00:00.0000000" },
      end: { dateTime: "2026-12-01T03:00:00.0000000" },
      onlineMeeting: { joinUrl: "https://teams.example/x" },
      isCancelled: true,
    });
    expect(e).toMatchObject({ externalId: "AAMk", cancelled: true, onlineUrl: "https://teams.example/x" });
    expect(e?.startsAt.toISOString()).toBe("2026-12-01T02:00:00.000Z");
    expect(
      mapGraphEvent({
        id: "x",
        isAllDay: true,
        start: { dateTime: "2026-12-01T00:00:00" },
        end: { dateTime: "2026-12-02T00:00:00" },
      }),
    ).toBeNull();
  });
  it("Google: cancelled items and all-day items", () => {
    expect(mapGoogleEvent({ id: "g1", status: "cancelled" })?.cancelled).toBe(true);
    expect(mapGoogleEvent({ id: "g2", start: { date: "2026-12-01" }, end: { date: "2026-12-02" } })).toBeNull();
    expect(
      mapGoogleEvent({
        id: "g3",
        summary: "OH",
        start: { dateTime: "2026-12-01T20:00:00+07:00" },
        end: { dateTime: "2026-12-01T21:00:00+07:00" },
      })?.startsAt.toISOString(),
    ).toBe("2026-12-01T13:00:00.000Z");
  });
  it("Discord: missing end time → 1 hour, status 4 = cancelled, non-https location ignored", () => {
    const e = mapDiscordEvent({
      id: "d1",
      guild_id: "g",
      name: "Workshop",
      scheduled_start_time: "2026-12-01T12:00:00Z",
      status: 1,
      entity_metadata: { location: "javascript:x" },
    });
    expect(e?.endsAt.toISOString()).toBe("2026-12-01T13:00:00.000Z");
    expect(e?.onlineUrl).toBe("https://discord.com/events/g/d1");
    expect(
      mapDiscordEvent({ id: "d2", guild_id: "g", name: "x", scheduled_start_time: "2026-12-01T12:00:00Z", status: 4 })
        ?.cancelled,
    ).toBe(true);
  });
});

const ev = (id: string, title = "A", cancelled = false): ExternalEvent => ({
  externalId: id,
  title,
  description: null,
  startsAt: new Date("2026-12-01T02:00:00Z"),
  endsAt: new Date("2026-12-01T03:00:00Z"),
  onlineUrl: null,
  cancelled,
});

describe("planSync (idempotency, updates, cancellations)", () => {
  it("first run creates, second identical run only skips", () => {
    const first = planSync([], [ev("1"), ev("2")]);
    expect(first.create).toHaveLength(2);
    const stored = [ev("1"), ev("2")].map((e, i) => ({ ...e, id: `db-${i}`, deleted: false }));
    expect(planSync(stored, [ev("1"), ev("2")])).toEqual({ create: [], update: [], remove: [], skipped: 2 });
  });
  it("changed title → update; cancelled at source → remove; duplicates in a page ignored", () => {
    const stored = [
      { ...ev("1"), id: "db-1", deleted: false },
      { ...ev("2"), id: "db-2", deleted: false },
    ];
    const plan = planSync(stored, [ev("1", "Đổi tên"), ev("2", "A", true), ev("1", "Đổi tên")]);
    expect(plan.update.map((u) => u.id)).toEqual(["db-1"]);
    expect(plan.remove).toEqual(["db-2"]);
    expect(plan.create).toEqual([]);
  });
  it("an event deleted locally but still at the source is restored (update)", () => {
    const plan = planSync([{ ...ev("1"), id: "db-1", deleted: true }], [ev("1")]);
    expect(plan.update.map((u) => u.id)).toEqual(["db-1"]);
  });
});

describe("fetchWithRetry", () => {
  const noSleep = async () => {};
  it("retries 429 / 5xx then succeeds", async () => {
    const statuses = [429, 503, 200];
    const calls: number[] = [];
    const res = await fetchWithRetry(
      "u",
      {},
      {
        sleep: noSleep,
        fetch: async () => {
          const s = statuses[calls.length];
          calls.push(s);
          return new Response("{}", { status: s, headers: s === 429 ? { "retry-after": "1" } : {} });
        },
      },
    );
    expect(res.status).toBe(200);
    expect(calls).toEqual([429, 503, 200]);
  });
  it("does not retry 401 (expired token) — the caller refreshes instead", async () => {
    let n = 0;
    const res = await fetchWithRetry(
      "u",
      {},
      { sleep: noSleep, fetch: async () => (n++, new Response("", { status: 401 })) },
    );
    expect(res.status).toBe(401);
    expect(n).toBe(1);
  });
  it("gives up after the retry limit on network errors", async () => {
    let n = 0;
    await expect(
      fetchWithRetry(
        "u",
        {},
        {
          retries: 2,
          sleep: noSleep,
          fetch: async () => {
            n++;
            throw new TypeError("network");
          },
        },
      ),
    ).rejects.toThrow("network");
    expect(n).toBe(3);
  });
  it("throws ProviderError when 5xx never recovers", async () => {
    await expect(
      fetchWithRetry("u", {}, { retries: 1, sleep: noSleep, fetch: async () => new Response("", { status: 500 }) }),
    ).rejects.toBeInstanceOf(ProviderError);
  });
});

describe("token expiry", () => {
  const now = new Date("2026-12-01T00:00:00Z");
  it("refreshes when missing, expired, or expiring within a minute", () => {
    expect(needsRefresh(null, now)).toBe(true);
    expect(needsRefresh(new Date("2026-12-01T00:00:30Z"), now)).toBe(true);
    expect(needsRefresh(new Date("2026-12-01T01:00:00Z"), now)).toBe(false);
  });
});
