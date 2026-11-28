import Link from "next/link";
import { redirect } from "next/navigation";
import { getIdentity } from "@/lib/rbac";
import { InstallPrompt } from "@/components/install-prompt";
import { SignOutButton } from "@/components/sign-out-button";
import type { AppRole } from "@/lib/rbac";

const roleNames: Record<string, string> = { admin: "Quản trị viên", staff: "Điều phối", lecturer: "Giảng viên", mentor: "Mentor", lab_coach: "Lab coach", student: "Sinh viên", guest: "Khách" };
const nav: { href: string; label: string; roles: AppRole[] }[] = [
  { href: "/dashboard", label: "Lịch của tôi", roles: ["admin", "staff", "lecturer", "mentor", "lab_coach", "student"] },
  { href: "/workshops", label: "Workshop", roles: ["admin", "staff", "lecturer", "mentor", "lab_coach", "student"] },
  { href: "/settings/notifications", label: "Thông báo", roles: ["admin", "staff", "lecturer", "mentor", "lab_coach", "student"] },
  { href: "/admin/users", label: "Người dùng & vai trò", roles: ["admin"] },
  { href: "/admin/import", label: "Nhập lịch từ CSV", roles: ["admin", "staff"] },
  { href: "/admin/integrations", label: "Tích hợp hệ thống", roles: ["admin"] },
];

export async function AppShell({ children, current }: { children: React.ReactNode; current: string }) {
  const user = await getIdentity();
  if (!user) redirect("/login");
  const initials = user.name.split(/\s+/).slice(-2).map((part) => part[0]).join("").toUpperCase();
  return <div className="app-frame">
    <aside className="side-rail">
      <Link href="/dashboard" className="brand"><span className="brand-mark">VU</span><span className="brand-name">VinUni Campus<span className="brand-caption">Academic calendar</span></span></Link>
      <div className="rail-label">Không gian của bạn</div>
      <nav className="rail-nav" aria-label="Điều hướng chính">
        {nav.filter((item) => item.roles.some((role) => user.roles.includes(role)) || user.roles.includes("admin")).map((item) => <Link key={item.href} href={item.href} className={`rail-link ${current === item.href ? "active" : ""}`}>{item.label}</Link>)}
      </nav>
      <div className="rail-bottom"><div className="rail-user">{user.name}</div><div className="rail-role">{user.roles.map((role) => roleNames[role] ?? role).join(" · ")}</div><SignOutButton /></div>
    </aside>
    <main className="main-frame"><header className="topbar"><span className="crumb">VinUniversity <span aria-hidden="true">/</span> {nav.find((item) => item.href === current)?.label ?? "Tổng quan"}</span><div className="topbar-right"><span className="avatar" aria-hidden="true">{initials}</span><span className="user-short">{user.name}<span className="topbar-role">{user.roles.map((role) => roleNames[role] ?? role).join(" · ")}</span></span></div></header><div className="page-content">{children}</div></main>
    <InstallPrompt />
  </div>;
}
