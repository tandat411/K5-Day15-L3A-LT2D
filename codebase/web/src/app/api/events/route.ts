// Calendar feed for FullCalendar. Reads the session on the server; visibility is filtered in SQL.
import { NextResponse, type NextRequest } from "next/server";
import { eventRangeQuery } from "@/lib/event-schemas";
import { calendarDetails, listEvents } from "@/lib/events";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!can(user.roles, "event:read")) return NextResponse.json({ error: "Không có quyền" }, { status: 403 });

  const parsed = eventRangeQuery.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Tham số không hợp lệ" }, { status: 400 });
  }

  const rows = await listEvents(user, parsed.data);
  // Only for events this user may already see (rows are visibility-filtered above).
  const { people, covers } = await calendarDetails(rows.map((r) => r.id));
  return NextResponse.json(
    rows.map((r) => ({
      id: r.id,
      title: r.title,
      start: r.startsAt.toISOString(),
      end: r.endsAt.toISOString(),
      url: `/calendar/events/${r.id}`,
      backgroundColor: r.color,
      borderColor: r.color,
      textColor: "#1F2937",
      // Separate fields so the calendar can lay them out per event type (see calendar-view.tsx).
      extendedProps: {
        type: r.typeKey,
        typeLabel: r.typeLabel,
        place: r.locationCode ?? (r.onlineUrl ? "Online" : ""),
        courseCode: r.courseCode ?? "",
        people: people.get(r.id) ?? [], // coach / mentor / host
        coverUrl: covers.get(r.id) ?? null, // workshops only
      },
    })),
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
