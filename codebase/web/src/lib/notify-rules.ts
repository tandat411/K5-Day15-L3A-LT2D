// Pure rules for assignments, notices and pushes (no DB) — unit-tested in notify-rules.test.ts.

// ----------------------------------------------------------------- quiet hours (Vietnam time)
export const QUIET_START = 23; // 23:00
export const QUIET_END = 7; // 07:00
const VN_MS = 7 * 3_600_000;

// When a push created at `now` may actually be sent: inside 23:00–07:00 it waits until 07:00.
export function sendAfter(now: Date): Date {
  const vn = new Date(now.getTime() + VN_MS);
  const h = vn.getUTCHours();
  if (h >= QUIET_END && h < QUIET_START) return now;
  const next = new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate(), QUIET_END) - VN_MS);
  return h >= QUIET_START ? new Date(next.getTime() + 86_400_000) : next;
}

// Several due messages for one person become one push ("Bạn có 3 việc…").
export type Push = { title: string; body: string; url: string };
export function digest(messages: Push[]): Push {
  if (messages.length === 1) return messages[0];
  const titles = messages.map((m) => `• ${m.title}`).slice(0, 4);
  if (messages.length > 4) titles.push(`… và ${messages.length - 4} việc khác`);
  return { title: `Bạn có ${messages.length} việc cần xem`, body: titles.join("\n"), url: "/dashboard" };
}

// ----------------------------------------------------------------- audience
export type Audience = { cohorts: string[]; levels: string[]; courseIds: string[]; roles: string[] };
export type AudienceMember = { cohort: string | null; level: string | null; courseIds: string[]; roles: string[] };

// AND across dimensions, OR inside one dimension; an empty dimension means "everyone".
export function inAudience(a: Audience, u: AudienceMember): boolean {
  if (a.cohorts.length && !(u.cohort && a.cohorts.includes(u.cohort))) return false;
  if (a.levels.length && !(u.level && a.levels.includes(u.level))) return false;
  if (a.courseIds.length && !u.courseIds.some((c) => a.courseIds.includes(c))) return false;
  if (a.roles.length && !u.roles.some((r) => a.roles.includes(r))) return false;
  return true;
}

export function describeAudience(a: Audience, names: { courses: Map<string, string>; roles: (k: string) => string }) {
  const parts = [
    a.cohorts.length ? `Khóa ${a.cohorts.join(", ")}` : null,
    a.levels.length ? `Level ${a.levels.join(", ")}` : null,
    a.courseIds.length ? `Lớp ${a.courseIds.map((id) => names.courses.get(id) ?? "?").join(", ")}` : null,
    a.roles.length ? a.roles.map(names.roles).join(", ") : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Tất cả người dùng";
}

// ----------------------------------------------------------------- registration reminders
// Hours before the deadline when people who have NOT marked "done" get a reminder.
export const REMIND_BEFORE_HOURS = { normal: [72, 24], important: [72, 24, 3], urgent: [72, 24, 3] } as const;

// Which reminder steps are due now (the worker runs every 5 minutes; a step fires once thanks to the
// outbox dedupe key). Steps whose moment is already more than 6 h past are skipped — no stale bursts.
export function dueReminderSteps(
  importance: keyof typeof REMIND_BEFORE_HOURS,
  endsAt: Date,
  startsAt: Date,
  now: Date,
): number[] {
  if (now >= endsAt || now < startsAt) return [];
  return REMIND_BEFORE_HOURS[importance].filter((h) => {
    const at = endsAt.getTime() - h * 3_600_000;
    return at <= now.getTime() && now.getTime() - at < 6 * 3_600_000 && at >= startsAt.getTime();
  });
}

// ----------------------------------------------------------------- shifts
export const SIGNUP_ROLES = ["mentor", "lab_coach", "lecturer", "staff"] as const;
export const CANCEL_SIGNUP_MIN_HOURS = 24; // later than this: "Báo bận" so an admin can react

export function canSignup(input: {
  roles: readonly string[];
  signupSlots: number | null;
  taken: number; // assignees not declined
  alreadyAssigned: boolean;
  startsAt: Date;
  now: Date;
}): { ok: true } | { ok: false; reason: string } {
  if (input.signupSlots == null) return { ok: false, reason: "Ca này không mở đăng ký" };
  if (!input.roles.some((r) => (SIGNUP_ROLES as readonly string[]).includes(r)))
    return { ok: false, reason: "Chỉ coach, lab coach, mentor, giảng viên mới đăng ký ca" };
  if (input.startsAt <= input.now) return { ok: false, reason: "Ca đã bắt đầu" };
  if (input.alreadyAssigned) return { ok: false, reason: "Bạn đã có trong ca này" };
  if (input.taken >= input.signupSlots) return { ok: false, reason: "Ca đã đủ người" };
  return { ok: true };
}
