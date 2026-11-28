"use server";
// Admin: notices (info / "please register" with an external link / schedule change) + reminders.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { parseVnLocal } from "@/lib/datetime";
import { audienceSize, remindNotDone } from "@/lib/notices";
import { ROLE_KEYS } from "@/lib/permissions";
import { ForbiddenError, requirePermission } from "@/lib/session";

export type NoticeResult = { ok: boolean; message: string; fieldErrors?: Record<string, string> };

async function admin() {
  try {
    return await requirePermission("announcement:manage");
  } catch (error) {
    if (error instanceof ForbiddenError) return null;
    throw error;
  }
}

const vnTime = (label: string) =>
  z.string().transform((v, ctx) => {
    const d = parseVnLocal(v);
    if (!d) ctx.addIssue({ code: "custom", message: `${label} không hợp lệ` });
    return d ?? new Date(0);
  });

const audienceSchema = z.object({
  cohorts: z.array(z.string().max(20)).max(50),
  levels: z.array(z.string().max(20)).max(50),
  courseIds: z.array(z.string().uuid()).max(100),
  roles: z.array(z.enum(ROLE_KEYS)).max(10),
});

const noticeSchema = z
  .object({
    title: z.string().trim().min(3, "Tiêu đề quá ngắn").max(160),
    body: z.string().trim().min(3, "Nội dung quá ngắn").max(4000),
    kind: z.enum(["info", "registration", "schedule_change"]),
    importance: z.enum(["normal", "important", "urgent"]),
    linkUrl: z
      .string()
      .trim()
      .transform((v) => v || null)
      .pipe(z.string().url("Link không hợp lệ").startsWith("https://", "Link phải bắt đầu bằng https://").nullable()),
    startsAt: vnTime("Thời điểm hiện"),
    endsAt: vnTime("Hạn chót"),
    pinned: z.boolean(),
    push: z.boolean(),
    audience: audienceSchema,
  })
  .refine((x) => x.endsAt > x.startsAt, { message: "Hạn chót phải sau thời điểm hiện", path: ["endsAt"] })
  .refine((x) => x.kind !== "registration" || !!x.linkUrl, {
    message: "Thông báo đăng ký cần link form",
    path: ["linkUrl"],
  });

function readForm(fd: FormData) {
  return {
    title: fd.get("title"),
    body: fd.get("body"),
    kind: fd.get("kind"),
    importance: fd.get("importance"),
    linkUrl: fd.get("linkUrl") ?? "",
    startsAt: fd.get("startsAt"),
    endsAt: fd.get("endsAt"),
    pinned: fd.get("pinned") === "on",
    push: fd.get("push") === "on",
    audience: {
      cohorts: fd.getAll("cohorts").map(String),
      levels: fd.getAll("levels").map(String),
      courseIds: fd.getAll("courseIds").map(String),
      roles: fd.getAll("roles").map(String),
    },
  };
}

export async function saveNotice(_prev: NoticeResult | null, fd: FormData): Promise<NoticeResult> {
  const user = await admin();
  if (!user) return { ok: false, message: "Chỉ admin được soạn bảng tin" };
  const id = z.string().uuid().safeParse(fd.get("id"));
  const parsed = noticeSchema.safeParse(readForm(fd));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ", fieldErrors };
  }
  let noticeId: string;
  if (id.success) {
    const done = await db
      .update(schema.notices)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(and(eq(schema.notices.id, id.data), isNull(schema.notices.deletedAt)))
      .returning({ id: schema.notices.id });
    if (!done.length) return { ok: false, message: "Thông báo không còn tồn tại" };
    noticeId = id.data;
  } else {
    const [row] = await db
      .insert(schema.notices)
      .values({ ...parsed.data, createdBy: user.id })
      .returning({ id: schema.notices.id });
    noticeId = row.id;
  }
  await writeAudit({
    actorUserId: user.id,
    action: id.success ? "notice.update" : "notice.create",
    entityType: "notice",
    entityId: noticeId,
    metadata: { kind: parsed.data.kind, importance: parsed.data.importance },
  });
  revalidatePath("/admin/notices");
  revalidatePath("/thong-bao");
  revalidatePath("/dashboard");
  redirect(`/admin/notices/${noticeId}`);
}

export async function deleteNotice(_prev: NoticeResult | null, fd: FormData): Promise<NoticeResult> {
  const user = await admin();
  if (!user) return { ok: false, message: "Không có quyền" };
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return { ok: false, message: "Dữ liệu không hợp lệ" };
  await db.update(schema.notices).set({ deletedAt: new Date() }).where(eq(schema.notices.id, id.data));
  await writeAudit({ actorUserId: user.id, action: "notice.delete", entityType: "notice", entityId: id.data });
  revalidatePath("/admin/notices");
  revalidatePath("/dashboard");
  redirect("/admin/notices");
}

export async function remindNotice(_prev: NoticeResult | null, fd: FormData): Promise<NoticeResult> {
  const user = await admin();
  if (!user) return { ok: false, message: "Không có quyền" };
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return { ok: false, message: "Dữ liệu không hợp lệ" };
  const queued = await remindNotDone(id.data);
  await writeAudit({
    actorUserId: user.id,
    action: "notice.remind",
    entityType: "notice",
    entityId: id.data,
    metadata: { queued },
  });
  return {
    ok: true,
    message: queued
      ? `Đã xếp lịch nhắc ${queued} người (giờ yên lặng 23:00–07:00 sẽ gửi buổi sáng)`
      : "Mọi người đã xong",
  };
}

// Live "142 người" while the admin picks the audience.
export async function countAudience(fd: FormData): Promise<number> {
  if (!(await admin())) return 0;
  const a = audienceSchema.safeParse(readForm(fd).audience);
  return a.success ? audienceSize(a.data) : 0;
}
