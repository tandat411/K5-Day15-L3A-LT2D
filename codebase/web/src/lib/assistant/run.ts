// Schedule assistant — server side: load the asker's own data (tools), call the model once (step 5),
// check its output (step 6), log cost, and draft an admin question when official sources disagree (step 7).
import "server-only";
import { and, count, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { callModel } from "@/lib/ai";
import { aiGate, alertBudget, getAiSettings } from "@/lib/ai-config";
import { dailyLimitFor, modelFor } from "@/lib/ai-settings";
import {
  assemble,
  buildPayload,
  checkOutput,
  daysInText,
  ddmm,
  findConflicts,
  describeRange,
  readModelJson,
  SYSTEM,
  addDays,
  type Announcement,
  type AssistantAnswer,
  type Session,
  detectTopic,
  rangeFor,
  topicNoun,
  type LessonItem,
  type Topic,
  type TodoItem,
} from "@/lib/assistant/core";
import { formatVnDateTime, formatVnTime, parseVnLocal, vnDayKey, vnNow } from "@/lib/datetime";
import { env } from "@/lib/env";
import type { EventTypeKey } from "@/lib/event-schemas";
import { calendarDetails, listEvents } from "@/lib/events";
import { lessonsFor } from "@/lib/lessons";
import { listWorkshops, myRegistrationStatuses } from "@/lib/workshops";
import { can } from "@/lib/permissions";
import type { CurrentUser } from "@/lib/session";
import { activeNoticesFor, scheduleNoticesFor } from "@/lib/notices";
import { loadUser } from "@/lib/user-loader";

export type AskResult =
  | { ok: true; answer: AssistantAnswer; remaining: number; forName: string | null }
  | { ok: false; message: string; remaining?: number };

const vnMidnight = (dayKey: string) => parseVnLocal(`${dayKey}T00:00`)!;

// Questions left today: the per-role limit an admin sets in /admin/ai minus "Hỏi lịch" questions asked
// since midnight (Vietnam time). Image reading has its own budget, it does not use these.
export async function remainingToday(user: Pick<CurrentUser, "id" | "roles">): Promise<number> {
  const [settings, [{ n }]] = await Promise.all([
    getAiSettings(),
    db
      .select({ n: count() })
      .from(schema.assistantRequests)
      .where(
        and(
          eq(schema.assistantRequests.userId, user.id),
          eq(schema.assistantRequests.feature, "ask"),
          gte(schema.assistantRequests.createdAt, vnMidnight(vnNow().dayKey)),
        ),
      ),
  ]);
  return Math.max(0, dailyLimitFor(user.roles, settings) - n);
}

// Only admins may ask about someone else (looked up by email or MSSV). Everyone else: themselves only.
async function resolveTarget(asker: CurrentUser, forWhom: string | undefined) {
  const who = forWhom?.trim();
  if (!who) return { ok: true as const, target: asker };
  if (!can(asker.roles, "assistant:ask_others"))
    return { ok: false as const, message: "Bạn chỉ hỏi được lịch của chính mình" };
  const [row] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(
      and(
        isNull(schema.users.deletedAt),
        or(eq(sql`lower(${schema.users.email})`, who.toLowerCase()), eq(schema.users.studentCode, who.toUpperCase())),
      ),
    )
    .limit(1);
  const target = row ? await loadUser(row.id) : null;
  return target ? { ok: true as const, target } : { ok: false as const, message: `Không tìm thấy “${who}”` };
}

// Events of the asked kinds. Class / teaching: only mine (assigned or my lớp). Workshop, mentor duty,
// office hour, học trước: every one this person may see (visibility + khoá / level rules in SQL).
const PER_COHORT: EventTypeKey[] = ["workshop", "mentor_duty", "office_hour", "preclass"];
async function loadSessions(
  target: CurrentUser,
  from: string,
  to: string,
  now: Date,
  topic: Topic,
): Promise<Session[]> {
  const range = { from: vnMidnight(from), to: vnMidnight(addDays(to, 1)) };
  const seesAll = target.roles.includes("admin") || target.roles.includes("staff");
  const queries: ReturnType<typeof listEvents>[] = [];
  if (topic.types === null) {
    queries.push(listEvents(target, { ...range, types: [], mine: true }));
    if (!seesAll) queries.push(listEvents(target, { ...range, types: PER_COHORT, mine: false }));
  } else {
    const wanted = topic.types as EventTypeKey[];
    const own = wanted.filter((t) => !PER_COHORT.includes(t));
    const shared = wanted.filter((t) => PER_COHORT.includes(t));
    if (own.length) queries.push(listEvents(target, { ...range, types: own, mine: true }));
    if (shared.length) queries.push(listEvents(target, { ...range, types: shared, mine: false }));
  }
  const seen = new Set<string>();
  const rows = (await Promise.all(queries))
    .flat()
    .filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const limited = rows.slice(0, 40);
  const { people } = await calendarDetails(limited.map((r) => r.id));
  return limited.map((r, i) => ({
    key: `B${i + 1}`,
    eventId: r.id,
    title: r.title,
    typeLabel: r.typeLabel,
    dayKey: vnDayKey(r.startsAt),
    start: formatVnTime(r.startsAt),
    end: formatVnTime(r.endsAt),
    room: r.locationCode,
    online: !r.locationCode && !!r.onlineUrl,
    hasLink: !!r.onlineUrl,
    courseCode: r.courseCode,
    people: people.get(r.id) ?? [],
    past: r.endsAt < now,
  }));
}

// "Việc cần làm": Bảng tin notices not marked done + workshops still open that I have not registered for.
async function loadTodos(target: CurrentUser, now: Date): Promise<TodoItem[]> {
  const soon = new Date(now.getTime() + 14 * 86_400_000);
  const [notices, workshops] = await Promise.all([activeNoticesFor(target, now), listWorkshops(target, "upcoming")]);
  const open = workshops.filter(
    (w) => w.registrationOpen && w.startsAt < soon && (!w.registrationDeadline || w.registrationDeadline > now),
  );
  const mine = await myRegistrationStatuses(
    target.id,
    open.map((w) => w.id),
  );
  return [
    ...notices
      .filter((n) => !n.done)
      .map((n) => ({
        id: n.id,
        title: n.title,
        kind: n.kind,
        due: n.kind === "registration" ? formatVnDateTime(n.endsAt) : null,
        href: "/thong-bao",
      })),
    ...open
      .filter((w) => !mine.has(w.id))
      .map((w) => ({
        id: w.id,
        title: w.title,
        kind: "workshop" as const,
        due: formatVnDateTime(w.registrationDeadline ?? w.startsAt),
        href: `/workshops/${w.id}`,
      })),
  ];
}

// "Học trước" lessons for the asked days (or announced in the last 14 days when no study time is set).
async function loadLessons(target: CurrentUser, from: string, to: string, now: Date): Promise<LessonItem[]> {
  const start = vnMidnight(from);
  const end = vnMidnight(addDays(to, 1));
  const recent = new Date(now.getTime() - 14 * 86_400_000);
  return (await lessonsFor(target))
    .filter((l) => (l.startsAt ? l.startsAt >= start && l.startsAt < end : l.availableAt >= recent))
    .slice(0, 6)
    .map((l) => ({
      id: l.id,
      title: l.title,
      when: l.startsAt ? formatVnDateTime(l.startsAt) : null,
      href: `/hoc-truoc#bai-${l.id}`,
      url: l.url,
      keywords: l.aiHidden ? [] : (l.aiKeywords ?? []).slice(0, 5),
    }));
}

// A student not yet placed in a khoá / lớp has no timetable: say so instead of "không có buổi nào".
async function placementHint(target: CurrentUser): Promise<string | undefined> {
  if (!target.roles.includes("student") || target.cohort) return undefined;
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.courseMembers)
    .where(eq(schema.courseMembers.userId, target.id));
  return n
    ? "Tài khoản chưa được xếp khoá nên chưa thấy mentor duty, workshop, học trước theo khoá — liên hệ admin."
    : "Tài khoản chưa được xếp khoá / lớp nên chưa có lịch học và học trước — liên hệ admin để được xếp.";
}

