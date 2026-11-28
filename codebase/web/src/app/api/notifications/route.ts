// Navbar bell feed: reminders already sent to me (last 7 days) + what starts in the next 24 hours.
// Read-only; visibility is filtered in SQL like every other event query.
import { NextResponse } from "next/server";
import { and, desc, eq, gt, gte, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { formatVnDateTime, hoursAgo } from "@/lib/datetime";
import { activeNoticesFor } from "@/lib/notices";
import { upcomingForMe } from "@/lib/events";
import { recentReminders } from "@/lib/notifications";
import { can } from "@/lib/permissions";
import { offsetLabel } from "@/lib/reminders";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export type NotificationFeed = {
  todo: { key: string; title: string; detail: string; href: string; urgent: boolean }[];
  answers: { id: string; resolution: string; resolvedAt: string; eventId: string | null; title: string | null }[];
  reminders: {
    id: string;
    eventId: string;
    title: string;
    startsAt: string;
    sentAt: string;
    label: string;
    place: string;
  }[];
  upcoming: {
    id: string;
    title: string;
    startsAt: string;
    endsAt: string;
    place: string;
    typeLabel: string;
    color: string;
  }[];
};

const placeOf = (r: { locationCode: string | null; onlineUrl: string | null }) =>
  r.locationCode ?? (r.onlineUrl ? "Online" : "");

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!can(user.roles, "event:read")) return NextResponse.json({ error: "Không có quyền" }, { status: 403 });

  const e = schema.assistantEscalations;
  const [reminders, upcoming, answers, notices, tasks] = await Promise.all([
    recentReminders(user),
    upcomingForMe(user, { limit: 6, hours: 24 }),
    // "Hỏi lịch" questions an admin has confirmed for me in the last 7 days
    db
      .select({
        id: e.id,
        resolution: e.resolution,
        resolvedAt: e.resolvedAt,
        eventId: e.eventId,
        title: schema.events.title,
      })
      .from(e)
      .leftJoin(schema.events, eq(e.eventId, schema.events.id))
      .where(and(eq(e.userId, user.id), eq(e.status, "resolved"), gte(e.resolvedAt, hoursAgo(24 * 7))))
      .orderBy(desc(e.resolvedAt))
      .limit(5),
    activeNoticesFor(user),
    db
      .select({ id: schema.eventAssignees.id, title: schema.events.title, startsAt: schema.events.startsAt })
      .from(schema.eventAssignees)
      .innerJoin(schema.events, eq(schema.eventAssignees.eventId, schema.events.id))
      .where(
        and(
          eq(schema.eventAssignees.userId, user.id),
          eq(schema.eventAssignees.status, "pending"),
          isNull(schema.events.deletedAt),
          gt(schema.events.endsAt, new Date()),
        ),
      )
      .limit(10),
  ]);
  const feed: NotificationFeed = {
    // Registrations not done, unread news, and jobs waiting for my answer.
    todo: [
      ...notices
        .filter((n) => (n.kind === "registration" && !n.done) || (n.kind !== "registration" && !n.seen))
        .map((n) => ({
          key: `n:${n.id}`,
          title: n.kind === "registration" ? `Cần đăng ký: ${n.title}` : n.title,
          detail: n.kind === "registration" ? `Hạn ${formatVnDateTime(n.endsAt)}` : n.body.slice(0, 80),
          href: "/thong-bao",
          urgent: n.importance !== "normal",
        })),
      ...tasks.map((t) => ({
        key: `t:${t.id}`,
        title: `Chờ bạn nhận ca: ${t.title}`,
        detail: formatVnDateTime(t.startsAt),
        href: "/viec",
        urgent: t.startsAt.getTime() - Date.now() < 86_400_000,
      })),
    ],
    answers: answers.map((a) => ({
      id: a.id,
      resolution: a.resolution ?? "",
      resolvedAt: (a.resolvedAt ?? new Date(0)).toISOString(),
      eventId: a.eventId,
      title: a.title,
    })),
    reminders: reminders.map((r) => ({
      id: r.id,
      eventId: r.eventId,
      title: r.title,
      startsAt: r.startsAt.toISOString(),
      sentAt: r.sentAt.toISOString(),
      label: r.offsetMinutes === 0 ? "Tin thử" : `Nhắc trước ${offsetLabel(r.offsetMinutes)}`,
      place: placeOf(r),
    })),
    upcoming: upcoming.map((e) => ({
      id: e.id,
      title: e.title,
      startsAt: e.startsAt.toISOString(),
      endsAt: e.endsAt.toISOString(),
      place: placeOf(e),
      typeLabel: e.typeLabel,
      color: e.color,
    })),
  };
  return NextResponse.json(feed, { headers: { "Cache-Control": "private, no-store" } });
}
