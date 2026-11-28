// Assignments ("việc được giao"): admin plans and assigns; coaches / mentors accept, decline with a
// reason, or sign up for open shifts. Every rule is checked here on the server.
import "server-only";
import { and, asc, count, eq, gt, gte, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { formatVnRange } from "@/lib/datetime";
import { canSignup, CANCEL_SIGNUP_MIN_HOURS } from "@/lib/notify-rules";
import { enqueuePush } from "@/lib/outbox";
import type { CurrentUser } from "@/lib/session";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Role = (typeof schema.assigneeRole.enumValues)[number];
const a = schema.eventAssignees;
const ev = schema.events;

// Replace the assignee list WITHOUT losing confirmations: keep people still listed, add new ones as
// "pending", remove the rest. If the time changed, accepted people must confirm again.
export async function syncAssignees(
  tx: Tx,
  eventId: string,
  userIds: string[],
  role: Role,
  opts: { timeChanged: boolean },
): Promise<{ added: string[]; reconfirm: string[] }> {
  const existing = await tx
    .select({ id: a.id, userId: a.userId, status: a.status })
    .from(a)
    .where(eq(a.eventId, eventId));
  const keep = new Set(userIds);
  const gone = existing.filter((e) => !keep.has(e.userId)).map((e) => e.id);
  if (gone.length) await tx.delete(a).where(inArray(a.id, gone));
  const have = new Set(existing.map((e) => e.userId));
  const added = userIds.filter((u) => !have.has(u));
  if (added.length) await tx.insert(a).values(added.map((userId) => ({ eventId, userId, roleInEvent: role })));
  let reconfirm: string[] = [];
  if (opts.timeChanged) {
    const back = existing.filter((e) => keep.has(e.userId) && e.status === "accepted");
    if (back.length) {
      await tx
        .update(a)
        .set({ status: "pending", respondedAt: null, updatedAt: new Date() })
        .where(
          inArray(
            a.id,
            back.map((e) => e.id),
          ),
        );
      reconfirm = back.map((e) => e.userId);
    }
  }
  return { added, reconfirm };
}

// Push (via outbox) to people who were just given a job or whose job changed time.
export async function notifyAssigned(eventId: string, added: string[], reconfirm: string[]) {
  if (!added.length && !reconfirm.length) return;
  const [e] = await db
    .select({ title: ev.title, startsAt: ev.startsAt, endsAt: ev.endsAt, room: schema.locations.code })
    .from(ev)
    .leftJoin(schema.locations, eq(ev.locationId, schema.locations.id))
    .where(eq(ev.id, eventId));
  if (!e || e.endsAt < new Date()) return;
  const when = `${formatVnRange(e.startsAt, e.endsAt)}${e.room ? ` · ${e.room}` : ""}`;
  const stamp = e.startsAt.toISOString();
  await enqueuePush([
    ...added.map((userId) => ({
      userId,
      title: `Bạn được giao: ${e.title}`,
      body: `${when}. Mở app để nhận ca.`,
      url: "/viec",
      dedupeKey: `assign:${eventId}:${userId}:${stamp}`,
    })),
    ...reconfirm.map((userId) => ({
      userId,
      title: `Ca đổi giờ: ${e.title}`,
      body: `${when}. Xác nhận lại giúp admin.`,
      url: "/viec",
      dedupeKey: `reconfirm:${eventId}:${userId}:${stamp}`,
    })),
  ]);
}

const SIGNUP_ROLE: Record<string, Role> = {
  mentor: "mentor",
  lab_coach: "lab_coach",
  lecturer: "instructor",
  staff: "owner",
};

export type TaskResult = { ok: boolean; message: string };

export async function respondAssignment(
  user: CurrentUser,
  assignmentId: string,
  decision: "accepted" | "declined",
  note: string,
): Promise<TaskResult> {
  if (decision === "declined" && note.trim().length < 3)
    return { ok: false, message: "Ghi lý do báo bận (ít nhất 3 ký tự)" };
  const [row] = await db
    .select({ id: a.id, eventId: a.eventId, endsAt: ev.endsAt })
    .from(a)
    .innerJoin(ev, eq(a.eventId, ev.id))
    .where(and(eq(a.id, assignmentId), eq(a.userId, user.id), isNull(ev.deletedAt)));
  if (!row) return { ok: false, message: "Không tìm thấy việc này" }; // not theirs → same answer
  if (row.endsAt < new Date()) return { ok: false, message: "Ca đã kết thúc" };
  await db
    .update(a)
    .set({
      status: decision,
      note: decision === "declined" ? note.trim().slice(0, 300) : null,
      respondedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(a.id, row.id));
  await writeAudit({
    actorUserId: user.id,
    action: `assignment.${decision}`,
    entityType: "event",
    entityId: row.eventId,
  });
  return { ok: true, message: decision === "accepted" ? "Đã nhận ca" : "Đã báo bận — admin sẽ sắp xếp người khác" };
}

// Self sign-up for an open shift. The event row is locked so two people cannot take the last slot.
export async function signupShift(user: CurrentUser, eventId: string): Promise<TaskResult> {
  const role = user.roles.map((r) => SIGNUP_ROLE[r]).find(Boolean);
  return db.transaction(async (tx) => {
    const [e] = await tx
      .select({ id: ev.id, signupSlots: ev.signupSlots, startsAt: ev.startsAt })
      .from(ev)
      .where(and(eq(ev.id, eventId), isNull(ev.deletedAt)))
      .for("update");
    if (!e) return { ok: false, message: "Ca không tồn tại" };
    const [{ taken }] = await tx
      .select({ taken: count() })
      .from(a)
      .where(and(eq(a.eventId, eventId), ne(a.status, "declined")));
    const [mine] = await tx
      .select({ id: a.id })
      .from(a)
      .where(and(eq(a.eventId, eventId), eq(a.userId, user.id)));
    const check = canSignup({
      roles: user.roles,
      signupSlots: e.signupSlots,
      taken,
      alreadyAssigned: !!mine,
      startsAt: e.startsAt,
      now: new Date(),
    });
    if (!check.ok) return { ok: false, message: check.reason };
    await tx.insert(a).values({
      eventId,
      userId: user.id,
      roleInEvent: role ?? "owner",
      status: "accepted",
      selfSignup: true,
      respondedAt: new Date(),
    });
    await writeAudit({ actorUserId: user.id, action: "assignment.signup", entityType: "event", entityId: eventId });
    return { ok: true, message: "Đã đăng ký ca" };
  });
}

// A self sign-up can be withdrawn until 24 h before; later the person must "Báo bận" so admin knows.
export async function cancelSignup(user: CurrentUser, assignmentId: string): Promise<TaskResult> {
  const [row] = await db
    .select({ id: a.id, eventId: a.eventId, selfSignup: a.selfSignup, startsAt: ev.startsAt })
    .from(a)
    .innerJoin(ev, eq(a.eventId, ev.id))
    .where(and(eq(a.id, assignmentId), eq(a.userId, user.id)));
  if (!row || !row.selfSignup) return { ok: false, message: "Chỉ huỷ được ca bạn tự đăng ký" };
  if (row.startsAt.getTime() - Date.now() < CANCEL_SIGNUP_MIN_HOURS * 3_600_000)
    return { ok: false, message: "Còn dưới 24 giờ — hãy bấm “Báo bận” để admin biết" };
  await db.delete(a).where(eq(a.id, row.id));
  await writeAudit({
    actorUserId: user.id,
    action: "assignment.cancel_signup",
    entityType: "event",
    entityId: row.eventId,
  });
  return { ok: true, message: "Đã huỷ đăng ký ca" };
}

const eventCols = {
  eventId: ev.id,
  title: ev.title,
  startsAt: ev.startsAt,
  endsAt: ev.endsAt,
  typeKey: schema.eventTypes.key,
  typeLabel: schema.eventTypes.label,
  color: schema.eventTypes.color,
  room: schema.locations.code,
  onlineUrl: ev.onlineUrl,
  signupSlots: ev.signupSlots,
};

// My jobs: upcoming + the last 14 days.
export async function myAssignments(userId: string) {
  return db
    .select({ id: a.id, status: a.status, selfSignup: a.selfSignup, note: a.note, ...eventCols })
    .from(a)
    .innerJoin(ev, eq(a.eventId, ev.id))
    .innerJoin(schema.eventTypes, eq(ev.eventTypeId, schema.eventTypes.id))
    .leftJoin(schema.locations, eq(ev.locationId, schema.locations.id))
    .where(and(eq(a.userId, userId), isNull(ev.deletedAt), gt(ev.endsAt, new Date(Date.now() - 14 * 86_400_000))))
    .orderBy(asc(ev.startsAt))
    .limit(200);
}

// Open shifts with free slots that this person has not joined yet.
export async function openShifts(userId: string) {
  const taken = sql<number>`(select count(*)::int from ${a} x where x.event_id = ${ev.id} and x.status <> 'declined')`;
  const rows = await db
    .select({ ...eventCols, taken })
    .from(ev)
    .innerJoin(schema.eventTypes, eq(ev.eventTypeId, schema.eventTypes.id))
    .leftJoin(schema.locations, eq(ev.locationId, schema.locations.id))
    .where(
      and(
        isNull(ev.deletedAt),
        sql`${ev.signupSlots} is not null`,
        gt(ev.startsAt, new Date()),
        sql`not exists (select 1 from ${a} y where y.event_id = ${ev.id} and y.user_id = ${userId})`,
      ),
    )
    .orderBy(asc(ev.startsAt))
    .limit(100);
  return rows.filter((r) => r.taken < (r.signupSlots ?? 0));
}

// Admin: upcoming jobs that need attention (next 14 days).
export async function staffingIssues() {
  const now = new Date();
  const rows = await db
    .select({
      ...eventCols,
      people: sql<{ name: string; status: string; note: string | null }[]>`coalesce((
        select json_agg(json_build_object('name', u.name, 'status', x.status, 'note', x.note) order by u.name)
        from ${a} x join ${schema.users} u on u.id = x.user_id where x.event_id = ${ev.id}), '[]'::json)`,
    })
    .from(ev)
    .innerJoin(schema.eventTypes, eq(ev.eventTypeId, schema.eventTypes.id))
    .leftJoin(schema.locations, eq(ev.locationId, schema.locations.id))
    .where(
      and(
        isNull(ev.deletedAt),
        gte(ev.startsAt, now),
        lt(ev.startsAt, new Date(now.getTime() + 14 * 86_400_000)),
        inArray(schema.eventTypes.key, ["mentor_duty", "office_hour", "workshop", "class", "teaching"]),
      ),
    )
    .orderBy(asc(ev.startsAt))
    .limit(300);
  return rows
    .map((r) => {
      const active = r.people.filter((p) => p.status !== "declined");
      const problems: string[] = [];
      if (["mentor_duty", "office_hour"].includes(r.typeKey) && active.length === 0) problems.push("Chưa có người");
      if (r.people.some((p) => p.status === "declined")) problems.push("Có người báo bận");
      if (r.people.some((p) => p.status === "pending") && r.startsAt.getTime() - now.getTime() < 86_400_000)
        problems.push("Chưa xác nhận, còn < 24 giờ");
      if (r.signupSlots != null && active.length < r.signupSlots)
        problems.push(`Còn ${r.signupSlots - active.length} chỗ trống`);
      return { ...r, problems };
    })
    .filter((r) => r.problems.length);
}

// Worker: tell admins about jobs still unconfirmed 24 h before (once per event).
export async function alertUnconfirmed(now = new Date()) {
  const rows = await db
    .selectDistinct({ eventId: ev.id, title: ev.title, startsAt: ev.startsAt })
    .from(a)
    .innerJoin(ev, eq(a.eventId, ev.id))
    .where(
      and(
        eq(a.status, "pending"),
        isNull(ev.deletedAt),
        gt(ev.startsAt, now),
        lt(ev.startsAt, new Date(now.getTime() + 86_400_000)),
      ),
    );
  if (!rows.length) return 0;
  const admins = await db
    .select({ id: schema.userRoles.userId })
    .from(schema.userRoles)
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .where(eq(schema.roles.key, "admin"));
  return enqueuePush(
    rows.flatMap((r) =>
      admins.map((ad) => ({
        userId: ad.id,
        title: `Chưa có người nhận ca: ${r.title}`,
        body: `${formatVnRange(r.startsAt, r.startsAt)} — còn dưới 24 giờ.`,
        url: "/admin/shifts",
        dedupeKey: `unconfirmed:${r.eventId}:${ad.id}`,
      })),
    ),
    now,
  );
}

// Badge in the navigation: upcoming jobs waiting for my answer.
export async function countPendingTasks(userId: string) {
  const [{ n }] = await db
    .select({ n: count() })
    .from(a)
    .innerJoin(ev, eq(a.eventId, ev.id))
    .where(and(eq(a.userId, userId), eq(a.status, "pending"), isNull(ev.deletedAt), gt(ev.endsAt, new Date())));
  return n;
}
