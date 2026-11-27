// Notification preferences, device subscriptions and the reminder job.
import "server-only";
import { and, count, desc, eq, gt, inArray, isNull, lte } from "drizzle-orm";
import { db, schema } from "@/db";
import { visibilityWhere } from "@/lib/events";
import { sendToUser } from "@/lib/push";
import { DEFAULT_PREFS, planReminders, REMINDER_OFFSETS, type Prefs, type ReminderEvent } from "@/lib/reminders";
import type { CurrentUser } from "@/lib/session";

export const REMINDER_INTERVAL_MINUTES = 5; // worker schedule: every 5 minutes

// Reminders this user actually received (the navbar bell). Events they can no longer see,
// or that were deleted, drop out of the list.
export async function recentReminders(user: CurrentUser, opts = { days: 7, limit: 10 }) {
  const d = schema.notificationDeliveries;
  const ev = schema.events;
  return db
    .select({
      id: d.id,
      offsetMinutes: d.offsetMinutes,
      sentAt: d.createdAt,
      eventId: ev.id,
      title: ev.title,
      startsAt: ev.startsAt,
      onlineUrl: ev.onlineUrl,
      locationCode: schema.locations.code,
    })
    .from(d)
    .innerJoin(ev, eq(d.eventId, ev.id))
    .leftJoin(schema.locations, eq(ev.locationId, schema.locations.id))
    .where(
      and(
        eq(d.userId, user.id),
        gt(d.createdAt, new Date(Date.now() - opts.days * 86_400_000)),
        isNull(ev.deletedAt),
        visibilityWhere(user),
      ),
    )
    .orderBy(desc(d.createdAt))
    .limit(opts.limit);
}

export async function getPreferences(userId: string): Promise<Prefs> {
  const [row] = await db
    .select()
    .from(schema.notificationPreferences)
    .where(eq(schema.notificationPreferences.userId, userId));
  return row
    ? {
        classReminder: row.classReminder,
        mentorDuty: row.mentorDuty,
        workshop: row.workshop,
        officeHour: row.officeHour,
        remindBeforeMinutes: row.remindBeforeMinutes,
      }
    : DEFAULT_PREFS;
}

export async function savePreferences(userId: string, prefs: Prefs) {
  await db
    .insert(schema.notificationPreferences)
    .values({ userId, ...prefs })
    .onConflictDoUpdate({ target: schema.notificationPreferences.userId, set: prefs });
}

export async function activeDevices(userId: string) {
  return db
    .select({
      id: schema.notificationSubscriptions.id,
      userAgent: schema.notificationSubscriptions.userAgent,
      lastSeenAt: schema.notificationSubscriptions.lastSeenAt,
    })
    .from(schema.notificationSubscriptions)
    .where(
      and(eq(schema.notificationSubscriptions.userId, userId), isNull(schema.notificationSubscriptions.revokedAt)),
    );
}

// Who should hear about an event: people assigned to it, members of its course, registered workshop attendees.
async function recipientsFor(eventIds: string[], courseByEvent: Map<string, string | null>, allowed: Set<string>) {
  const result = new Map<string, Set<string>>(eventIds.map((id) => [id, new Set()]));
  const add = (eventId: string, userId: string) => allowed.has(userId) && result.get(eventId)?.add(userId);

  const assignees = await db
    .select({ eventId: schema.eventAssignees.eventId, userId: schema.eventAssignees.userId })
    .from(schema.eventAssignees)
    .where(inArray(schema.eventAssignees.eventId, eventIds));
  assignees.forEach((a) => add(a.eventId, a.userId));

  const courseIds = [...new Set([...courseByEvent.values()].filter((c): c is string => !!c))];
  if (courseIds.length) {
    const members = await db
      .select({ courseId: schema.courseMembers.courseId, userId: schema.courseMembers.userId })
      .from(schema.courseMembers)
      .where(inArray(schema.courseMembers.courseId, courseIds));
    for (const [eventId, courseId] of courseByEvent) {
      members.filter((m) => m.courseId === courseId).forEach((m) => add(eventId, m.userId));
    }
  }

  const registered = await db
    .select({ eventId: schema.workshops.eventId, userId: schema.workshopRegistrations.userId })
    .from(schema.workshopRegistrations)
    .innerJoin(schema.workshops, eq(schema.workshopRegistrations.workshopId, schema.workshops.id))
    .where(and(inArray(schema.workshops.eventId, eventIds), eq(schema.workshopRegistrations.status, "registered")));
  registered.forEach((r) => add(r.eventId, r.userId));
  return result;
}

