"use server";
import { requireUser } from "@/lib/rbac";
import { db } from "@/lib/db";
import { z } from "zod";

export async function savePushToken(token: string) {
  const user = await requireUser();
  const parsed = z.string().min(20).max(4096).safeParse(token);
  if (!parsed.success) return { ok: false };
  await db.notificationSubscription.upsert({ where: { endpoint: `fcm:${parsed.data}` }, create: { userId: user.id, endpoint: `fcm:${parsed.data}`, token: parsed.data, types: ["class", "mentor_duty", "workshop", "office_hour"] }, update: { userId: user.id, enabled: true } });
  await db.notificationPreference.upsert({ where: { userId: user.id }, create: { userId: user.id, enabled: true }, update: { enabled: true } });
  return { ok: true };
}
