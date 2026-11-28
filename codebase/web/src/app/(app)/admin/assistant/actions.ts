"use server";
// Admin queue for "Hỏi lịch": drafts created when official sources disagree. Nothing reaches the student
// until an admin resolves (or dismisses) the draft here.
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { sendToUser } from "@/lib/push";
import { ForbiddenError, requirePermission } from "@/lib/session";

export type QueueResult = { ok: boolean; message: string };

const input = z.object({
  id: z.string().uuid(),
  decision: z.enum(["resolved", "dismissed"]),
  resolution: z.string().trim().max(1000),
});

export async function decideEscalation(_prev: QueueResult | null, formData: FormData): Promise<QueueResult> {
  let adminId: string;
  try {
    adminId = (await requirePermission("announcement:manage")).id;
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, message: error.message };
    throw error;
  }
  const parsed = input.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Dữ liệu không hợp lệ" };
  const { id, decision, resolution } = parsed.data;
  if (decision === "resolved" && resolution.length < 5)
    return { ok: false, message: "Ghi thông tin chính thức (ít nhất 5 ký tự) để gửi cho học viên" };

  const e = schema.assistantEscalations;
  const [row] = await db
    .update(e)
    .set({
      status: decision,
      resolution: resolution || null,
      resolvedBy: adminId,
      resolvedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(e.id, id), eq(e.status, "pending")))
    .returning({ userId: e.userId, eventId: e.eventId });
  if (!row) return { ok: false, message: "Câu hỏi đã được xử lý trước đó" };

  if (decision === "resolved") {
    // In-app: shows in the student's bell. Push: only if Firebase is configured and they enabled it.
    await sendToUser(row.userId, {
      title: "Admin đã xác nhận lịch",
      body: resolution.slice(0, 180),
      url: row.eventId ? `/calendar/events/${row.eventId}` : "/hoi",
      tag: `escalation-${id}`,
    }).catch(() => 0);
  }
  await writeAudit({
    actorUserId: adminId,
    action: `assistant.escalation.${decision}`,
    entityType: "assistant_escalation",
    entityId: id,
  });
  revalidatePath("/admin/assistant");
  return { ok: true, message: decision === "resolved" ? "Đã gửi xác nhận cho học viên" : "Đã bỏ qua" };
}
