"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/rbac";
import { db } from "@/lib/db";

export async function saveNotificationPreferences(formData: FormData) {
  const user = await requireUser();
  const reminderMinutes = formData.getAll("reminderMinutes").map(Number).filter((value) => [15, 30, 60, 1440].includes(value));
  const values = { enabled: formData.get("enabled") === "on", classReminder: formData.get("classReminder") === "on", mentorDuty: formData.get("mentorDuty") === "on", workshop: formData.get("workshop") === "on", officeHour: formData.get("officeHour") === "on", reminderMinutes };
  await db.notificationPreference.upsert({ where: { userId: user.id }, create: { userId: user.id, ...values }, update: values });
  revalidatePath("/settings/notifications");
}
