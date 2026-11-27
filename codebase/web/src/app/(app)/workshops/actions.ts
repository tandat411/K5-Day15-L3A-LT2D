"use server";
// Workshops: create / edit / delete (admin) and register / cancel (self-service).
// Registration logic (row lock against overbooking) lives in src/lib/registration-db.ts.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { formDataToEventObject, workshopInput } from "@/lib/event-schemas";
import { saveImageUpload } from "@/lib/files";
import { cancelWorkshopRegistration, registerForWorkshop } from "@/lib/registration-db";
import { ForbiddenError, requirePermission, type CurrentUser } from "@/lib/session";
import type { Action } from "@/lib/permissions";

export type WorkshopResult = { ok: boolean; message: string; fieldErrors?: Record<string, string> };

const idSchema = z.string().uuid();

async function actor(action: Action): Promise<CurrentUser | WorkshopResult> {
  try {
    return await requirePermission(action);
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, message: error.message };
    throw error;
  }
}

function refresh(workshopId?: string) {
  revalidatePath("/workshops");
  revalidatePath("/calendar");
  if (workshopId) revalidatePath(`/workshops/${workshopId}`);
}

export async function saveWorkshop(_prev: WorkshopResult | null, formData: FormData): Promise<WorkshopResult> {
  const user = await actor("workshop:manage");
  if ("ok" in user) return user;

  const rawId = String(formData.get("id") ?? "");
  const id = rawId ? idSchema.safeParse(rawId) : null;
  if (id && !id.success) return { ok: false, message: "Workshop không hợp lệ" };

  const parsed = workshopInput.safeParse(formDataToEventObject(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
    return { ok: false, message: "Kiểm tra lại các ô được đánh dấu", fieldErrors };
  }
  const input = parsed.data;

  const [type] = await db.select().from(schema.eventTypes).where(eq(schema.eventTypes.key, "workshop"));
  if (!type) return { ok: false, message: "Thiếu loại sự kiện workshop (chạy seed)" };
  const assigneeIds = [...new Set(input.assigneeIds)];
  if (assigneeIds.length) {
    const found = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(and(inArray(schema.users.id, assigneeIds), isNull(schema.users.deletedAt)));
    if (found.length !== assigneeIds.length) return { ok: false, message: "Có người phụ trách không tồn tại" };
  }

  // Optional cover image: validated by magic bytes, stored in S3 / ./uploads.
  let coverFileId: string | undefined;
  const cover = formData.get("cover");
  if (cover instanceof File && cover.size > 0) {
    const uploaded = await saveImageUpload(cover, "workshop_cover", user.id);
    if (!uploaded.ok) return { ok: false, message: uploaded.message, fieldErrors: { cover: uploaded.message } };
    coverFileId = uploaded.file.id;
  }

  let existingEventId: string | undefined;
  if (id) {
    const [row] = await db
      .select({ eventId: schema.workshops.eventId })
      .from(schema.workshops)
      .where(and(eq(schema.workshops.id, id.data), isNull(schema.workshops.deletedAt)));
    if (!row) return { ok: false, message: "Workshop không còn tồn tại" };
    existingEventId = row.eventId;
  }

  const eventValues = {
    eventTypeId: type.id,
    title: input.title,
    description: input.description || null,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    locationId: input.locationId ?? null,
    onlineUrl: input.onlineUrl ?? null,
    visibility: input.visibility,
  };
  const workshopValues = {
    summary: input.summary || null,
    capacity: input.capacity,
    registrationOpen: input.registrationOpen,
    registrationDeadline: input.registrationDeadline,
    ...(coverFileId ? { coverFileId } : {}),
  };

  const workshopId = await db.transaction(async (tx) => {
    let eventId = existingEventId;
    if (eventId) {
      await tx.update(schema.events).set(eventValues).where(eq(schema.events.id, eventId));
      await tx.delete(schema.eventAssignees).where(eq(schema.eventAssignees.eventId, eventId));
    } else {
      const [e] = await tx
        .insert(schema.events)
        .values({ ...eventValues, source: "manual", createdBy: user.id })
        .returning({ id: schema.events.id });
      eventId = e.id;
    }
    if (assigneeIds.length) {
      await tx
        .insert(schema.eventAssignees)
        .values(assigneeIds.map((userId) => ({ eventId: eventId!, userId, roleInEvent: "owner" as const })));
    }
    if (id) {
      await tx.update(schema.workshops).set(workshopValues).where(eq(schema.workshops.id, id.data));
      return id.data;
    }
    const [wk] = await tx
      .insert(schema.workshops)
      .values({ eventId: eventId!, ...workshopValues })
      .returning({ id: schema.workshops.id });
    return wk.id;
  });

  await writeAudit({
    actorUserId: user.id,
    action: id ? "workshop.update" : "workshop.create",
    entityType: "workshop",
    entityId: workshopId,
  });
  refresh(workshopId);
  redirect(`/workshops/${workshopId}`);
}

export async function deleteWorkshop(_prev: WorkshopResult | null, formData: FormData): Promise<WorkshopResult> {
  const user = await actor("workshop:manage");
  if ("ok" in user) return user;
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, message: "Workshop không hợp lệ" };

  const now = new Date();
  const done = await db.transaction(async (tx) => {
    const [wk] = await tx
      .update(schema.workshops)
      .set({ deletedAt: now })
      .where(and(eq(schema.workshops.id, id.data), isNull(schema.workshops.deletedAt)))
      .returning({ eventId: schema.workshops.eventId });
    if (!wk) return false;
    await tx.update(schema.events).set({ deletedAt: now }).where(eq(schema.events.id, wk.eventId));
    return true;
  });
  if (!done) return { ok: false, message: "Workshop đã bị xoá trước đó" };

  await writeAudit({ actorUserId: user.id, action: "workshop.delete", entityType: "workshop", entityId: id.data });
  refresh();
  redirect("/workshops");
}

export async function registerWorkshop(_prev: WorkshopResult | null, formData: FormData): Promise<WorkshopResult> {
  const user = await actor("workshop:register");
  if ("ok" in user) return user;
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, message: "Workshop không hợp lệ" };

  const result = await registerForWorkshop(user.id, id.data);
  if (result.ok) {
    await writeAudit({ actorUserId: user.id, action: "workshop.register", entityType: "workshop", entityId: id.data });
    refresh(id.data);
  }
  return { ok: result.ok, message: result.message };
}

export async function cancelRegistration(_prev: WorkshopResult | null, formData: FormData): Promise<WorkshopResult> {
  const user = await actor("workshop:register");
  if ("ok" in user) return user;
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, message: "Workshop không hợp lệ" };

  const result = await cancelWorkshopRegistration(user.id, id.data);
  if (result.ok) {
    await writeAudit({ actorUserId: user.id, action: "workshop.cancel", entityType: "workshop", entityId: id.data });
    refresh(id.data);
  }
  return { ok: result.ok, message: result.message };
}
