import { AppShell } from "@/components/app-shell";
import { CalendarView, type CalendarEvent } from "@/components/calendar-view";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/rbac";
import { formatVietnameseDate } from "@/lib/utils";
import Link from "next/link";

const typeNames: Record<string, string> = { class: "Lớp học", teaching: "Lịch dạy", mentor_duty: "Duty / ca trực", workshop: "Workshop", office_hour: "Office hour" };
function time(date: Date) { return new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hour12: false }).format(date); }
function vietnameseDayKey(date: Date) { const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date); const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00"; return `${part("year")}-${part("month")}-${part("day")}`; }

export default async function DashboardPage() {
  const user = await requireUser();
  const now = new Date();
  const vnParts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => vnParts.find((item) => item.type === type)?.value ?? "00";
  const vnToday = new Date(`${part("year")}-${part("month")}-${part("day")}T00:00:00+07:00`);
  const end = new Date(vnToday.getTime() + 45 * 24 * 60 * 60 * 1000);
  const canSeeAll = user.roles.some((role) => role === "admin" || role === "staff");
  const events = await db.event.findMany({
    where: { deletedAt: null, isCancelled: false, startsAt: { gte: vnToday, lte: end }, ...(canSeeAll ? {} : { OR: [{ visibility: "public" }, { assignees: { some: { userId: user.id } } }] }) },
    include: { type: true, location: true, course: true, assignees: { include: { user: true } } }, orderBy: { startsAt: "asc" }, take: 120,
  });
  const serialized: CalendarEvent[] = events.map((event) => ({ id: event.id, title: event.title, start: event.startsAt.toISOString(), end: event.endsAt.toISOString(), kind: event.type.key, location: event.location?.name ?? "Chưa có địa điểm", locationId: event.locationId, courseId: event.courseId, courseName: event.course?.name, assignees: event.assignees.map(({ user: assignee }) => ({ id: assignee.id, name: assignee.name })), url: event.onlineUrl, note: event.description }));
  const todayKey = `${part("year")}-${part("month")}-${part("day")}`;
  const todayCount = events.filter((event) => vietnameseDayKey(event.startsAt) === todayKey).length;
  const upcomingWorkshops = events.filter((event) => event.type.key === "workshop").length;
  const next = events[0];
  return <AppShell current="/dashboard">
    <div className="page-heading"><div><div className="eyebrow">Không gian học tập</div><h1 className="page-title">Lịch của tôi</h1><p className="page-subtitle">Một góc nhìn rõ ràng cho lịch học và các hoạt động được phân công.</p></div><div style={{ display: "flex", alignItems: "center", gap: 18 }}><div className="today-label">{formatVietnameseDate(now, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>{user.roles.some((role) => role === "admin" || role === "staff") && <Link className="btn btn-primary" href="/events/new">Tạo hoạt động</Link>}</div></div>
    <section className="stats-grid" aria-label="Tóm tắt lịch">
      <article className="stat-card"><div className="stat-label">Hoạt động sắp tới</div><div className="stat-value">{events.length}</div><div className="stat-foot">Trong 45 ngày tới</div></article>
      <article className="stat-card"><div className="stat-label">Hôm nay</div><div className="stat-value">{todayCount}</div><div className="stat-foot">Lớp và hoạt động đã xác nhận</div></article>
      <article className="stat-card"><div className="stat-label">Workshop sắp diễn ra</div><div className="stat-value">{upcomingWorkshops}</div><div className="stat-foot">Theo phạm vi bạn được xem</div></article>
      <article className="stat-card"><div className="stat-label">Tiếp theo</div><div className="stat-value" style={{ fontSize: 18, marginTop: 11 }}>{next ? time(next.startsAt) : "—"}</div><div className="stat-foot">{next ? formatVietnameseDate(next.startsAt, { day: "numeric", month: "short" }) : "Chưa có sự kiện"}</div></article>
    </section>
    <section className="surface" style={{ padding: 18, marginBottom: 15 }}><div className="filter-row"><span className="filter-chip selected">Lịch được phân công</span><span className="filter-chip">Lịch công khai</span><span className="filter-chip">Asia / Ho Chi Minh</span></div></section>
    <section className="schedule-layout">
      <div className="surface" style={{ padding: 18, minWidth: 0 }}><CalendarView events={serialized} /></div>
      <aside className="surface"><div className="surface-head"><div><h2 className="surface-title">Sắp tới</h2><p className="surface-note">Các hoạt động gần nhất của bạn</p></div></div><div className="surface-body"><div className="agenda-list">{events.slice(0, 6).map((event) => <article key={event.id} className="agenda-item"><div className="agenda-time">{time(event.startsAt)}</div><div><div className="agenda-title">{event.title}</div><div className="agenda-meta">{formatVietnameseDate(event.startsAt, { weekday: "short", day: "numeric", month: "short" })} · {event.location?.name ?? "Chưa có địa điểm"}</div><span className={`event-type ${event.type.key}`}>{typeNames[event.type.key] ?? event.type.name}</span></div></article>)}{events.length === 0 && <div className="empty-state">Chưa có lịch được phân công.<br />Các sự kiện mới sẽ xuất hiện tại đây.</div>}</div></div></aside>
    </section>
  </AppShell>;
}
