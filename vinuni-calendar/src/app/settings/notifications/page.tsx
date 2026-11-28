import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/lib/rbac";
import { db } from "@/lib/db";
import { saveNotificationPreferences } from "@/app/settings/notifications/actions";
import { PushSetup } from "@/components/push-setup";

export default async function NotificationSettingsPage() {
  const user = await requireUser();
  const preference = await db.notificationPreference.findUnique({ where: { userId: user.id } });
  const isChecked = (value: boolean | undefined) => value ?? true;
  const reminders = preference?.reminderMinutes ?? [15, 60];
  const types = [
    ["classReminder", "Lớp học", preference?.classReminder],
    ["mentorDuty", "Mentor duty / ca trực", preference?.mentorDuty],
    ["workshop", "Workshop", preference?.workshop],
    ["officeHour", "Office hour", preference?.officeHour],
  ] as const;
  return <AppShell current="/settings/notifications"><div className="page-heading"><div><div className="eyebrow">Cá nhân hóa</div><h1 className="page-title">Thông báo</h1><p className="page-subtitle">Chọn các hoạt động bạn muốn được nhắc trước.</p></div></div>
    <section className="surface" style={{ maxWidth: 720, padding: 20 }}><form action={saveNotificationPreferences} style={{ display: "grid", gap: 14 }}><label style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13, fontWeight: 600 }}><input type="checkbox" name="enabled" defaultChecked={preference?.enabled ?? false} /> Bật nhắc lịch trên ứng dụng</label><div style={{ borderTop: "1px solid var(--line)", paddingTop: 15, display: "grid", gap: 12 }}><p className="form-label" style={{ margin: 0 }}>Loại hoạt động</p>{types.map(([name, label, value]) => <label key={name} style={{ display: "flex", gap: 9, alignItems: "center", fontSize: 12 }}><input type="checkbox" name={name} defaultChecked={isChecked(value)} />{label}</label>)}</div><div style={{ borderTop: "1px solid var(--line)", paddingTop: 15 }}><p className="form-label">Nhắc trước</p><div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>{[[15, "15 phút"], [30, "30 phút"], [60, "1 giờ"], [1440, "1 ngày"]].map(([value, label]) => <label key={value} style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 11 }}><input type="checkbox" name="reminderMinutes" value={value} defaultChecked={reminders.includes(Number(value))} />{label}</label>)}</div></div><div className="form-actions"><button className="btn btn-primary">Lưu tùy chọn</button></div></form><div style={{ borderTop: "1px solid var(--line)", marginTop: 20, paddingTop: 18 }}><PushSetup /></div></section>
  </AppShell>;
}