// Announcements for the target's classes (or for everyone) that talk about a day in the range.
// Also used by the calendar (src/lib/event-notes.ts) so the calendar and the assistant show the same notices.
// everyCourse: admin / staff see every class, so every class announcement applies to them.
export async function loadAnnouncements(
  target: CurrentUser,
  from: string,
  to: string,
  now: Date,
  opts: { everyCourse?: boolean } = {},
): Promise<Announcement[]> {
  const courseRows = await db
    .select({ id: schema.courseMembers.courseId })
    .from(schema.courseMembers)
    .where(eq(schema.courseMembers.userId, target.id));
  const courseIds = courseRows.map((c) => c.id);
  const a = schema.announcements;
  const rows = await db
    .select({
      id: a.id,
      channel: a.channel,
      official: a.official,
      author: a.author,
      postedAt: a.postedAt,
      content: a.content,
    })
    .from(a)
    .where(
      and(
        isNull(a.deletedAt),
        lte(a.postedAt, now),
        gte(a.postedAt, vnMidnight(addDays(from, -30))),
        opts.everyCourse
          ? undefined
          : courseIds.length
            ? or(isNull(a.courseId), inArray(a.courseId, courseIds))
            : isNull(a.courseId),
        // Khoá: empty = every khoá; otherwise the asker's khoá must be listed.
        opts.everyCourse
          ? undefined
          : target.cohorts.length
            ? sql`(cardinality(${a.cohorts}) = 0 or ${a.cohorts} && array[${sql.join(
                target.cohorts.map((c) => sql`${c}`),
                sql`, `,
              )}]::text[])`
            : sql`cardinality(${a.cohorts}) = 0`,
      ),
    )
    .orderBy(a.postedAt)
    .limit(200);
  // "Thay đổi lịch" notices from the Bảng tin count as official sources as well.
  const notices = await scheduleNoticesFor(target, vnMidnight(addDays(from, -30)), now);
  const all = [
    ...rows,
    ...notices.map((x) => ({
      id: x.id,
      channel: "app" as const,
      official: true,
      author: "Bảng tin",
      postedAt: x.startsAt,
      content: `${x.title}. ${x.body}`,
    })),
  ].sort((p, q) => p.postedAt.getTime() - q.postedAt.getTime());
  return all
    .map((r) => {
      const postedDayKey = vnDayKey(r.postedAt);
      return { ...r, postedDayKey, days: daysInText(r.content, postedDayKey) };
    })
    .filter((r) => r.days.some((d) => d >= from && d <= to))
    .slice(0, 30)
    .map((r, i) => ({
      key: `TB${i + 1}`,
      id: r.id,
      channel: r.channel,
      official: r.official,
      author: r.author,
      postedAt: `${ddmm(r.postedDayKey)} ${formatVnTime(r.postedAt)}`,
      postedDayKey: r.postedDayKey,
      content: r.content.slice(0, 2000),
      days: r.days,
    }));
}

