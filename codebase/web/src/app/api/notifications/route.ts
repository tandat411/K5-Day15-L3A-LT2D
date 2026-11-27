// Navbar bell feed: reminders already sent to me (last 7 days) + what starts in the next 24 hours.
// Read-only; visibility is filtered in SQL like every other event query.
import { NextResponse } from "next/server";
import { upcomingForMe } from "@/lib/events";
import { recentReminders } from "@/lib/notifications";
import { can } from "@/lib/permissions";
import { offsetLabel } from "@/lib/reminders";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export type NotificationFeed = {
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

  const [reminders, upcoming] = await Promise.all([
    recentReminders(user),
    upcomingForMe(user, { limit: 6, hours: 24 }),
  ]);
  const feed: NotificationFeed = {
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
