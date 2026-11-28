"use client";
import { useState } from "react";
import { updateUserRole } from "@/app/admin/users/actions";

const roleOptions = ["student", "lecturer", "mentor", "lab_coach", "staff", "admin"];
export function AdminUserActions({ userId, currentRole }: { userId: string; currentRole: string }) {
  const [busy, setBusy] = useState(false);
  return <form action={async (formData) => { setBusy(true); await updateUserRole(formData); setBusy(false); }} style={{ display: "flex", gap: 7, alignItems: "center" }}>
    <input type="hidden" name="userId" value={userId} />
    <select aria-label="Vai trò mới" className="form-select" name="role" defaultValue={currentRole} style={{ padding: "6px 25px 6px 8px", fontSize: 10, minWidth: 125 }}>{roleOptions.map((role) => <option key={role} value={role}>{role.replace("_", " ")}</option>)}</select>
    <button className="btn btn-secondary" disabled={busy} style={{ minHeight: 32, padding: "0 10px", fontSize: 10 }}>{busy ? "Lưu…" : "Lưu"}</button>
  </form>;
}
