"use client";
import { useState } from "react";
import { createUser } from "@/app/admin/users/actions";

export function CreateUserForm() {
  const [message, setMessage] = useState("");
  async function submit(data: FormData) { const result = await createUser(data); setMessage(result.message); if (result.ok) (document.getElementById("create-user") as HTMLFormElement)?.reset(); }
  return <form id="create-user" action={submit} className="surface" style={{ padding: 16, marginBottom: 14, display: "grid", gridTemplateColumns: "1fr 1fr 150px auto", gap: 10, alignItems: "end" }}>
    <label className="form-field"><span className="form-label">Họ và tên</span><input className="form-input" name="name" minLength={2} required /></label>
    <label className="form-field"><span className="form-label">Email VinUniversity</span><input className="form-input" name="email" type="email" required /></label>
    <label className="form-field"><span className="form-label">Vai trò</span><select className="form-select" name="role"><option value="student">Sinh viên</option><option value="lecturer">Giảng viên</option><option value="mentor">Mentor</option><option value="lab_coach">Lab coach</option><option value="staff">Điều phối</option><option value="admin">Admin</option></select></label>
    <button className="btn btn-primary">Tạo tài khoản</button>{message && <p className="form-help" role="status" style={{ gridColumn: "1 / -1" }}>{message}</p>}
  </form>;
}
