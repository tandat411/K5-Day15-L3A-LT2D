// Event queries. Visibility is enforced INSIDE the SQL (same rules as canViewEvent in
// permissions.ts), so a user can never receive a row they are not allowed to see.
import "server-only";
import { and, asc, eq, exists, gt, inArray, isNull, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { EventRangeQuery, EventTypeKey } from "@/lib/event-schemas";
import type { CurrentUser } from "@/lib/session";

const ev = schema.events;

function seesEverything(user: CurrentUser): boolean {
  return user.roles.includes("admin") || user.roles.includes("staff");
}

function isAssignee(userId: string): SQL {
  return exists(
    db
      .select({ one: sql`1` })
      .from(schema.eventAssignees)
      .where(and(eq(schema.eventAssignees.eventId, ev.id), eq(schema.eventAssignees.userId, userId))),
  );
}

function inMyCourse(userId: string): SQL {
  return exists(
    db
      .select({ one: sql`1` })
      .from(schema.courseMembers)
      .where(and(eq(schema.courseMembers.courseId, ev.courseId), eq(schema.courseMembers.userId, userId))),
  );
}

// Mirror of inEventAudience(): khoá / level limits on top of visibility. Assignees always pass.
function audienceWhere(user: CurrentUser): SQL {
  const cohorts = user.cohorts.length
    ? sql`${ev.cohorts} && array[${sql.join(
        user.cohorts.map((c) => sql`${c}`),
        sql`, `,
      )}]::text[]`
    : sql`false`;
  const student =
    user.roles.includes("student") && !user.roles.some((r) => ["lecturer", "mentor", "lab_coach"].includes(r));
  const level =
    student && user.level
      ? sql`(cardinality(${ev.levels}) = 0 or ${user.level} = any(${ev.levels}))`
      : student
        ? sql`cardinality(${ev.levels}) = 0`
        : sql`true`;
  return or(isAssignee(user.id), and(sql`(cardinality(${ev.cohorts}) = 0 or ${cohorts})`, level))!;
}

// Mirror of canViewEvent(): admin/staff all · guest public only · others public + internal + "assigned" they belong to,
// and only events for their khoá / level (see audienceWhere).
export function visibilityWhere(user: CurrentUser): SQL | undefined {
  if (seesEverything(user)) return undefined;
  if (user.roles.every((r) => r === "guest")) return eq(ev.visibility, "public");
  return and(
    or(
      eq(ev.visibility, "public"),
      eq(ev.visibility, "internal"),
      and(eq(ev.visibility, "assigned"), or(isAssignee(user.id), inMyCourse(user.id))),
    ),
    audienceWhere(user),
  );
}

const listColumns = {
  id: ev.id,
  title: ev.title,
  startsAt: ev.startsAt,
  endsAt: ev.endsAt,
  onlineUrl: ev.onlineUrl,
  visibility: ev.visibility,
  typeKey: schema.eventTypes.key,
  typeLabel: schema.eventTypes.label,
  color: schema.eventTypes.color,
  locationCode: schema.locations.code,
  courseCode: schema.courses.code,
};

function baseQuery(where: SQL | undefined) {
  return db
    .select(listColumns)
    .from(ev)
    .innerJoin(schema.eventTypes, eq(ev.eventTypeId, schema.eventTypes.id))
    .leftJoin(schema.locations, eq(ev.locationId, schema.locations.id))
    .leftJoin(schema.courses, eq(ev.courseId, schema.courses.id))
    .where(where)
    .orderBy(asc(ev.startsAt));
}

export type EventListItem = Awaited<ReturnType<typeof listEvents>>[number];

export async function listEvents(user: CurrentUser, q: EventRangeQuery) {
  const where = and(
    isNull(ev.deletedAt),
    lt(ev.startsAt, q.to),
    gt(ev.endsAt, q.from),
    visibilityWhere(user),
    q.types.length ? inArray(schema.eventTypes.key, q.types) : undefined,
    q.courseId ? eq(ev.courseId, q.courseId) : undefined,
    q.locationId ? eq(ev.locationId, q.locationId) : undefined,
    q.mine ? or(isAssignee(user.id), inMyCourse(user.id)) : undefined,
    // Looking at someone else's schedule is only for people who can already see everything.
    q.userId && seesEverything(user) ? isAssignee(q.userId) : undefined,
  );
  return baseQuery(where).limit(1000);
}

// Extra details for calendar boxes, in two queries for the whole page of events (no N+1):
// who is assigned (coach / mentor / host — set by admin in the event form or CSV `assignee_emails`)
// and the workshop cover image (set in the workshop form).
export async function calendarDetails(eventIds: string[]) {
  const people = new Map<string, string[]>();
  const covers = new Map<string, string>();
  if (eventIds.length === 0) return { people, covers };
  const [assigned, workshopCovers] = await Promise.all([
    db
      .select({ eventId: schema.eventAssignees.eventId, name: schema.users.name })
      .from(schema.eventAssignees)
      .innerJoin(schema.users, eq(schema.eventAssignees.userId, schema.users.id))
      .where(and(inArray(schema.eventAssignees.eventId, eventIds), isNull(schema.users.deletedAt)))
      .orderBy(asc(schema.users.name)),
    db
      .select({ eventId: schema.workshops.eventId, coverFileId: schema.workshops.coverFileId })
      .from(schema.workshops)
      .where(and(inArray(schema.workshops.eventId, eventIds), isNull(schema.workshops.deletedAt))),
  ]);
  for (const a of assigned) people.set(a.eventId, [...(people.get(a.eventId) ?? []), a.name]);
  for (const w of workshopCovers) if (w.coverFileId) covers.set(w.eventId, `/api/files/${w.coverFileId}`);
  return { people, covers };
}

// Upcoming events of one type (duty page, office-hour page). onlyMine: assigned to me / my course.
export async function listUpcoming(
  user: CurrentUser,
  typeKey: EventTypeKey,
  opts: { days: number; onlyMine: boolean },
) {
  const now = new Date();
  const until = new Date(now.getTime() + opts.days * 86_400_000);
  const where = and(
    isNull(ev.deletedAt),
    gt(ev.endsAt, now),
    lt(ev.startsAt, until),
    eq(schema.eventTypes.key, typeKey),
    visibilityWhere(user),
    opts.onlyMine ? or(isAssignee(user.id), inMyCourse(user.id)) : undefined,
  );
  return baseQuery(where).limit(200);
}

// Events that concern me and have not ended (assigned or my course; admin/staff: anything visible),
// optionally only those starting within the next `hours`.
export async function upcomingForMe(user: CurrentUser, opts: { limit: number; hours?: number }) {
  const now = new Date();
  const where = and(
    isNull(ev.deletedAt),
    gt(ev.endsAt, now),
    opts.hours ? lt(ev.startsAt, new Date(now.getTime() + opts.hours * 3_600_000)) : undefined,
    visibilityWhere(user),
    seesEverything(user) ? undefined : or(isAssignee(user.id), inMyCourse(user.id)),
  );
  return baseQuery(where).limit(opts.limit);
}

export async function nextEventFor(user: CurrentUser) {
  const [row] = await upcomingForMe(user, { limit: 1 });
  return row ?? null;
}

// Full detail, or null when it does not exist / is deleted / the user may not see it (caller → 404).
export async function getEvent(user: CurrentUser, id: string) {
  const [row] = await db
    .select({
      ...listColumns,
      description: ev.description,
      source: ev.source,
      timezone: ev.timezone,
      courseId: ev.courseId,
      locationId: ev.locationId,
      courseName: schema.courses.name,
      locationName: schema.locations.name,
      signupSlots: ev.signupSlots,
      cohorts: ev.cohorts,
      levels: ev.levels,
    })
    .from(ev)
    .innerJoin(schema.eventTypes, eq(ev.eventTypeId, schema.eventTypes.id))
    .leftJoin(schema.locations, eq(ev.locationId, schema.locations.id))
    .leftJoin(schema.courses, eq(ev.courseId, schema.courses.id))
    .where(and(eq(ev.id, id), isNull(ev.deletedAt), visibilityWhere(user)))
    .limit(1);
  if (!row) return null;

  const assignees = await db
    .select({
      userId: schema.users.id,
      name: schema.users.name,
      image: schema.users.image,
      role: schema.eventAssignees.roleInEvent,
      status: schema.eventAssignees.status,
      note: schema.eventAssignees.note,
    })
    .from(schema.eventAssignees)
    .innerJoin(schema.users, eq(schema.eventAssignees.userId, schema.users.id))
    .where(eq(schema.eventAssignees.eventId, id))
    .orderBy(asc(schema.users.name));
  return { ...row, assignees };
}

export type Conflict = { id: string; title: string; startsAt: Date; endsAt: Date; reason: string };

// Overlapping events that use the same room or one of the same people.
export async function findConflicts(input: {
  startsAt: Date;
  endsAt: Date;
  locationId?: string;
  assigneeIds: string[];
  excludeId?: string;
}): Promise<Conflict[]> {
  const sameRoom = input.locationId ? eq(ev.locationId, input.locationId) : undefined;
  const samePeople = input.assigneeIds.length
    ? exists(
        db
          .select({ one: sql`1` })
          .from(schema.eventAssignees)
          .where(
            and(eq(schema.eventAssignees.eventId, ev.id), inArray(schema.eventAssignees.userId, input.assigneeIds)),
          ),
      )
    : undefined;
  if (!sameRoom && !samePeople) return [];

  const rows = await db
    .select({ id: ev.id, title: ev.title, startsAt: ev.startsAt, endsAt: ev.endsAt, locationId: ev.locationId })
    .from(ev)
    .where(
      and(
        isNull(ev.deletedAt),
        lt(ev.startsAt, input.endsAt),
        gt(ev.endsAt, input.startsAt),
        input.excludeId ? ne(ev.id, input.excludeId) : undefined,
        or(sameRoom, samePeople),
      ),
    )
    .orderBy(asc(ev.startsAt))
    .limit(20);
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    startsAt: r.startsAt,
    endsAt: r.endsAt,
    reason: input.locationId && r.locationId === input.locationId ? "trùng phòng" : "trùng người phụ trách",
  }));
}

