// Calendar feed for FullCalendar. Reads the session on the server; visibility is filtered in SQL.
// Each event also says whether official notices talk about it (same matching as "Hỏi lịch"), and the
// person's open registration deadlines from the Bảng tin come as "Hạn: …" all-day markers.
import { NextResponse, type NextRequest } from "next/server";
import { eventRangeQuery } from "@/lib/event-schemas";
import { deadlinesFor, notesForEvents } from "@/lib/event-notes";
import { calendarDetails, listEvents } from "@/lib/events";
import { formatVnTime, vnDayKey } from "@/lib/datetime";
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
  const q = parsed.data;

  const rows = await listEvents(user, q);
  // Only for events this user may already see (rows are visibility-filtered above).
  const plainView = !q.types.length && !q.courseId && !q.locationId && !q.userId;
  const [{ people, covers }, notes, deadlines] = await Promise.all([
    calendarDetails(rows.map((r) => r.id)),
    notesForEvents(user, rows),
    plainView ? deadlinesFor(user, q.from, q.to) : Promise.resolve([]),
  ]);

  const events = rows.map((r) => {
    const n = notes.get(r.id);
    const firstOfficial = n?.notes.find((x) => x.official);
    return {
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
        notes: n?.official ?? 0, // official notices about this session
        conflict: n?.conflict ?? false, // ≥ 2 official notices disagree
        noteText: firstOfficial ? firstOfficial.content.slice(0, 160) : "",
      },
    };
  });
  // "Hạn: …" markers (all-day, on the deadline day). Not events: they open the Bảng tin.
  const markers = deadlines.map((d) => ({
    id: `notice-${d.id}`,
    title: `Hạn: ${d.title}`,
    start: vnDayKey(d.endsAt),
    allDay: true,
    url: "/thong-bao",
    backgroundColor: "#FDECEC",
    borderColor: "#FDECEC",
    textColor: "#1F2937",
    extendedProps: {
      type: "deadline",
      typeLabel: "Hạn đăng ký",
      place: "",
      courseCode: "",
      people: [],
      coverUrl: null,
      notes: 0,
      conflict: false,
      noteText: `Hạn ${formatVnTime(d.endsAt)} — bấm để mở Bảng tin`,
    },
  }));
  return NextResponse.json([...events, ...markers], { headers: { "Cache-Control": "private, no-store" } });
}
