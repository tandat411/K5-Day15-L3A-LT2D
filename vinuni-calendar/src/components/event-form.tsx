"use client";
import { useState } from "react";
import { createEvent } from "@/app/events/actions";

export function EventForm() {
  const [message, setMessage] = useState(""); const [ok, setOk] = useState(false);
  async function submit(formData: FormData) { setMessage(""); for (const key of ["startsAt", "endsAt"]) { const value = String(formData.get(key) ?? ""); if (value) formData.set(key, `${value}:00+07:00`); } const result = await createEvent(formData); setOk(result.ok); setMessage(result.message); if (result.ok) (document.getElementById("event-form") as HTMLFormElement)?.reset(); }
  return <form id="event-form" action={submit} encType="multipart/form-data" className="surface" style={{ padding: 20, maxWidth: 840 }}>
    <div className="form-grid">
      <label className="form-field" style={{ gridColumn: "1 / -1" }}><span className="form-label">Tên hoạt động</span><input className="form-input" name="title" required minLength={3} maxLength={160} placeholder="Ví dụ: Workshop Product Design" /></label>
      <label className="form-field"><span className="form-label">Loại hoạt động</span><select className="form-select" name="type" defaultValue="class"><option value="class">Lớp học</option><option value="teaching">Lịch dạy</option><option value="mentor_duty">Mentor duty</option><option value="workshop">Workshop</option><option value="office_hour">Office hour</option></select></label>
      <label className="form-field"><span className="form-label">Múi giờ</span><select className="form-select" name="timezone" defaultValue="Asia/Ho_Chi_Minh"><option value="Asia/Ho_Chi_Minh">Asia/Ho_Chi_Minh (UTC+7)</option><option value="UTC">UTC</option></select></label>
      <label className="form-field"><span className="form-label">Bắt đầu</span><input className="form-input" name="startsAt" type="datetime-local" required /></label>
      <label className="form-field"><span className="form-label">Kết thúc</span><input className="form-input" name="endsAt" type="datetime-local" required /></label>
      <label className="form-field"><span className="form-label">Phòng / địa điểm</span><input className="form-input" name="location" placeholder="Ví dụ: D303" /></label>
      <label className="form-field"><span className="form-label">Email người được phân công</span><input className="form-input" name="assigneeEmail" type="email" placeholder="ten@vinuni.edu.vn" /></label>
      <label className="form-field"><span className="form-label">Mã khóa học (nếu có)</span><input className="form-input" name="courseCode" placeholder="Ví dụ: AI20K-L3A" /></label>
      <label className="form-field"><span className="form-label">Link trực tuyến</span><input className="form-input" name="onlineUrl" type="url" placeholder="https://…" /></label>
      <label className="form-field"><span className="form-label">Phạm vi hiển thị</span><select className="form-select" name="visibility" defaultValue="assigned"><option value="assigned">Người được phân công</option><option value="public">Công khai</option><option value="private">Riêng tư</option></select></label>
      <label className="form-field" style={{ gridColumn: "1 / -1" }}><span className="form-label">Mô tả</span><textarea className="form-textarea" name="description" rows={3} maxLength={2000} placeholder="Thông tin cần biết trước khi tham gia" /></label>
      <label className="form-field" style={{ gridColumn: "1 / -1" }}><span className="form-label">Ảnh cover (chỉ áp dụng cho workshop)</span><input className="form-input" name="cover" type="file" accept="image/png,image/jpeg,image/webp" /><span className="form-help">Ảnh được lưu trên MinIO hoặc thư mục local `uploads/`, tối đa 5 MB.</span></label>
    </div>
    {message && <p className={ok ? "toast" : "form-error"} role="status" style={{ marginTop: 15 }}>{message}</p>}
    <div className="form-actions"><button className="btn btn-primary">Tạo hoạt động</button></div>
  </form>;
}
