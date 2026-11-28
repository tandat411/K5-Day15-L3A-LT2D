// Workshop registration rules. Pure → unit-tested. The caller runs this inside a transaction
// that has locked the workshop row (SELECT … FOR UPDATE), so `registeredCount` cannot change underneath.

export type RegistrationDecision = { ok: true; status: "registered" | "waitlisted" } | { ok: false; reason: string };

export function decideRegistration(input: {
  registrationOpen: boolean;
  deadline: Date | null;
  eventStartsAt: Date;
  capacity: number | null; // null = unlimited
  registeredCount: number; // current "registered" rows (not waitlisted / cancelled)
  now: Date;
}): RegistrationDecision {
  if (!input.registrationOpen) return { ok: false, reason: "Workshop đã đóng đăng ký" };
  if (input.deadline && input.now > input.deadline) return { ok: false, reason: "Đã quá hạn đăng ký" };
  if (input.now >= input.eventStartsAt) return { ok: false, reason: "Workshop đã bắt đầu" };
  if (input.capacity !== null && input.registeredCount >= input.capacity) return { ok: true, status: "waitlisted" };
  return { ok: true, status: "registered" };
}

// After someone cancels: how many people move from the waitlist to "registered" (first come, first served).
export function seatsToPromote(capacity: number | null, registeredCount: number, waitlistCount: number): number {
  if (capacity === null) return waitlistCount;
  return Math.max(0, Math.min(waitlistCount, capacity - registeredCount));
}

export function seatsLeft(capacity: number | null, registeredCount: number): number | null {
  return capacity === null ? null : Math.max(0, capacity - registeredCount);
}
