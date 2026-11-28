"use server";
// Class announcements the schedule assistant reads (pasted by admin from Discord / Phoenix / email / Zalo).
// They are DATA for the AI, never instructions; non-official ones are never a source for time / room / link.
import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { cohortCode } from "@/lib/cohort-rules";
import { parseVnLocal } from "@/lib/datetime";
import { ForbiddenError, requirePermission } from "@/lib/session";

export type AnnResult = { ok: boolean; message: string };

async function admin(): Promise<{ id: string } | AnnResult> {
  try {
    return await requirePermission("announcement:manage");
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, message: error.message };
    throw error;
  }
}

const annSchema = z.object({
  channel: z.enum(["discord", "phoenix", "email", "zalo", "other"]),
  official: z.boolean(),
  author: z.string().trim().min(2, "Nhập người đăng").max(120),
  postedAt: z.string().transform((v, ctx) => {
    const d = parseVnLocal(v);
    if (!d) ctx.addIssue({ code: "custom", message: "Thời điểm đăng không hợp lệ" });
    return d ?? new Date(0);
  }),
  courseId: z
    .string()
    .uuid()
    .or(z.literal(""))
    .transform((v) => v || null),
  cohorts: z
    .array(cohortCode)
    .max(30)
    .transform((v) => [...new Set(v)]),
  content: z.string().trim().min(5, "Nội dung quá ngắn").max(4000),
});

export async function createAnnouncement(_prev: AnnResult | null, formData: FormData): Promise<AnnResult> {
  const user = await admin();
  if ("ok" in user) return user;
  const parsed = annSchema.safeParse({
    channel: formData.get("channel"),
    official: formData.get("official") === "on",
    author: formData.get("author"),
    postedAt: formData.get("postedAt"),
    courseId: formData.get("courseId") ?? "",
    cohorts: formData.getAll("cohorts").map(String),
    content: formData.get("content"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  if (parsed.data.postedAt > new Date()) return { ok: false, message: "Thời điểm đăng không được ở tương lai" };
  const [row] = await db
    .insert(schema.announcements)
    .values({ ...parsed.data, createdBy: user.id })
    .returning({ id: schema.announcements.id });
  await writeAudit({
    actorUserId: user.id,
    action: "announcement.create",
    entityType: "announcement",
    entityId: row.id,
  });
  revalidatePath("/admin/announcements");
  return { ok: true, message: "Đã lưu thông báo — trợ lý sẽ đọc thông báo này" };
}

export async function deleteAnnouncement(_prev: AnnResult | null, formData: FormData): Promise<AnnResult> {
  const user = await admin();
  if ("ok" in user) return user;
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return { ok: false, message: "Thông báo không hợp lệ" };
  const done = await db
    .update(schema.announcements)
    .set({ deletedAt: new Date() })
    .where(and(eq(schema.announcements.id, id.data), isNull(schema.announcements.deletedAt)))
    .returning({ id: schema.announcements.id });
  if (!done.length) return { ok: false, message: "Thông báo đã bị xoá trước đó" };
  await writeAudit({
    actorUserId: user.id,
    action: "announcement.delete",
    entityType: "announcement",
    entityId: id.data,
  });
  revalidatePath("/admin/announcements");
  return { ok: true, message: "Đã xoá thông báo" };
}
