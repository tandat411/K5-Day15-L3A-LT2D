import { AppShell } from "@/components/app-shell";
import { EventForm } from "@/components/event-form";
import { requireRole } from "@/lib/rbac";

export default async function NewEventPage() {
  await requireRole("staff");
  return <AppShell current="/dashboard"><div className="page-heading"><div><div className="eyebrow">Quản lý lịch</div><h1 className="page-title">Tạo hoạt động</h1><p className="page-subtitle">Thêm sự kiện, lịch dạy, duty hoặc office hour.</p></div></div><EventForm /></AppShell>;
}