// One reminder run (worker, every REMINDER_INTERVAL_MINUTES). Dedupe is enforced by the unique
// (user, event, offset) row in notification_deliveries: the row is written BEFORE sending, so a
// crash or a second worker can never send the same reminder twice.
export async function runReminders(now = new Date()) {
  const subscribers = await db
    .selectDistinct({ userId: schema.notificationSubscriptions.userId })
    .from(schema.notificationSubscriptions)
    .where(isNull(schema.notificationSubscriptions.revokedAt));
  if (subscribers.length === 0) return { planned: 0, sent: 0 };
  const userIds = subscribers.map((s) => s.userId);

  const prefRows = await db
    .select()
    .from(schema.notificationPreferences)
    .where(inArray(schema.notificationPreferences.userId, userIds));
  const prefs = new Map<string, Prefs>(
    prefRows.map((p) => [
      p.userId,
      {
        classReminder: p.classReminder,
        mentorDuty: p.mentorDuty,
        workshop: p.workshop,
        officeHour: p.officeHour,
        remindBeforeMinutes: p.remindBeforeMinutes,
      },
    ]),
  );

  const horizon = new Date(now.getTime() + Math.max(...REMINDER_OFFSETS) * 60_000 + 60_000);
  const rows = await db
    .select({
      id: schema.events.id,
      title: schema.events.title,
      startsAt: schema.events.startsAt,
      courseId: schema.events.courseId,
      onlineUrl: schema.events.onlineUrl,
      typeKey: schema.eventTypes.key,
      locationCode: schema.locations.code,
    })
    .from(schema.events)
    .innerJoin(schema.eventTypes, eq(schema.events.eventTypeId, schema.eventTypes.id))
    .leftJoin(schema.locations, eq(schema.events.locationId, schema.locations.id))
    .where(and(isNull(schema.events.deletedAt), gt(schema.events.startsAt, now), lte(schema.events.startsAt, horizon)));
  if (rows.length === 0) return { planned: 0, sent: 0 };

  const recipients = await recipientsFor(
    rows.map((r) => r.id),
    new Map(rows.map((r) => [r.id, r.courseId])),
    new Set(userIds),
  );
  const events: ReminderEvent[] = rows.map((r) => ({
    id: r.id,
    typeKey: r.typeKey,
    title: r.title,
    startsAt: r.startsAt,
    place: r.locationCode ?? (r.onlineUrl ? "online" : ""),
    recipients: [...(recipients.get(r.id) ?? [])],
  }));

  const sentRows = await db
    .select({
      userId: schema.notificationDeliveries.userId,
      eventId: schema.notificationDeliveries.eventId,
      offset: schema.notificationDeliveries.offsetMinutes,
    })
    .from(schema.notificationDeliveries)
    .where(
      inArray(
        schema.notificationDeliveries.eventId,
        rows.map((r) => r.id),
      ),
    );
  const hourAgo = new Date(now.getTime() - 3_600_000);
  const recent = await db
    .select({ userId: schema.notificationDeliveries.userId, n: count() })
    .from(schema.notificationDeliveries)
    .where(
      and(inArray(schema.notificationDeliveries.userId, userIds), gt(schema.notificationDeliveries.createdAt, hourAgo)),
    )
    .groupBy(schema.notificationDeliveries.userId);

  const plan = planReminders({
    now,
    intervalMinutes: REMINDER_INTERVAL_MINUTES,
    events,
    prefs,
    alreadySent: new Set(sentRows.map((s) => `${s.userId}|${s.eventId}|${s.offset}`)),
    sentLastHour: new Map(recent.map((r) => [r.userId, r.n])),
  });

  let sent = 0;
  for (const r of plan) {
    const [claimed] = await db
      .insert(schema.notificationDeliveries)
      .values({ userId: r.userId, eventId: r.eventId, offsetMinutes: r.offset })
      .onConflictDoNothing()
      .returning({ id: schema.notificationDeliveries.id });
    if (!claimed) continue; // another run already claimed it
    const devices = await sendToUser(r.userId, { title: r.title, body: r.body, url: r.url, tag: r.tag }).catch(
      (error) => {
        console.error("[reminders] push failed", error);
        return 0;
      },
    );
    await db
      .update(schema.notificationDeliveries)
      .set({ devicesSent: devices })
      .where(eq(schema.notificationDeliveries.id, claimed.id));
    sent += devices > 0 ? 1 : 0;
  }
  return { planned: plan.length, sent };
}