export async function filterOptions() {
  const [types, courses, locations] = await Promise.all([
    db
      .select({ key: schema.eventTypes.key, label: schema.eventTypes.label, color: schema.eventTypes.color })
      .from(schema.eventTypes)
      .orderBy(asc(schema.eventTypes.label)),
    db
      .select({ id: schema.courses.id, code: schema.courses.code, name: schema.courses.name })
      .from(schema.courses)
      .where(isNull(schema.courses.deletedAt))
      .orderBy(asc(schema.courses.code)),
    db
      .select({ id: schema.locations.id, code: schema.locations.code, name: schema.locations.name })
      .from(schema.locations)
      .where(isNull(schema.locations.deletedAt))
      .orderBy(asc(schema.locations.code)),
  ]);
  return { types, courses, locations };
}

// People who can be put in charge of an event (not students / guests).
export async function assignableUsers() {
  return db
    .selectDistinct({ id: schema.users.id, name: schema.users.name, email: schema.users.email })
    .from(schema.users)
    .innerJoin(schema.userRoles, eq(schema.userRoles.userId, schema.users.id))
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .where(
      and(
        isNull(schema.users.deletedAt),
        inArray(schema.roles.key, ["admin", "staff", "lecturer", "mentor", "lab_coach"]),
      ),
    )
    .orderBy(asc(schema.users.name));
}
