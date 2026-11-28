import { describe, expect, it } from "vitest";
import { detectImageType } from "./image-type";
import { decideRegistration, seatsLeft, seatsToPromote } from "./registration";

describe("detectImageType (magic bytes)", () => {
  it("recognises jpeg, png, webp", () => {
    expect(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe("image/jpeg");
    expect(detectImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
    const webp = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");
    expect(detectImageType(webp)).toBe("image/webp");
  });
  it("rejects files that only pretend to be images", () => {
    expect(detectImageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(detectImageType(new TextEncoder().encode("GIF89a"))).toBeNull();
    expect(detectImageType(new Uint8Array([]))).toBeNull();
  });
});

const now = new Date("2026-11-28T00:00:00Z");
const base = {
  registrationOpen: true,
  deadline: null,
  eventStartsAt: new Date("2026-11-30T02:30:00Z"),
  capacity: 2,
  registeredCount: 0,
  now,
};

describe("decideRegistration", () => {
  it("registers while seats remain", () => {
    expect(decideRegistration(base)).toEqual({ ok: true, status: "registered" });
  });
  it("waitlists when full", () => {
    expect(decideRegistration({ ...base, registeredCount: 2 })).toEqual({ ok: true, status: "waitlisted" });
  });
  it("unlimited capacity never waitlists", () => {
    expect(decideRegistration({ ...base, capacity: null, registeredCount: 999 })).toEqual({
      ok: true,
      status: "registered",
    });
  });
  it("refuses when closed, after the deadline, or once the workshop started", () => {
    expect(decideRegistration({ ...base, registrationOpen: false }).ok).toBe(false);
    expect(decideRegistration({ ...base, deadline: new Date("2026-11-27T00:00:00Z") }).ok).toBe(false);
    expect(decideRegistration({ ...base, now: new Date("2026-11-30T03:00:00Z") }).ok).toBe(false);
  });
});

describe("seats", () => {
  it("promotes from the waitlist only into free seats", () => {
    expect(seatsToPromote(2, 1, 5)).toBe(1);
    expect(seatsToPromote(2, 2, 5)).toBe(0);
    expect(seatsToPromote(null, 10, 3)).toBe(3);
  });
  it("never reports negative seats", () => {
    expect(seatsLeft(2, 5)).toBe(0);
    expect(seatsLeft(null, 5)).toBeNull();
  });
});
