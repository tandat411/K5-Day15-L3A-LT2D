"use server";
// Self-service profile: notification settings and avatar. A user only ever touches their own data.
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { and, count, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { fileIdFromUrl, fileUrl, saveImageUpload } from "@/lib/files";
import { savePreferences as storePrefs } from "@/lib/notifications";
import { pushConfigured, sendToUser } from "@/lib/push";
import { REMINDER_OFFSETS } from "@/lib/reminders";
import { ForbiddenError, requirePermission, requireUser } from "@/lib/session";

export type ProfileResult = { ok: boolean; message: string };

async function self(): Promise<{ id: string } | ProfileResult> {
  try {
    return await requirePermission("notification:self");
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, message: error.message };
    throw error;
  }
}

const tokenSchema = z.string().trim().min(20).max(4096);

export async function saveSubscription(token: string): Promise<ProfileResult> {
  const user = await self();
  if ("ok" in user) return user;
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) return { ok: false, message: "Token thiết bị không hợp lệ" };
  const userAgent = ((await headers()).get("user-agent") ?? "").slice(0, 300);
  // A device token belongs to whoever is signed in on that device now.
  await db
    .insert(schema.notificationSubscriptions)
    .values({ userId: user.id, fcmToken: parsed.data, userAgent, lastSeenAt: new Date() })
    .onConflictDoUpdate({
      target: schema.notificationSubscriptions.fcmToken,
      set: { userId: user.id, userAgent, lastSeenAt: new Date(), revokedAt: null },
    });
  revalidatePath("/profile");
  return { ok: true, message: "Đã bật thông báo trên thiết bị này" };
}

export async function removeSubscription(token: string): Promise<ProfileResult> {
  const user = await self();
  if ("ok" in user) return user;
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) return { ok: false, message: "Token thiết bị không hợp lệ" };
  await db
    .update(schema.notificationSubscriptions)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(schema.notificationSubscriptions.fcmToken, parsed.data),
        eq(schema.notificationSubscriptions.userId, user.id),
      ),
    );
  revalidatePath("/profile");
  return { ok: true, message: "Đã tắt thông báo trên thiết bị này" };
}

const prefsSchema = z.object({
  classReminder: z.boolean(),
  mentorDuty: z.boolean(),
  workshop: z.boolean(),
  officeHour: z.boolean(),
  remindBeforeMinutes: z
    .array(z.coerce.number().refine((n) => (REMINDER_OFFSETS as readonly number[]).includes(n)))
    .max(4),
});

export async function savePreferences(_prev: ProfileResult | null, formData: FormData): Promise<ProfileResult> {
  const user = await self();
  if ("ok" in user) return user;
  const parsed = prefsSchema.safeParse({
    classReminder: formData.get("classReminder") === "on",
    mentorDuty: formData.get("mentorDuty") === "on",
    workshop: formData.get("workshop") === "on",
    officeHour: formData.get("officeHour") === "on",
    remindBeforeMinutes: formData.getAll("remindBeforeMinutes"),
  });
  if (!parsed.success) return { ok: false, message: "Lựa chọn không hợp lệ" };
  await storePrefs(user.id, { ...parsed.data, remindBeforeMinutes: [...new Set(parsed.data.remindBeforeMinutes)] });
  revalidatePath("/profile");
  return { ok: true, message: "Đã lưu cài đặt thông báo" };
}

// Test message to my own devices; at most 3 per 10 minutes (counted in the audit log).
export async function sendTestToMe(): Promise<ProfileResult> {
  const user = await self();
  if ("ok" in user) return user;
  if (!pushConfigured()) return { ok: false, message: "Admin chưa cấu hình Firebase (FIREBASE_SERVICE_ACCOUNT_JSON)" };
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.auditLogs)
    .where(
      and(
        eq(schema.auditLogs.actorUserId, user.id),
        eq(schema.auditLogs.action, "notification.test"),
        gt(schema.auditLogs.createdAt, new Date(Date.now() - 10 * 60_000)),
      ),
    );
  if (n >= 3) return { ok: false, message: "Đã gửi thử 3 lần trong 10 phút, đợi một lát" };
  const devices = await sendToUser(user.id, {
    title: "Thông báo thử",
    body: "VinUni Schedule gửi được tới thiết bị này.",
    url: "/profile",
    tag: "test",
  });
  await writeAudit({ actorUserId: user.id, action: "notification.test", metadata: { devices } });
  return devices > 0
    ? { ok: true, message: `Đã gửi tới ${devices} thiết bị` }
    : { ok: false, message: "Chưa có thiết bị nào bật thông báo" };
}

// ---------------------------------------------------------------------------
// Avatar: any signed-in user may change their OWN picture (never someone else's).
// Same checks as admin uploads: magic bytes, JPG/PNG/WebP, ≤ 5 MB (saveImageUpload).
// ---------------------------------------------------------------------------
export async function updateAvatar(formData: FormData): Promise<ProfileResult> {
  const user = await requireUser();
  const file = formData.get("avatar");
  if (!(file instanceof File)) return { ok: false, message: "Chưa chọn ảnh" };
  const uploaded = await saveImageUpload(file, "mentor_avatar", user.id);
  if (!uploaded.ok) return uploaded;
  await setAvatar(user.id, fileUrl(uploaded.file.id));
  return { ok: true, message: "Đã cập nhật ảnh đại diện" };
}

export async function removeAvatar(): Promise<ProfileResult> {
  const user = await requireUser();
  await setAvatar(user.id, null);
  return { ok: true, message: "Đã xoá ảnh đại diện" };
}

async function setAvatar(userId: string, image: string | null) {
  const [old] = await db.select({ image: schema.users.image }).from(schema.users).where(eq(schema.users.id, userId));
  await db.update(schema.users).set({ image }).where(eq(schema.users.id, userId));
  // Retire the previous picture if this user uploaded it (an admin-uploaded one stays in the media library).
  const oldId = fileIdFromUrl(old?.image);
  if (oldId) {
    await db
      .update(schema.files)
      .set({ deletedAt: new Date() })
      .where(and(eq(schema.files.id, oldId), eq(schema.files.uploadedBy, userId), isNull(schema.files.deletedAt)));
  }
  await writeAudit({
    actorUserId: userId,
    action: image ? "profile.avatar.update" : "profile.avatar.remove",
    entityType: "user",
    entityId: userId,
  });
  revalidatePath("/", "layout"); // navbar avatar lives in the shared layout
}
