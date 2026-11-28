"use server";
// Pre-class lessons: post by hand (when the gateway is not set up, or to add content for the AI),
// run the AI again, hide. Admin: every khoá. Coach / lab coach: only the khoá they work with.
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { cohortCode } from "@/lib/cohort-rules";
import { parseVnLocal } from "@/lib/datetime";
import { lessonPayload } from "@/lib/lesson-rules";
import { enrichLesson, reportLessonAi, setLessonHidden, upsertLesson } from "@/lib/lessons";
import { ForbiddenError, requirePermission, requireUser, type CurrentUser } from "@/lib/session";

export type LessonResult = { ok: boolean; message: string };

async function manager(): Promise<CurrentUser | LessonResult> {
  try {
    return await requirePermission("lesson:manage");
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, message: error.message };
    throw error;
  }
}
const isAdmin = (u: CurrentUser) => u.roles.includes("admin") || u.roles.includes("staff");

// Coaches / lab coaches may only touch lessons of their own khoá.
async function mayEdit(user: CurrentUser, lessonId: string): Promise<LessonResult | null> {
  const [row] = await db
    .select({ cohorts: schema.lessons.cohorts })
    .from(schema.lessons)
    .where(eq(schema.lessons.id, lessonId));
  if (!row) return { ok: false, message: "Không tìm thấy bài" };
  if (isAdmin(user)) return null;
  return row.cohorts.length && row.cohorts.every((c) => user.cohorts.includes(c))
    ? null
    : { ok: false, message: "Bài này thuộc khoá bạn không phụ trách" };
}

const vnTime = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (!v) return undefined;
    const d = parseVnLocal(v);
    if (!d) ctx.addIssue({ code: "custom", message: "Ngày giờ không hợp lệ" });
    return d?.toISOString();
  });

export async function createLesson(_prev: LessonResult | null, formData: FormData): Promise<LessonResult> {
  const user = await manager();
  if ("ok" in user) return user;
  const times = z.object({ start: vnTime, end: vnTime }).safeParse({
    start: formData.get("startsAt") || undefined,
    end: formData.get("endsAt") || undefined,
  });
  if (!times.success) return { ok: false, message: times.error.issues[0].message };
  const cohorts = z.array(cohortCode).safeParse(formData.getAll("cohorts").map(String));
  if (!cohorts.success) return { ok: false, message: "Mã khoá không hợp lệ" };
  if (!isAdmin(user)) {
    if (!cohorts.data.length) return { ok: false, message: "Chọn khoá nhận bài" };
    const outside = cohorts.data.filter((c) => !user.cohorts.includes(c));
    if (outside.length) return { ok: false, message: `Bạn không phụ trách khoá ${outside.join(", ")}` };
  }
  const parsed = lessonPayload.safeParse({
    id: `manual-${randomUUID()}`,
    title: formData.get("title"),
    url: (formData.get("url") as string) || undefined,
    content: (formData.get("content") as string) || undefined,
    cohorts: cohorts.data,
    levels: formData.getAll("levels").map(String),
    starts_at: times.data.start,
    ends_at: times.data.end,
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  const r = await upsertLesson(parsed.data, "manual", user.id);
  after(() => enrichLesson(r.id, user.id).catch(() => undefined));
  await writeAudit({ actorUserId: user.id, action: "lesson.create", entityType: "lesson", entityId: r.id });
  revalidatePath("/admin/lessons");
  revalidatePath("/hoc-truoc");
  return { ok: true, message: "Đã đăng bài, học viên của khoá được báo. AI đang tạo gợi ý…" };
}

export async function regenerateLessonAi(id: string): Promise<LessonResult> {
  const user = await manager();
  if ("ok" in user) return user;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "Bài không hợp lệ" };
  const denied = await mayEdit(user, id);
  if (denied) return denied;
  const r = await enrichLesson(id, user.id);
  revalidatePath("/admin/lessons");
  revalidatePath("/hoc-truoc");
  return r;
}

export async function toggleLesson(id: string, field: "hidden" | "aiHidden", value: boolean): Promise<LessonResult> {
  const user = await manager();
  if ("ok" in user) return user;
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "Bài không hợp lệ" };
  const denied = await mayEdit(user, id);
  if (denied) return denied;
  await setLessonHidden(id, field, value);
  await writeAudit({
    actorUserId: user.id,
    action: `lesson.${field}.${value ? "on" : "off"}`,
    entityType: "lesson",
    entityId: id,
  });
  revalidatePath("/admin/lessons");
  revalidatePath("/hoc-truoc");
  revalidatePath("/calendar");
  return { ok: true, message: value ? "Đã ẩn" : "Đã hiện lại" };
}

// Any signed-in reader: "gợi ý AI này sai / không liên quan". Admins see the count in the list.
export async function reportAi(id: string): Promise<LessonResult> {
  await requireUser();
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: "Bài không hợp lệ" };
  await reportLessonAi(id);
  revalidatePath("/admin/lessons");
  return { ok: true, message: "Cảm ơn bạn — admin sẽ xem lại gợi ý này" };
}
