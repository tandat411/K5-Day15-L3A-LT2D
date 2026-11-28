import { AppShell } from "@/components/app-shell";
import { AdminUserActions } from "@/components/admin-user-actions";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { CreateUserForm } from "@/app/admin/users/create-user-form";

export default async function UsersPage() {
  await requireRole("admin");
  const users = await db.user.findMany({ include: { roles: { include: { role: true } } }, orderBy: { createdAt: "desc" }, take: 100 });
  return <AppShell current="/admin/users"><div className="page-heading"><div><div className="eyebrow">Quản trị</div><h1 className="page-title">Người dùng & vai trò</h1><p className="page-subtitle">Quyền được xác thực ở server trước khi truy cập dữ liệu.</p></div><button className="btn btn-primary">Thêm người dùng</button></div>
    <CreateUserForm /><div className="notice" style={{ marginBottom: 15 }}>Tài khoản mới nhận mật khẩu tạm ngẫu nhiên; cần triển khai luồng đặt lại mật khẩu qua email trước khi dùng production.</div>
    <section className="surface table-wrap"><table className="data-table"><thead><tr><th>Thành viên</th><th>Email</th><th>Vai trò</th><th>Tạo tài khoản</th><th>Điều chỉnh quyền</th></tr></thead><tbody>{users.map((user) => <tr key={user.id}><td style={{ fontWeight: 600 }}>{user.name}</td><td>{user.email}</td><td>{user.roles.map(({ role }) => <span className="role-badge" key={role.key} style={{ marginRight: 4 }}>{role.key}</span>)}</td><td>{new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" }).format(user.createdAt)}</td><td><AdminUserActions userId={user.id} currentRole={user.roles[0]?.role.key ?? "student"} /></td></tr>)}</tbody></table>{users.length === 0 && <div className="empty-state">Chưa có tài khoản.</div>}</section>
  </AppShell>;
}
