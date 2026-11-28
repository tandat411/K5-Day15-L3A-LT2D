import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";

const providers = [
  { key: "outlook", name: "Outlook Calendar", detail: "Đồng bộ lịch giảng dạy và lịch lớp thông qua Microsoft Graph." },
  { key: "google", name: "Google Calendar", detail: "Đồng bộ lịch cá nhân và sự kiện được chia sẻ." },
  { key: "discord", name: "Discord", detail: "Nhận scheduled event và thông báo chính thức." },
  { key: "fcm", name: "Firebase Cloud Messaging", detail: "Gửi thông báo đẩy đến thiết bị đã đăng ký." },
];
export default async function IntegrationsPage() {
  await requireRole("admin");
  const accounts = await db.integrationAccount.findMany();
  return <AppShell current="/admin/integrations"><div className="page-heading"><div><div className="eyebrow">Quản trị hệ thống</div><h1 className="page-title">Tích hợp hệ thống</h1><p className="page-subtitle">Các kết nối lịch và thông báo được cấu hình riêng cho môi trường triển khai.</p></div></div>
    <div className="notice" style={{ marginBottom: 16 }}>Các connector đang chờ OAuth credentials. Không có tài khoản bên ngoài nào được gọi từ trình duyệt và không có token nào được giả lập.</div>
    <section style={{ display: "grid", gap: 10 }}>{providers.map((provider) => { const account = accounts.find((item) => item.provider === provider.key); return <article key={provider.key} className="surface" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, padding: 18 }}><div><h2 className="surface-title">{provider.name}</h2><p className="surface-note">{provider.detail}</p></div><div style={{ display: "flex", alignItems: "center", gap: 12 }}><span className={`status-badge ${account?.status === "connected" ? "ready" : "pending"}`}>{account?.status === "connected" ? "Đã kết nối" : "Chưa cấu hình"}</span><button className="btn btn-secondary" disabled aria-disabled="true">Cấu hình</button></div></article>; })}</section>
  </AppShell>;
}
