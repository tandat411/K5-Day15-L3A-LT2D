"use server";
// Admin: course images and mentor / staff avatars. Images are stored by saveImageUpload
// (magic-byte check, ≤ 5 MB) and referenced by id; bytes never go into the database.
import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { fileUrl, saveImageUpload } from "@/lib/files";
import { ForbiddenError, requirePermission } from "@/lib/session";

export type MediaResult = { ok: boolean; message: string };

const target = z.object({ kind: z.enum(["course_image", "mentor_avatar"]), targetId: z.string().uuid() });

export async function uploadMedia(_prev: MediaResult | null, formData: FormData): Promise<MediaResult> {
  let userId: string;
  try {
    userId = (await requirePermission("file:upload")).id;
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, message: error.message };
    throw error;
  }
  const parsed = target.safeParse({ kind: formData.get("kind"), targetId: formData.get("targetId") });
  if (!parsed.success) return { ok: false, message: "Chọn khoá học hoặc người cần gắn ảnh" };
  const file = formData.get("image");
  if (!(file instanceof File)) return { ok: false, message: "Chưa chọn ảnh" };

  const { kind, targetId } = parsed.data;
  if (kind === "course_image") {
    const [course] = await db
      .select({ id: schema.courses.id })
      .from(schema.courses)
      .where(and(eq(schema.courses.id, targetId), isNull(schema.courses.deletedAt)));
    if (!course) return { ok: false, message: "Khoá học không tồn tại" };
  } else {
    const [user] = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(and(eq(schema.users.id, targetId), isNull(schema.users.deletedAt)));
    if (!user) return { ok: false, message: "Người dùng không tồn tại" };
  }

  const uploaded = await saveImageUpload(file, kind, userId);
  if (!uploaded.ok) return uploaded;
  if (kind === "course_image") {
    await db.update(schema.courses).set({ imageFileId: uploaded.file.id }).where(eq(schema.courses.id, targetId));
  } else {
    await db
      .update(schema.users)
      .set({ image: fileUrl(uploaded.file.id) })
      .where(eq(schema.users.id, targetId));
  }
  revalidatePath("/admin/media");
  return { ok: true, message: kind === "course_image" ? "Đã cập nhật ảnh khoá học" : "Đã cập nhật ảnh đại diện" };
}

export async function deleteMedia(_prev: MediaResult | null, formData: FormData): Promise<MediaResult> {
  let userId: string;
  try {
    userId = (await requirePermission("file:upload")).id;
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, message: error.message };
    throw error;
  }
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return { ok: false, message: "File không hợp lệ" };

  // Soft delete + unlink from whatever used it (the stored bytes stay until a cleanup job: future work).
  const [file] = await db
    .update(schema.files)
    .set({ deletedAt: new Date() })
    .where(and(eq(schema.files.id, id.data), isNull(schema.files.deletedAt)))
    .returning();
  if (!file) return { ok: false, message: "File đã bị xoá trước đó" };
  await db.update(schema.courses).set({ imageFileId: null }).where(eq(schema.courses.imageFileId, file.id));
  await db.update(schema.workshops).set({ coverFileId: null }).where(eq(schema.workshops.coverFileId, file.id));
  await db
    .update(schema.users)
    .set({ image: null })
    .where(eq(schema.users.image, fileUrl(file.id)!));

  await writeAudit({ actorUserId: userId, action: "file.delete", entityType: "file", entityId: file.id });
  revalidatePath("/admin/media");
  return { ok: true, message: "Đã xoá file" };
}
