// Pre-class lessons ("Học trước") — server side. Rules (payload, signature, AI prompt / parsing) live in
// lesson-rules.ts. Flow for every new or changed lesson:
//   save (idempotent by source + external id) → "Học trước" calendar event for its khoá → push to the
//   students of that khoá (outbox: quiet hours, dedupe) → AI key points + YouTube searches (after the
//   response, retried by the worker when it fails).
import "server-only";
import { and, arrayOverlaps, desc, eq, gte, inArray, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { callModel } from "@/lib/ai";
import { aiGate, alertBudget } from "@/lib/ai-config";
import { modelFor } from "@/lib/ai-settings";
import { formatVnDateTime } from "@/lib/datetime";
import { env } from "@/lib/env";
import { lessonHash, lessonPrompt, LESSON_SYSTEM, readLessonAi, type LessonInput } from "@/lib/lesson-rules";
import { enqueuePush } from "@/lib/outbox";
import type { CurrentUser } from "@/lib/session";

const l = schema.lessons;
const EVENT_MINUTES = 30;

export type UpsertResult = { status: "created" | "updated" | "unchanged"; id: string };

export async function upsertLesson(
  input: LessonInput,
  source: "preclass" | "manual",
  actorId: string | null,
): Promise<UpsertResult> {
  const hash = lessonHash(input);
  const [existing] = await db
    .select()
    .from(l)
    .where(and(eq(l.source, source), eq(l.externalId, input.externalId)))
    .limit(1);
  const audienceSame =
    existing &&
    existing.cohorts.join() === input.cohorts.join() &&
    existing.levels.join() === [...input.levels].sort().join();
  if (existing && existing.contentHash === hash && audienceSame) return { status: "unchanged", id: existing.id };

  const values = {
    title: input.title,
    url: input.url,
    content: input.content || null,
    contentHash: hash,
    cohorts: input.cohorts,
    levels: [...input.levels].sort(),
    availableAt: input.availableAt ?? existing?.availableAt ?? new Date(),
    startsAt: input.startsAt,
    endsAt: input.endsAt,
  };
  const contentChanged = !existing || existing.contentHash !== hash;
  let id: string;
  if (existing) {
    id = existing.id;
    await db
      .update(l)
      .set({
        ...values,
        ...(contentChanged ? { version: existing.version + 1, aiStatus: "pending" as const } : {}),
      })
      .where(eq(l.id, id));
  } else {
    const [row] = await db
      .insert(l)
      .values({ ...values, source, externalId: input.externalId, createdBy: actorId })
      .returning({ id: l.id });
    id = row.id;
  }
  await syncLessonEvent(id);
  if (contentChanged) await notifyStudents(id, existing ? "updated" : "created");
  return { status: existing ? "updated" : "created", id };
}

// One "Học trước" event per lesson, on the calendar of its khoá / level as soon as the notice arrives:
// at the scheduled study time (default 60 min) or, without one, a short marker at the notice time.
// Re-running updates the same event (importKey = lesson id).
export async function syncLessonEvent(lessonId: string) {
  const [lesson] = await db.select().from(l).where(eq(l.id, lessonId));
  if (!lesson) return;
  const [type] = await db.select().from(schema.eventTypes).where(eq(schema.eventTypes.key, "preclass"));
  if (!type) return; // migration 0009 / seed not applied
  const startsAt = lesson.startsAt ?? lesson.availableAt;
  const endsAt = lesson.endsAt ?? new Date(startsAt.getTime() + (lesson.startsAt ? 60 : EVENT_MINUTES) * 60_000);
  const values = {
    eventTypeId: type.id,
    title: `Học trước: ${lesson.title}`.slice(0, 200),
    description: lesson.startsAt
      ? "Lịch học trước (thông báo từ Preclass). Mở bài để học; ý chính do AI gợi ý ở mục Học trước."
      : "Thông báo bài học trước mới. Mở bài để học; ý chính do AI gợi ý ở mục Học trước.",
    startsAt,
    endsAt,
    onlineUrl: lesson.url,
    visibility: "internal" as const,
    cohorts: lesson.cohorts,
    levels: lesson.levels,
    deletedAt: lesson.hidden ? new Date() : null,
  };
  const [event] = await db
    .insert(schema.events)
    .values({ ...values, source: "manual", importKey: `lesson:${lesson.id}`, createdBy: lesson.createdBy })
    .onConflictDoUpdate({ target: schema.events.importKey, set: values })
    .returning({ id: schema.events.id });
  if (lesson.eventId !== event.id) await db.update(l).set({ eventId: event.id }).where(eq(l.id, lesson.id));
}

// Students of the lesson's khoá (and level, when set). Empty khoá list = every student.
async function studentsFor(lesson: { cohorts: string[]; levels: string[] }) {
  const u = schema.users;
  return db
    .selectDistinct({ id: u.id })
    .from(u)
    .innerJoin(schema.userRoles, eq(schema.userRoles.userId, u.id))
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .where(
      and(
        isNull(u.deletedAt),
        eq(schema.roles.key, "student"),
        lesson.cohorts.length ? inArray(u.cohort, lesson.cohorts) : undefined,
        lesson.levels.length ? inArray(u.level, lesson.levels) : undefined,
      ),
    );
}

async function notifyStudents(lessonId: string, kind: "created" | "updated") {
  const [lesson] = await db.select().from(l).where(eq(l.id, lessonId));
  if (!lesson || lesson.hidden) return 0;
  const people = await studentsFor(lesson);
  return enqueuePush(
    people.map((p) => ({
      userId: p.id,
      title: kind === "created" ? `Bài học trước mới: ${lesson.title}` : `Bài học trước vừa cập nhật: ${lesson.title}`,
      body: lesson.startsAt
        ? `Lịch học trước: ${formatVnDateTime(lesson.startsAt)}`
        : "Mở để xem bài và các ý chính cần nắm.",
      url: `/hoc-truoc#bai-${lesson.id}`,
      dedupeKey: `lesson:${lesson.id}:v${lesson.version}:${p.id}`,
    })),
  );
}

// AI key points + YouTube searches. Shown right away, labelled "AI gợi ý" (the team chose auto-publish).
export async function enrichLesson(lessonId: string, actorId: string | null = null) {
  const [lesson] = await db.select().from(l).where(eq(l.id, lessonId));
  if (!lesson) return { ok: false as const, message: "Không tìm thấy bài" };
  const gate = await aiGate("lesson");
  if (!gate.ok) {
    await db.update(l).set({ aiStatus: "off" }).where(eq(l.id, lessonId));
    return {
      ok: false as const,
      message:
        gate.reason === "budget"
          ? "AI đã dùng hết ngân sách tháng"
          : gate.reason === "off"
            ? "Gợi ý bài học trước đang tắt (Cài đặt AI)"
            : "Chưa có API key",
    };
  }
  const started = Date.now();
  let reply: Awaited<ReturnType<typeof callModel>> = null;
  let ai: ReturnType<typeof readLessonAi> = null;
  let problem: string | null = null;
  // Two tries: Google sometimes answers 429 / 5xx for a moment, or returns text that is not the JSON asked for.
  for (let attempt = 1; attempt <= 2 && !ai; attempt++) {
    try {
      reply = await callModel(LESSON_SYSTEM, lessonPrompt(lesson), { model: modelFor("lesson", gate.settings) });
      ai = reply ? readLessonAi(reply.text) : null;
      problem = reply ? (ai ? null : "AI trả về sai định dạng") : "Chưa cấu hình AI";
    } catch (error) {
      reply = null;
      // "Model API 503: {...}" — keep the status + a short excerpt (never contains the key).
      problem = error instanceof Error ? error.message.slice(0, 200) : "Lỗi gọi AI";
      console.error("[lesson-ai]", lessonId, problem);
      if (!/Model API (429|5\d\d)|timeout|aborted|fetch failed/i.test(problem)) break;
    }
    if (!ai && attempt === 1) await new Promise((r) => setTimeout(r, 1500));
  }
  await db.insert(schema.assistantRequests).values({
    userId: actorId,
    feature: "lesson",
    provider: env().MODEL_PROVIDER,
    model: reply?.model ?? null,
    tokensIn: reply?.tokensIn ?? 0,
    tokensOut: reply?.tokensOut ?? 0,
    latencyMs: Date.now() - started,
    outcome: !reply ? "error" : ai ? "ai" : "fallback_no_json",
    violations: problem ? [problem] : null,
  });
  if (reply) await alertBudget(gate.settings).catch(() => undefined);
  if (!ai) {
    await db.update(l).set({ aiStatus: "failed" }).where(eq(l.id, lessonId));
    const status = problem?.match(/Model API (\d{3})/)?.[1];
    return {
      ok: false as const,
      message:
        status === "429"
          ? "Google đang giới hạn tần suất (429) — thử lại sau ít phút"
          : status && status.startsWith("5")
            ? `Máy chủ Gemini đang bận (${status}) — thử lại sau`
            : status
              ? `Gemini từ chối yêu cầu (${status}) — xem Cài đặt AI`
              : "AI chưa tạo được gợi ý, thử lại sau",
    };
  }
  await db
    .update(l)
    .set({
      aiStatus: "done",
      aiSummary: ai.summary || null,
      aiKeywords: ai.keywords,
      aiSearches: ai.searches,
      aiModel: reply!.model,
      aiAt: new Date(),
      aiReports: 0,
    })
    .where(eq(l.id, lessonId));
  return { ok: true as const, message: "Đã tạo gợi ý AI" };
}

// Worker: lessons still waiting for (or failed) AI notes, a few per run.
// Also picks up lessons that arrived while AI was off / had no key, once AI is available (last 30 days).
export async function enrichPendingLessons(limit = 5) {
  if (!(await aiGate("lesson")).ok) return 0; // nothing to do until AI is on, has a key and budget
  const rows = await db
    .select({ id: l.id })
    .from(l)
    .where(
      and(
        inArray(l.aiStatus, ["pending", "failed", "off"]),
        eq(l.hidden, false),
        gte(l.updatedAt, new Date(Date.now() - 30 * 86_400_000)),
      ),
    )
    .orderBy(desc(l.updatedAt))
    .limit(limit);
  let done = 0;
  for (const r of rows) if ((await enrichLesson(r.id)).ok) done++;
  return done;
}

// What a person may see: opened, not hidden, for their khoá (students also by level). Admin / staff: all.
function audience(user: CurrentUser): SQL | undefined {
  if (user.roles.some((r) => r === "admin" || r === "staff")) return undefined;
  const cohort = or(
    sql`cardinality(${l.cohorts}) = 0`,
    user.cohorts.length ? arrayOverlaps(l.cohorts, user.cohorts) : sql`false`,
  );
  const student =
    user.roles.includes("student") && !user.roles.some((r) => ["lecturer", "lab_coach", "mentor"].includes(r));
  const level = !student
    ? undefined
    : user.level
      ? or(sql`cardinality(${l.levels}) = 0`, sql`${user.level} = any(${l.levels})`)
      : sql`cardinality(${l.levels}) = 0`;
  return and(cohort, level);
}

export async function lessonsFor(user: CurrentUser, limit = 50) {
  return db
    .select()
    .from(l)
    .where(and(eq(l.hidden, false), lte(l.availableAt, new Date()), audience(user)))
    .orderBy(desc(l.availableAt))
    .limit(limit);
}

export async function lessonForEvent(user: CurrentUser, eventId: string) {
  const [row] = await db
    .select()
    .from(l)
    .where(and(eq(l.eventId, eventId), eq(l.hidden, false), audience(user)))
    .limit(1);
  return row ?? null;
}

export async function lessonsForAdmin(user: CurrentUser) {
  return db.select().from(l).where(audience(user)).orderBy(desc(l.updatedAt)).limit(100);
}

export async function setLessonHidden(id: string, field: "hidden" | "aiHidden", value: boolean) {
  await db
    .update(l)
    .set({ [field]: value })
    .where(eq(l.id, id));
  if (field === "hidden") await syncLessonEvent(id);
}

export async function reportLessonAi(id: string) {
  await db
    .update(l)
    .set({ aiReports: sql`${l.aiReports} + 1` })
    .where(eq(l.id, id));
}
