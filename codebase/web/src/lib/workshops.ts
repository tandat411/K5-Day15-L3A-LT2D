// Workshop queries. A workshop is an event (type "workshop") + a `workshops` row,
// so the same visibility rule (visibilityWhere) decides who can see it.
import "server-only";
import { and, asc, count, desc, eq, gt, inArray, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { visibilityWhere } from "@/lib/events";
import type { CurrentUser } from "@/lib/session";

const w = schema.workshops;
const ev = schema.events;

const registeredCount = sql<number>`(select count(*)::int from ${schema.workshopRegistrations} r
  where r.workshop_id = ${w.id} and r.status = 'registered')`;
const waitlistCount = sql<number>`(select count(*)::int from ${schema.workshopRegistrations} r
  where r.workshop_id = ${w.id} and r.status = 'waitlisted')`;

const columns = {
  id: w.id,
  eventId: ev.id,
  title: ev.title,
  summary: w.summary,
  startsAt: ev.startsAt,
  endsAt: ev.endsAt,
  onlineUrl: ev.onlineUrl,
  locationCode: schema.locations.code,
  coverFileId: w.coverFileId,
  capacity: w.capacity,
  registrationOpen: w.registrationOpen,
  registrationDeadline: w.registrationDeadline,
  cohorts: ev.cohorts,
  levels: ev.levels,
  registeredCount,
  waitlistCount,
};

function base() {
  return db
    .select(columns)
    .from(w)
    .innerJoin(ev, eq(w.eventId, ev.id))
    .leftJoin(schema.locations, eq(ev.locationId, schema.locations.id));
}

export async function listWorkshops(user: CurrentUser, when: "upcoming" | "past") {
  const now = new Date();
  return base()
    .where(
      and(
        isNull(w.deletedAt),
        isNull(ev.deletedAt),
        visibilityWhere(user),
        when === "upcoming" ? gt(ev.endsAt, now) : lte(ev.endsAt, now),
      ),
    )
    .orderBy(when === "upcoming" ? asc(ev.startsAt) : desc(ev.startsAt))
    .limit(100);
}

export async function getWorkshop(user: CurrentUser, id: string) {
  const [row] = await base()
    .where(and(eq(w.id, id), isNull(w.deletedAt), isNull(ev.deletedAt), visibilityWhere(user)))
    .limit(1);
  if (!row) return null;

  const [mine] = await db
    .select({ status: schema.workshopRegistrations.status })
    .from(schema.workshopRegistrations)
    .where(and(eq(schema.workshopRegistrations.workshopId, id), eq(schema.workshopRegistrations.userId, user.id)));
  const [event] = await db
    .select({
      description: ev.description,
      visibility: ev.visibility,
      locationId: ev.locationId,
      courseId: ev.courseId,
    })
    .from(ev)
    .where(eq(ev.id, row.eventId));
  const owners = await db
    .select({ userId: schema.users.id, name: schema.users.name, image: schema.users.image })
    .from(schema.eventAssignees)
    .innerJoin(schema.users, eq(schema.eventAssignees.userId, schema.users.id))
    .where(eq(schema.eventAssignees.eventId, row.eventId));
  return { ...row, ...event, myStatus: mine?.status ?? null, owners };
}

// Admin only (caller checks workshop:manage): who registered, in order.
export async function listRegistrations(workshopId: string) {
  return db
    .select({
      name: schema.users.name,
      email: schema.users.email,
      status: schema.workshopRegistrations.status,
      at: schema.workshopRegistrations.createdAt,
    })
    .from(schema.workshopRegistrations)
    .innerJoin(schema.users, eq(schema.workshopRegistrations.userId, schema.users.id))
    .where(eq(schema.workshopRegistrations.workshopId, workshopId))
    .orderBy(asc(schema.workshopRegistrations.createdAt));
}

export async function registrationStats(workshopId: string) {
  const rows = await db
    .select({ status: schema.workshopRegistrations.status, n: count() })
    .from(schema.workshopRegistrations)
    .where(eq(schema.workshopRegistrations.workshopId, workshopId))
    .groupBy(schema.workshopRegistrations.status);
  return Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<string, number>>;
}

export async function workshopIdForEvent(eventId: string): Promise<string | null> {
  const [row] = await db
    .select({ id: w.id })
    .from(w)
    .where(and(eq(w.eventId, eventId), isNull(w.deletedAt)));
  return row?.id ?? null;
}

// Workshops I registered for (or wait for) that have not ended yet — dashboard widget.
export async function myUpcomingWorkshops(userId: string, limit = 4) {
  const r = schema.workshopRegistrations;
  return db
    .select({ id: w.id, title: ev.title, startsAt: ev.startsAt, status: r.status, locationCode: schema.locations.code })
    .from(r)
    .innerJoin(w, eq(r.workshopId, w.id))
    .innerJoin(ev, eq(w.eventId, ev.id))
    .leftJoin(schema.locations, eq(ev.locationId, schema.locations.id))
    .where(
      and(
        eq(r.userId, userId),
        inArray(r.status, ["registered", "waitlisted"]),
        gt(ev.endsAt, new Date()),
        isNull(w.deletedAt),
        isNull(ev.deletedAt),
      ),
    )
    .orderBy(asc(ev.startsAt))
    .limit(limit);
}

// The workshop behind an event (detail page): id for the "register" link + cover image.
export async function workshopForEvent(eventId: string) {
  const [row] = await db
    .select({ id: w.id, coverFileId: w.coverFileId })
    .from(w)
    .where(and(eq(w.eventId, eventId), isNull(w.deletedAt)));
  return row ?? null;
}

// My registration on each listed workshop (registered / waitlisted), for the workshop cards.
export async function myRegistrationStatuses(userId: string, workshopIds: string[]) {
  const map = new Map<string, "registered" | "waitlisted">();
  if (!workshopIds.length) return map;
  const r = schema.workshopRegistrations;
  const rows = await db
    .select({ workshopId: r.workshopId, status: r.status })
    .from(r)
    .where(
      and(eq(r.userId, userId), inArray(r.workshopId, workshopIds), inArray(r.status, ["registered", "waitlisted"])),
    );
  for (const row of rows) map.set(row.workshopId, row.status as "registered" | "waitlisted");
  return map;
}
