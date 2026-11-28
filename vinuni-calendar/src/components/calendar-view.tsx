"use client";

import { useMemo, useState } from "react";
import { Calendar, dateFnsLocalizer, Views } from "react-big-calendar";
import { useRouter } from "next/navigation";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { vi } from "date-fns/locale";

const localizer = dateFnsLocalizer({ format, parse, startOfWeek: (date: Date) => startOfWeek(date, { weekStartsOn: 1 }), getDay, locales: { vi } });
export type CalendarEvent = { id: string; title: string; start: string; end: string; kind: string; location: string; locationId?: string | null; courseId?: string | null; courseName?: string | null; assignees?: { id: string; name: string }[]; url?: string | null; note?: string | null };
type CalendarEntry = Omit<CalendarEvent, "start" | "end"> & { start: Date; end: Date };
const labels: Record<string, string> = { class: "Lớp học", teaching: "Lịch dạy", mentor_duty: "Duty / ca trực", workshop: "Workshop", office_hour: "Office hour" };
export function CalendarView({ events }: { events: CalendarEvent[] }) {
  const router = useRouter();
  const [kind, setKind] = useState("all");
  const [courseId, setCourseId] = useState("all"); const [locationId, setLocationId] = useState("all"); const [assigneeId, setAssigneeId] = useState("all");
  const courses = [...new Map(events.filter((event) => event.courseId).map((event) => [event.courseId!, { id: event.courseId!, name: event.courseName ?? "Khóa học" }])).values()];
  const locations = [...new Map(events.filter((event) => event.locationId).map((event) => [event.locationId!, { id: event.locationId!, name: event.location }])).values()];
  const assignees = [...new Map(events.flatMap((event) => event.assignees ?? []).map((person) => [person.id, person])).values()];
  const mapped = useMemo(() => events.filter((e) => (kind === "all" || kind === e.kind) && (courseId === "all" || courseId === e.courseId) && (locationId === "all" || locationId === e.locationId) && (assigneeId === "all" || e.assignees?.some((person) => person.id === assigneeId))).map((e) => ({ ...e, start: new Date(e.start), end: new Date(e.end) })), [events, kind, courseId, locationId, assigneeId]);
  return <div className="calendar-wrap">
    <div className="surface-head" style={{ padding: "0 0 12px", border: 0, flexWrap: "wrap" }}><div><h2 className="surface-title">Lịch hoạt động</h2><div className="surface-note">Lịch được hiển thị theo quyền và phạm vi phân công của bạn.</div></div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><select aria-label="Lọc loại sự kiện" className="form-select" value={kind} onChange={(e) => setKind(e.target.value)} style={{ width: "auto", minWidth: 140, padding: "7px 28px 7px 9px", fontSize: 10 }}><option value="all">Tất cả loại</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>{courses.length > 0 && <select aria-label="Lọc khóa học" className="form-select" value={courseId} onChange={(e) => setCourseId(e.target.value)} style={{ width: "auto", minWidth: 125, padding: "7px 26px 7px 9px", fontSize: 10 }}><option value="all">Tất cả khóa học</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}</select>}{locations.length > 0 && <select aria-label="Lọc địa điểm" className="form-select" value={locationId} onChange={(e) => setLocationId(e.target.value)} style={{ width: "auto", minWidth: 120, padding: "7px 26px 7px 9px", fontSize: 10 }}><option value="all">Tất cả địa điểm</option>{locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select>}{assignees.length > 0 && <select aria-label="Lọc người dùng được phân công" className="form-select" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} style={{ width: "auto", minWidth: 120, padding: "7px 26px 7px 9px", fontSize: 10 }}><option value="all">Tất cả người dùng</option>{assignees.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select>}</div></div>
    <Calendar<CalendarEntry>
      localizer={localizer}
      events={mapped}
      startAccessor="start"
      endAccessor="end"
      titleAccessor="title"
      defaultView={Views.MONTH}
      views={[Views.MONTH, Views.WEEK, Views.DAY, Views.AGENDA]}
      culture="vi"
      messages={{ next: "Sau", previous: "Trước", today: "Hôm nay", month: "Tháng", week: "Tuần", day: "Ngày", agenda: "Danh sách", date: "Ngày", time: "Giờ", event: "Hoạt động", noEventsInRange: "Không có hoạt động trong khoảng thời gian này." }}
      eventPropGetter={(event) => ({ className: `calendar-event ${event.kind}` })}
      onSelectEvent={(event) => router.push(`/events/${event.id}`)}
      popup
      style={{ height: 540 }}
    />
  </div>;
}