export async function askAssistant(asker: CurrentUser, question: string, forWhom?: string): Promise<AskResult> {
  if (!can(asker.roles, "assistant:ask")) return { ok: false, message: "Tài khoản chưa được dùng trợ lý" };
  const remaining = await remainingToday(asker);
  if (remaining <= 0) return { ok: false, message: "Bạn đã dùng hết lượt hỏi hôm nay, mai thử lại nhé.", remaining };
  const t = await resolveTarget(asker, forWhom);
  if (!t.ok) return { ok: false, message: t.message, remaining };
  const target = t.target;

  // Steps 1–4 (code + read-only tools)
  const { now, dayKey, label: todayLabel } = vnNow();
  // Which features the question is about decides where code looks (timetable, mentor duty, office hour,
  // workshop, học trước, Bảng tin); the model only reads what is loaded here.
  const topic = detectTopic(question);
  const range = rangeFor(question, dayKey, topic);
  const rangeLabel = describeRange(range);
  const wantSchedule = topic.types === null || topic.types.length > 0;
  const [sessions, anns, knownRooms, todos, lessons, hint] = await Promise.all([
    wantSchedule ? loadSessions(target, range.from, range.to, now, topic) : Promise.resolve([]),
    wantSchedule ? loadAnnouncements(target, range.from, range.to, now) : Promise.resolve([]),
    db.select({ code: schema.locations.code }).from(schema.locations),
    topic.todo ? loadTodos(target, now) : Promise.resolve(null),
    topic.preclass ? loadLessons(target, range.from, range.to, now) : Promise.resolve(null),
    placementHint(target),
  ]);
  const conflicts = findConflicts(sessions, anns);

  // Step 5 (AI) — skipped when there is nothing to read; step 6 checks whatever comes back.
  const started = Date.now();
  let outcome = "fake";
  let violations: string[] = [];
  let reply: Awaited<ReturnType<typeof callModel>> = null;
  let model: ReturnType<typeof readModelJson> = null;
  let fallbackReason: string | undefined;
  // Admin switches (/admin/ai): feature off or monthly token budget used up → no model call.
  const gate = sessions.length || anns.length ? await aiGate("ask") : null;
  if (gate && !gate.ok) {
    outcome = gate.reason === "no_key" ? "fake" : gate.reason;
    fallbackReason =
      gate.reason === "off"
        ? "AI đang tắt — trả lời theo thời khoá biểu, chưa đọc nội dung thông báo"
        : gate.reason === "budget"
          ? "AI tạm dừng vì đã dùng hết ngân sách tháng — trả lời theo thời khoá biểu"
          : "chưa cấu hình AI — trả lời theo thời khoá biểu, chưa đọc nội dung thông báo";
  }
  if (gate?.ok) {
    try {
      reply = await callModel(
        SYSTEM,
        buildPayload({ question, nowLabel: todayLabel, rangeLabel, sessions, anns, conflicts }),
        { model: modelFor("ask", gate.settings) },
      );
      if (!reply) fallbackReason = "chưa cấu hình AI — trả lời theo thời khoá biểu, chưa đọc nội dung thông báo";
      else {
        model = readModelJson(reply.text, new Set(sessions.map((s) => s.key)), new Set(anns.map((a) => a.key)));
        if (!model) {
          outcome = "fallback_no_json";
          fallbackReason = "AI chưa trả lời được — đang dùng thời khoá biểu";
        } else {
          violations = checkOutput([model.summary, ...[...model.sessions.values()].map((s) => s.change ?? "")], {
            question,
            sessions,
            anns,
            knownRooms: knownRooms.map((r) => r.code),
          });
          if (violations.length) {
            outcome = "fallback_guard";
            fallbackReason = "câu trả lời của AI có thông tin không kiểm được — đang dùng thời khoá biểu";
            model = null;
          } else outcome = "ai";
        }
      }
    } catch {
      outcome = "fallback_error";
      fallbackReason = "không kết nối được AI — đang dùng thời khoá biểu";
    }
  }

  // Step 7: disagreement → a DRAFT for an admin (only for a student asking about themselves).
  let escalated = false;
  const needsAdmin = conflicts.length > 0 || !!model?.askAdmin.needed;
  if (needsAdmin && target.id === asker.id) {
    const key = conflicts[0]?.key ?? model?.askAdmin.key;
    const s = sessions.find((x) => x.key === key) ?? sessions[0];
    const reason = conflicts[0]?.reason ?? (model?.askAdmin.reason || "thông tin chưa thống nhất");
    escalated = await draftForAdmin(target, s, reason);
  }

  await db.insert(schema.assistantRequests).values({
    userId: asker.id,
    targetUserId: target.id === asker.id ? null : target.id,
    feature: "ask",
    provider: reply ? env().MODEL_PROVIDER : "fake",
    model: reply?.model ?? null,
    tokensIn: reply?.tokensIn ?? 0,
    tokensOut: reply?.tokensOut ?? 0,
    latencyMs: Date.now() - started,
    outcome: reply ? outcome : sessions.length || anns.length ? outcome : "empty",
    violations: violations.length ? violations : null,
  });

  if (reply && gate?.ok) await alertBudget(gate.settings).catch(() => undefined);

  const answer = assemble({
    rangeLabel,
    noun: topicNoun(topic.types),
    noSchedule: !wantSchedule,
    todos,
    lessons,
    hint,
    sessions,
    anns,
    conflicts,
    model,
    fallbackReason,
    escalated,
  });
  return { ok: true, answer, remaining: remaining - 1, forName: target.id === asker.id ? null : target.name };
}

// One pending draft per (student, session): asking again does not spam the admin queue.
async function draftForAdmin(student: CurrentUser, s: Session | undefined, reason: string) {
  const e = schema.assistantEscalations;
  if (s) {
    const [existing] = await db
      .select({ id: e.id })
      .from(e)
      .where(and(eq(e.userId, student.id), eq(e.eventId, s.eventId), eq(e.status, "pending")))
      .limit(1);
    if (existing) return true;
  }
  const what = s ? `buổi “${s.title}” ${ddmm(s.dayKey)} ${s.start}–${s.end}` : "lịch học";
  await db.insert(e).values({
    userId: student.id,
    eventId: s?.eventId ?? null,
    reason,
    draft: `[Nháp — CHỜ ADMIN DUYỆT, chưa gửi] ${student.name} hỏi về ${what}: ${reason}. Nhờ admin xác nhận thông tin chính thức.`,
  });
  return true;
}
