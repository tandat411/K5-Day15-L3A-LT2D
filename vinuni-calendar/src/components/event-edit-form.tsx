"use client";
import { useState } from "react";
import { updateEvent } from "@/app/events/actions";

type InitialEvent = { id: string; title: string; description: string | null; type: string; startsAt: string; endsAt: string; location: string; onlineUrl: string | null; assigneeEmail: string; visibility: string; courseCode: string };
const toLocal = (value: string) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value)).replace(" ", "T");

export function EventEditForm({ event }: { event: InitialEvent }) {
  const [message, setMessage] = useState(""); const [ok, setOk] = useState(false);
  async function submit(formData: FormData) { for (const key of ["startsAt", "endsAt"]) { const value = String(formData.get(key) ?? ""); if (value) formData.set(key, `${value}:00+07:00`); } const result = await updateEvent(formData); setMessage(result.message); setOk(result.ok); }
  return <details style={{ marginTop: 22, borderTop: "1px solid var(--line)", paddingTop: 18 }}><summary style={{ fontSize: 12, fontWeight: 650, cursor: "pointer", color: "var(--blue)" }}>Chỉnh sửa hoạt động</summary><form action={submit} className="form-grid" style={{ marginTop: 16 }}><input type="hidden" name="eventId" value={event.id} />
    <label className="form-field" style={{ gridColumn: "1 / -1" }}><span className="form-label">Tên hoạt động</span><input className="form-input" name="title" defaultValue={event.title} required /></label>
    <label className="form-field"><span className="form-label">Loại</span><select className="form-select" name="type" defaultValue={event.type}>{[["class", "Lớp học"], ["teaching", "Lịch dạy"], ["mentor_duty", "Duty / ca trực"], ["workshop", "Workshop"], ["office_hour", "Office hour"]].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label className="form-field"><span className="form-label">Phạm vi</span><select className="form-select" name="visibility" defaultValue={event.visibility}><option value="public">Công khai</option><option value="assigned">Được phân công</option><option value="private">Riêng tư</option></select></label>
    <label className="form-field"><span className="form-label">Bắt đầu</span><input className="form-input" type="datetime-local" name="startsAt" defaultValue={toLocal(event.startsAt)} required /></label>
    <label className="form-field"><span className="form-label">Kết thúc</span><input className="form-input" type="datetime-local" name="endsAt" defaultValue={toLocal(event.endsAt)} required /></label>
    <input type="hidden" name="timezone" value="Asia/Ho_Chi_Minh" />
    <label className="form-field"><span className="form-label">Địa điểm</span><input className="form-input" name="location" defaultValue={event.location} /></label>
    <label className="form-field"><span className="form-label">Email người phụ trách</span><input className="form-input" type="email" name="assigneeEmail" defaultValue={event.assigneeEmail} /></label>
    <label className="form-field"><span className="form-label">Mã khóa học</span><input className="form-input" name="courseCode" defaultValue={event.courseCode} /></label>
    <label className="form-field"><span className="form-label">Link trực tuyến</span><input className="form-input" type="url" name="onlineUrl" defaultValue={event.onlineUrl ?? ""} /></label>
    <label className="form-field" style={{ gridColumn: "1 / -1" }}><span className="form-label">Mô tả</span><textarea className="form-textarea" name="description" rows={3} defaultValue={event.description ?? ""} /></label>
    {message && <p className={ok ? "toast" : "form-error"} role="status" style={{ gridColumn: "1 / -1" }}>{message}</p>}<div className="form-actions" style={{ gridColumn: "1 / -1" }}><button className="btn btn-primary">Lưu thay đổi</button></div>
  </form></details>;
}
