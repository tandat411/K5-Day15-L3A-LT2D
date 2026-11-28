// Notices (Bảng tin & nhắc đăng ký): admin → users. Forms live in another system; here we only show
// the notice to its audience between startsAt and endsAt, remind people who have not marked
// "đã đăng ký xong", and tell admins who is still missing.
import "server-only";
import { and, count, desc, eq, exists, gt, inArray, isNull, lte, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { formatVnDateTime } from "@/lib/datetime";
import { dueReminderSteps, inAudience, type Audience, type AudienceMember } from "@/lib/notify-rules";
import { enqueuePush } from "@/lib/outbox";

const n = schema.notices;
const r = schema.noticeReceipts;
const u = schema.users;

export async function memberOf(userId: string, roles: string[]): Promise<AudienceMember> {
  const [[row], courses] = await Promise.all([
    db.select({ cohort: u.cohort, level: u.level }).from(u).where(eq(u.id, userId)),
    db
      .select({ id: schema.courseMembers.courseId })
      .from(schema.courseMembers)
      .where(eq(schema.courseMembers.userId, userId)),
  ]);
  return { cohort: row?.cohort ?? null, level: row?.level ?? null, courseIds: courses.map((c) => c.id), roles };
}

// Users in an audience, as SQL on the users table (counts, reminders).
export function audienceWhere(a: Audience): SQL | undefined {
  return and(
    isNull(u.deletedAt),
    a.cohorts.length ? inArray(u.cohort, a.cohorts) : undefined,
    a.levels.length ? inArray(u.level, a.levels) : undefined,
    a.courseIds.length
      ? exists(
          db
            .select({ one: sql`1` })
            .from(schema.courseMembers)
            .where(and(eq(schema.courseMembers.userId, u.id), inArray(schema.courseMembers.courseId, a.courseIds))),
        )
      : undefined,
    a.roles.length
      ? exists(
          db
            .select({ one: sql`1` })
            .from(schema.userRoles)
            .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
            .where(and(eq(schema.userRoles.userId, u.id), inArray(schema.roles.key, a.roles))),
        )
      : undefined,
  );
}

export async function audienceSize(a: Audience) {
  const [{ total }] = await db.select({ total: count() }).from(u).where(audienceWhere(a));
  return total;
}

export type MyNotice = {
  id: string;
  title: string;
  body: string;
  kind: "info" | "registration" | "schedule_change";
  importance: "normal" | "important" | "urgent";
  linkUrl: string | null;
  startsAt: Date;
  endsAt: Date;
  pinned: boolean;
  seen: boolean;
  done: boolean;
};

// Notices visible to this person right now, most urgent first.
export async function activeNoticesFor(user: { id: string; roles: string[] }, now = new Date()): Promise<MyNotice[]> {
  const [rows, member] = await Promise.all([
    db
      .select({
        id: n.id,
        title: n.title,
        body: n.body,
        kind: n.kind,
        importance: n.importance,
        linkUrl: n.linkUrl,
        startsAt: n.startsAt,
        endsAt: n.endsAt,
        pinned: n.pinned,
        audience: n.audience,
        seenAt: r.seenAt,
        doneAt: r.doneAt,
      })
      .from(n)
      .leftJoin(r, and(eq(r.noticeId, n.id), eq(r.userId, user.id)))
      .where(and(isNull(n.deletedAt), lte(n.startsAt, now), gt(n.endsAt, now)))
      .orderBy(desc(n.pinned), n.endsAt)
      .limit(100),
    memberOf(user.id, user.roles),
  ]);
  const weight = { urgent: 0, important: 1, normal: 2 };
  return rows
    .filter((x) => inAudience(x.audience, member))
    .map((x) => ({
      id: x.id,
      title: x.title,
      body: x.body,
      kind: x.kind,
      importance: x.importance,
      linkUrl: x.linkUrl,
      startsAt: x.startsAt,
      endsAt: x.endsAt,
      pinned: x.pinned,
      seen: !!x.seenAt,
      done: !!x.doneAt,
    }))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || weight[a.importance] - weight[b.importance]);
}

export async function markSeen(userId: string, noticeIds: string[]) {
  if (!noticeIds.length) return;
  await db
    .insert(r)
    .values(noticeIds.map((noticeId) => ({ noticeId, userId, seenAt: new Date() })))
    .onConflictDoUpdate({ target: [r.noticeId, r.userId], set: { seenAt: sql`coalesce(${r.seenAt}, now())` } });
}

export async function setDone(userId: string, noticeId: string, done: boolean) {
  await db
    .insert(r)
    .values({ noticeId, userId, seenAt: new Date(), doneAt: done ? new Date() : null })
    .onConflictDoUpdate({
      target: [r.noticeId, r.userId],
      set: { doneAt: done ? new Date() : null, updatedAt: new Date() },
    });
}

