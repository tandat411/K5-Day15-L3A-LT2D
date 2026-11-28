"use server";
// Create / update / delete events. Path for every mutation:
// session + permission → Zod → existence checks → conflict check → DB (transaction) → audit → revalidate → redirect.
import { revalidatePath } from "next/cache";
import { isPerCohortType } from "@/lib/cohort-rules";
import { redirect } from "next/navigation";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { formatVnRange } from "@/lib/datetime";
import { ASSIGNEE_ROLE_BY_TYPE, eventInput, formDataToEventObject } from "@/lib/event-schemas";
import { notifyAssigned, syncAssignees } from "@/lib/assignments";
import { findConflicts } from "@/lib/events";
import { ForbiddenError, requirePermission, type CurrentUser } from "@/lib/session";

export type SaveEventResult = {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string>;
  conflicts?: { title: string; when: string; reason: string }[];
};

const idSchema = z.string().uuid();
// Events mirrored from Outlook / Google / Discord are read-only here (edit them at the source).
const SYNCED_SOURCES: string[] = ["outlook", "google", "discord"];
const SYNCED_MESSAGE = "Sự kiện đồng bộ từ nguồn ngoài — hãy sửa ở Outlook / Google / Discord";

async function actor(action: "event:create" | "event:update" | "event:delete"): Promise<CurrentUser | SaveEventResult> {
  try {
    return await requirePermission(action);
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, message: error.message };
    throw error; // redirect to /login when signed out
  }
}

export async function saveEvent(_prev: SaveEventResult | null, formData: FormData): Promise<SaveEventResult> {
  const rawId = String(formData.get("id") ?? "");
  const id = rawId ? idSchema.safeParse(rawId) : null;
  if (id && !id.success) return { ok: false, message: "Sự kiện không hợp lệ" };

  const user = await actor(id ? "event:update" : "event:create");
  if ("ok" in user) return user;

  const parsed = eventInput.safeParse(formDataToEventObject(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
    return { ok: false, message: "Kiểm tra lại các ô được đánh dấu", fieldErrors };
  }
  const input = parsed.data;

  // Existence checks give clear messages instead of foreign-key errors.
  const [type] = await db.select().from(schema.eventTypes).where(eq(schema.eventTypes.key, input.typeKey));
  if (!type) return { ok: false, message: "Loại sự kiện chưa có trong hệ thống (chạy seed)" };
  if (input.locationId) {
    const [loc] = await db
      .select({ id: schema.locations.id })
      .from(schema.locations)
      .where(and(eq(schema.locations.id, input.locationId), isNull(schema.locations.deletedAt)));
    if (!loc) return { ok: false, message: "Phòng không tồn tại", fieldErrors: { locationId: "Phòng không tồn tại" } };
  }
  if (input.courseId) {
    const [course] = await db
      .select({ id: schema.courses.id })
      .from(schema.courses)
      .where(and(eq(schema.courses.id, input.courseId), isNull(schema.courses.deletedAt)));
    if (!course)
      return { ok: false, message: "Khoá học không tồn tại", fieldErrors: { courseId: "Khoá học không tồn tại" } };
  }
  const assigneeIds = [...new Set(input.assigneeIds)];
  let previous: { startsAt: Date; endsAt: Date } | null = null;
  if (assigneeIds.length) {
    const found = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(and(inArray(schema.users.id, assigneeIds), isNull(schema.users.deletedAt)));
    if (found.length !== assigneeIds.length) return { ok: false, message: "Có người phụ trách không tồn tại" };
  }
  if (id) {
    const [existing] = await db
      .select({
        id: schema.events.id,
        source: schema.events.source,
        startsAt: schema.events.startsAt,
        endsAt: schema.events.endsAt,
      })
      .from(schema.events)
      .where(and(eq(schema.events.id, id.data), isNull(schema.events.deletedAt)));
    if (!existing) return { ok: false, message: "Sự kiện không còn tồn tại" };
    if (SYNCED_SOURCES.includes(existing.source)) return { ok: false, message: SYNCED_MESSAGE };
    previous = existing;
  }

  const conflicts = await findConflicts({
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    locationId: input.locationId,
    assigneeIds,
    excludeId: id?.data,
  });
  if (conflicts.length && !input.confirmConflicts) {
    return {
      ok: false,
      message: "Trùng lịch. Kiểm tra danh sách bên dưới, tick “Vẫn lưu” nếu chắc chắn.",
      conflicts: conflicts.map((c) => ({
        title: c.title,
        when: formatVnRange(c.startsAt, c.endsAt),
        reason: c.reason,
      })),
    };
  }

  const values = {
    eventTypeId: type.id,
    title: input.title,
    description: input.description || null,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    courseId: input.courseId ?? null,
    locationId: input.locationId ?? null,
    onlineUrl: input.onlineUrl ?? null,
    visibility: input.visibility,
    signupSlots: input.signupSlots,
    // Class / teaching go by lớp; the per-khoá types keep their khoá / level audience.
    cohorts: isPerCohortType(input.typeKey) ? input.cohorts : [],
    levels: isPerCohortType(input.typeKey) ? input.levels : [],
  };
  const role = ASSIGNEE_ROLE_BY_TYPE[input.typeKey];
  const timeChanged =
    !!previous &&
    (previous.startsAt.getTime() !== input.startsAt.getTime() || previous.endsAt.getTime() !== input.endsAt.getTime());
  let changes = { added: [] as string[], reconfirm: [] as string[] };

  const eventId = await db.transaction(async (tx) => {
    let eid: string;
    if (id) {
      eid = id.data;
      await tx.update(schema.events).set(values).where(eq(schema.events.id, eid));
    } else {
      const [row] = await tx
        .insert(schema.events)
        .values({ ...values, source: "manual", createdBy: user.id })
        .returning({ id: schema.events.id });
      eid = row.id;
    }
    // Keeps existing confirmations; new people start "pending"; a time change asks for re-confirmation.
    changes = await syncAssignees(tx, eid, assigneeIds, role, { timeChanged });
    return eid;
  });
  await notifyAssigned(eventId, changes.added, changes.reconfirm);

  await writeAudit({
    actorUserId: user.id,
    action: id ? "event.update" : "event.create",
    entityType: "event",
    entityId: eventId,
    metadata: { type: input.typeKey, conflictsAccepted: conflicts.length },
  });
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  redirect(`/calendar/events/${eventId}`);
}

export async function deleteEvent(_prev: SaveEventResult | null, formData: FormData): Promise<SaveEventResult> {
  const user = await actor("event:delete");
  if ("ok" in user) return user;
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, message: "Sự kiện không hợp lệ" };

  const [current] = await db
    .select({ source: schema.events.source })
    .from(schema.events)
    .where(eq(schema.events.id, id.data));
  if (current && SYNCED_SOURCES.includes(current.source)) return { ok: false, message: SYNCED_MESSAGE };
  const deleted = await db
    .update(schema.events)
    .set({ deletedAt: new Date() })
    .where(and(eq(schema.events.id, id.data), isNull(schema.events.deletedAt)))
    .returning({ id: schema.events.id });
  if (deleted.length === 0) return { ok: false, message: "Sự kiện đã bị xoá trước đó" };

  await writeAudit({ actorUserId: user.id, action: "event.delete", entityType: "event", entityId: id.data });
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  redirect("/calendar");
}
