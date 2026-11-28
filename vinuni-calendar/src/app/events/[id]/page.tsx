import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { db } from "@/lib/db";
import { getIdentity } from "@/lib/rbac";
import { formatVietnameseDate } from "@/lib/utils";
import { EventEditForm } from "@/components/event-edit-form";
import { EventCancelForm } from "@/components/event-cancel-form";

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getIdentity();
  if (!user) notFound();
  const { id } = await params;
  const event = await db.event.findUnique({ where: { id }, include: { type: true, location: true, course: true, assignees: { include: { user: true } } } });
  if (!event || event.deletedAt || (event.visibility !== "public" && !event.assignees.some(({ userId }) => userId === user.id) && !user.roles.some((role) => role === "admin" || role === "staff"))) notFound();
  const canManage = user.roles.includes("admin") || user.roles.includes("staff");
  return <AppShell current="/dashboard"><div className="page-heading"><div><div className="eyebrow">{event.type.name}</div><h1 className="page-title">{event.title}</h1><p className="page-subtitle">Chi tiết hoạt động và phạm vi được phân công.</p></div></div>
    <section className="surface" style={{ maxWidth: 820, padding: 22 }}><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 20 }}><div><div className="stat-label">Ngày</div><div className="agenda-title" style={{ marginTop: 6 }}>{formatVietnameseDate(event.startsAt, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div></div><div><div className="stat-label">Thời gian</div><div className="agenda-title" style={{ marginTop: 6 }}>{new Intl.DateTimeFormat("vi-VN", { timeZone: event.timezone, hour: "2-digit", minute: "2-digit" }).format(event.startsAt)} – {new Intl.DateTimeFormat("vi-VN", { timeZone: event.timezone, hour: "2-digit", minute: "2-digit" }).format(event.endsAt)}</div></div><div><div className="stat-label">Địa điểm</div><div className="agenda-title" style={{ marginTop: 6 }}>{event.location?.name ?? (event.onlineUrl ? "Trực tuyến" : "Chưa xác định")}</div></div>{event.course && <div><div className="stat-label">Khóa học</div><div className="agenda-title" style={{ marginTop: 6 }}>{event.course.name}</div></div>}</div>
      {event.onlineUrl && <p style={{ marginTop: 20 }}><a className="btn btn-secondary" href={event.onlineUrl} target="_blank" rel="noreferrer">Mở phòng trực tuyến</a></p>}
      {event.description && <div style={{ marginTop: 22, paddingTop: 18, borderTop: "1px solid var(--line)" }}><div className="stat-label">Thông tin</div><p style={{ fontSize: 13, lineHeight: 1.8 }}>{event.description}</p></div>}
      {event.assignees.length > 0 && <div style={{ marginTop: 20, paddingTop: 18, borderTop: "1px solid var(--line)" }}><div className="stat-label">Người phụ trách</div><p style={{ fontSize: 12 }}>{event.assignees.map(({ user: assignee }) => assignee.name).join(" · ")}</p></div>}
      {canManage && <EventEditForm event={{ id: event.id, title: event.title, description: event.description, type: event.type.key, startsAt: event.startsAt.toISOString(), endsAt: event.endsAt.toISOString(), location: event.location?.name ?? "", onlineUrl: event.onlineUrl, assigneeEmail: event.assignees[0]?.user.email ?? "", visibility: event.visibility, courseCode: event.course?.code ?? "" }} />}
      {event.isCancelled && <div className="notice" style={{ marginTop: 18 }}>Hoạt động này đã bị hủy.</div>}
      {canManage && !event.isCancelled && <EventCancelForm eventId={event.id} />}
    </section>
  </AppShell>;
}