// Admin list with progress (audience size, seen, done).
export async function noticesForAdmin() {
  const rows = await db
    .select({
      id: n.id,
      title: n.title,
      kind: n.kind,
      importance: n.importance,
      startsAt: n.startsAt,
      endsAt: n.endsAt,
      pinned: n.pinned,
      push: n.push,
      linkUrl: n.linkUrl,
      audience: n.audience,
      seen: sql<number>`(select count(*)::int from ${r} x where x.notice_id = ${n.id} and x.seen_at is not null)`,
      done: sql<number>`(select count(*)::int from ${r} x where x.notice_id = ${n.id} and x.done_at is not null)`,
    })
    .from(n)
    .where(isNull(n.deletedAt))
    .orderBy(desc(n.startsAt))
    .limit(100);
  return Promise.all(rows.map(async (x) => ({ ...x, size: await audienceSize(x.audience) })));
}

// People in the audience who have not marked done (for reminders and the admin list).
export async function notDoneUsers(noticeId: string, audience: Audience) {
  return db
    .select({ id: u.id, name: u.name, email: u.email })
    .from(u)
    .where(
      and(
        audienceWhere(audience),
        sql`not exists (select 1 from ${r} x where x.notice_id = ${noticeId} and x.user_id = ${u.id} and x.done_at is not null)`,
      ),
    )
    .orderBy(u.name)
    .limit(5000);
}

// Worker (every 5 min): "new notice" push once, deadline reminders to people not done,
// and for important notices a list for admins 24 h before the deadline.
export async function planNoticeReminders(now = new Date()) {
  const active = await db
    .select()
    .from(n)
    .where(and(isNull(n.deletedAt), eq(n.push, true), lte(n.startsAt, now), gt(n.endsAt, now)));
  let queued = 0;
  for (const x of active) {
    const url = "/thong-bao";
    const everyone = await db.select({ id: u.id }).from(u).where(audienceWhere(x.audience));
    // The "new notice" push only within 24 h of it appearing (a notice edited later does not re-blast).
    if (now.getTime() - x.startsAt.getTime() < 86_400_000) {
      queued += await enqueuePush(
        everyone.map((p) => ({
          userId: p.id,
          title: x.kind === "registration" ? `Cần đăng ký: ${x.title}` : x.title,
          body: x.kind === "registration" ? `Hạn chót ${formatVnDateTime(x.endsAt)}.` : x.body.slice(0, 160),
          url,
          dedupeKey: `notice:${x.id}:open:${p.id}`,
        })),
        now,
      );
    }
    if (x.kind !== "registration") continue;
    const steps = dueReminderSteps(x.importance, x.endsAt, x.startsAt, now);
    if (!steps.length) continue;
    const missing = await notDoneUsers(x.id, x.audience);
    for (const h of steps) {
      queued += await enqueuePush(
        missing.map((p) => ({
          userId: p.id,
          title: `Nhắc đăng ký: ${x.title}`,
          body: `Còn ${h >= 24 ? `${h / 24} ngày` : `${h} giờ`} — hạn ${formatVnDateTime(x.endsAt)}. Đăng ký xong thì bấm “Tôi đã đăng ký xong”.`,
          url,
          dedupeKey: `notice:${x.id}:h${h}:${p.id}`,
        })),
        now,
      );
      if (h === 24 && x.importance !== "normal" && missing.length) {
        const admins = await db
          .select({ id: schema.userRoles.userId })
          .from(schema.userRoles)
          .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
          .where(eq(schema.roles.key, "admin"));
        queued += await enqueuePush(
          admins.map((ad) => ({
            userId: ad.id,
            title: `${missing.length} người chưa đăng ký: ${x.title}`,
            body: "Còn 1 ngày tới hạn. Xem danh sách và nhắc lại ở trang Bảng tin.",
            url: "/admin/notices",
            dedupeKey: `notice:${x.id}:admin24:${ad.id}`,
          })),
          now,
        );
      }
    }
  }
  return queued;
}

// Admin button "Nhắc lại người chưa xong" (new dedupe key each time, still behind quiet hours).
export async function remindNotDone(noticeId: string) {
  const [x] = await db
    .select()
    .from(n)
    .where(and(eq(n.id, noticeId), isNull(n.deletedAt)));
  if (!x) return 0;
  const missing = await notDoneUsers(x.id, x.audience);
  const stamp = Date.now();
  return enqueuePush(
    missing.map((p) => ({
      userId: p.id,
      title: `Nhắc đăng ký: ${x.title}`,
      body: `Hạn ${formatVnDateTime(x.endsAt)}. Đăng ký xong thì bấm “Tôi đã đăng ký xong”.`,
      url: "/thong-bao",
      dedupeKey: `notice:${x.id}:manual${stamp}:${p.id}`,
    })),
  );
}

// "Thay đổi lịch" notices are official sources for the "Hỏi lịch" assistant.
export async function scheduleNoticesFor(user: { id: string; roles: string[] }, since: Date, now = new Date()) {
  const [rows, member] = await Promise.all([
    db
      .select({ id: n.id, title: n.title, body: n.body, startsAt: n.startsAt, audience: n.audience })
      .from(n)
      .where(and(isNull(n.deletedAt), eq(n.kind, "schedule_change"), lte(n.startsAt, now), gt(n.startsAt, since)))
      .limit(50),
    memberOf(user.id, user.roles),
  ]);
  return rows.filter((x) => inAudience(x.audience, member));
}
