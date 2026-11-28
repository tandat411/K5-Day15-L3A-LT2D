"use server";
// "Việc của tôi": respond to an assignment, sign up for / withdraw from an open shift.
// The user always comes from the session; a person can only act on their own assignment rows.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cancelSignup, respondAssignment, signupShift, type TaskResult } from "@/lib/assignments";
import { requireUser } from "@/lib/session";

const uuid = z.string().uuid();

function done(r: TaskResult) {
  if (r.ok) {
    revalidatePath("/viec");
    revalidatePath("/admin/shifts");
    revalidatePath("/calendar");
  }
  return r;
}

export async function respondTask(_prev: TaskResult | null, formData: FormData): Promise<TaskResult> {
  const user = await requireUser();
  const id = uuid.safeParse(formData.get("id"));
  const decision = z.enum(["accepted", "declined"]).safeParse(formData.get("decision"));
  if (!id.success || !decision.success) return { ok: false, message: "Dữ liệu không hợp lệ" };
  return done(await respondAssignment(user, id.data, decision.data, String(formData.get("note") ?? "")));
}

export async function signupTask(_prev: TaskResult | null, formData: FormData): Promise<TaskResult> {
  const user = await requireUser();
  const id = uuid.safeParse(formData.get("eventId"));
  if (!id.success) return { ok: false, message: "Ca không hợp lệ" };
  return done(await signupShift(user, id.data));
}

export async function cancelTask(_prev: TaskResult | null, formData: FormData): Promise<TaskResult> {
  const user = await requireUser();
  const id = uuid.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, message: "Dữ liệu không hợp lệ" };
  return done(await cancelSignup(user, id.data));
}
