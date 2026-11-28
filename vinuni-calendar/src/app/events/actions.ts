"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/rbac";
import { storeUpload } from "@/lib/storage";

const eventInput = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(2000).optional().default(""),
  type: z.enum(["class", "teaching", "mentor_duty", "workshop", "office_hour"]),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  timezone: z.string().default("Asia/Ho_Chi_Minh"),
  location: z.string().trim().max(150).optional().default(""),
  onlineUrl: z.string().url().or(z.literal("")).optional().default(""),
  assigneeEmail: z.string().email().or(z.literal("")).optional().default(""),
  visibility: z.enum(["public", "assigned", "private"]),
  courseCode: z.string().trim().max(32).optional().default(""),
});

export async function createEvent(formData: FormData) {
  const actor = await requireRole("staff");
  const parsed = eventInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dữ liệu chưa hợp lệ." };
  const item = parsed.data;
  if (new Date(item.endsAt) <= new Date(item.startsAt)) return { ok: false, message: "Giờ kết thúc phải sau giờ bắt đầu." };
  const assignee = item.assigneeEmail ? await db.user.findUnique({ where: { email: item.assigneeEmail } }) : null;
  if (item.assigneeEmail && !assignee) return { ok: false, message: "Không tìm thấy tài khoản được phân công." };
  const typeNames: Record<string, string> = { class: "Lớp học", teaching: "Lịch dạy", mentor_duty: "Duty / ca trực", workshop: "Workshop", office_hour: "Office hour" };
  const colors: Record<string, string> = { class: "#35426e", teaching: "#695185", mentor_duty: "#58708a", workshop: "#94641b", office_hour: "#27614a" };
  const type = await db.eventType.upsert({ where: { key: item.type }, create: { key: item.type, name: typeNames[item.type], color: colors[item.type] }, update: {} });
  const location = item.location ? await db.location.upsert({ where: { name_building: { name: item.location, building: "" } }, create: { name: item.location, building: "" }, update: {} }) : null;
  const course = item.courseCode ? await db.course.findUnique({ where: { code: item.courseCode } }) : null;
  if (item.courseCode && !course) return { ok: false, message: "Mã khóa học chưa tồn tại. Hãy tạo khóa học trước." };
  const cover = formData.get("cover");
  let storedCover: { bucket: string; key: string; size: number; originalName: string; mimeType: string } | null = null;
  if (item.type === "workshop" && cover instanceof File && cover.size > 0) {
    if (!cover.type.startsWith("image/") || cover.size > 5_000_000) return { ok: false, message: "Ảnh cover phải là ảnh và nhỏ hơn 5 MB." };
    const saved = await storeUpload(cover, "workshops");
    storedCover = { ...saved, originalName: cover.name, mimeType: cover.type };
  }
  const event = await db.event.create({ data: { title: item.title, description: item.description || null, typeId: type.id, startsAt: new Date(item.startsAt), endsAt: new Date(item.endsAt), timezone: item.timezone, locationId: location?.id, onlineUrl: item.onlineUrl || null, visibility: item.visibility, courseId: course?.id, assignees: assignee ? { create: [{ userId: assignee.id }] } : undefined } });
  let coverId: string | null = null;
  if (storedCover) coverId = (await db.storedFile.create({ data: { bucket: storedCover.bucket, objectKey: storedCover.key, originalName: storedCover.originalName, mimeType: storedCover.mimeType, size: storedCover.size, ownerId: actor.id } })).id;
  if (item.type === "workshop") await db.workshop.create({ data: { eventId: event.id, coverFileId: coverId } });
  await db.auditLog.create({ data: { actorId: actor.id, action: "event.create", entityType: "event", entityId: event.id } });
  revalidatePath("/dashboard"); revalidatePath("/workshops");
  return { ok: true, message: "Đã tạo hoạt động." };
}

export async function cancelEvent(formData: FormData) {
  const actor = await requireRole("staff");
  const eventId = z.string().uuid().safeParse(formData.get("eventId"));
  if (!eventId.success) return;
  await db.event.update({ where: { id: eventId.data }, data: { isCancelled: true } });
  await db.auditLog.create({ data: { actorId: actor.id, action: "event.cancel", entityType: "event", entityId: eventId.data } });
  revalidatePath("/dashboard"); revalidatePath("/workshops");
}

export async function updateEvent(formData: FormData) {
  const actor = await requireRole("staff");
  const eventId = z.string().uuid().safeParse(formData.get("eventId"));
  const parsed = eventInput.safeParse(Object.fromEntries(formData));
  if (!eventId.success || !parsed.success) return { ok: false, message: "Thông tin hoạt động chưa hợp lệ." };
  const item = parsed.data;
  if (new Date(item.endsAt) <= new Date(item.startsAt)) return { ok: false, message: "Giờ kết thúc phải sau giờ bắt đầu." };
  const exists = await db.event.findUnique({ where: { id: eventId.data }, include: { workshop: true } });
  if (!exists) return { ok: false, message: "Không tìm thấy hoạt động." };
  if (item.type !== "workshop" && exists.workshop && await db.workshopRegistration.count({ where: { workshopId: exists.workshop.id } }) > 0) return { ok: false, message: "Không thể đổi loại hoạt động vì đã có đăng ký workshop." };
  const assignee = item.assigneeEmail ? await db.user.findUnique({ where: { email: item.assigneeEmail } }) : null;
  if (item.assigneeEmail && !assignee) return { ok: false, message: "Không tìm thấy tài khoản được phân công." };
  const names: Record<string, string> = { class: "Lớp học", teaching: "Lịch dạy", mentor_duty: "Duty / ca trực", workshop: "Workshop", office_hour: "Office hour" };
  const colors: Record<string, string> = { class: "#35426e", teaching: "#695185", mentor_duty: "#58708a", workshop: "#94641b", office_hour: "#27614a" };
  const type = await db.eventType.upsert({ where: { key: item.type }, create: { key: item.type, name: names[item.type], color: colors[item.type] }, update: {} });
  const location = item.location ? await db.location.upsert({ where: { name_building: { name: item.location, building: "" } }, create: { name: item.location, building: "" }, update: {} }) : null;
  const course = item.courseCode ? await db.course.findUnique({ where: { code: item.courseCode } }) : null;
  if (item.courseCode && !course) return { ok: false, message: "Mã khóa học chưa tồn tại." };
  await db.$transaction(async (tx) => {
    await tx.event.update({ where: { id: eventId.data }, data: { title: item.title, description: item.description || null, typeId: type.id, startsAt: new Date(item.startsAt), endsAt: new Date(item.endsAt), timezone: item.timezone, locationId: location?.id, onlineUrl: item.onlineUrl || null, visibility: item.visibility, courseId: course?.id, assignees: { deleteMany: {}, ...(assignee ? { create: [{ userId: assignee.id }] } : {}) } } });
    if (item.type === "workshop" && !exists.workshop) await tx.workshop.create({ data: { eventId: eventId.data } });
    if (item.type !== "workshop" && exists.workshop) await tx.workshop.delete({ where: { eventId: eventId.data } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "event.update", entityType: "event", entityId: eventId.data } });
  });
  revalidatePath("/dashboard"); revalidatePath("/workshops"); revalidatePath(`/events/${eventId.data}`);
  return { ok: true, message: "Đã cập nhật hoạt động." };
}
