import Link from "next/link";
import { AppNav, type NavItem } from "@/components/app-nav";
import { SignOutButton } from "@/components/sign-out-button";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";

const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  staff: "Staff",
  lecturer: "Giảng viên",
  mentor: "Mentor",
  lab_coach: "Lab coach",
  student: "Sinh viên",
  guest: "Khách",
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  const items: NavItem[] = [
    { href: "/dashboard", label: "Trang chính", icon: "LayoutDashboard" },
    { href: "/calendar", label: "Lịch", icon: "CalendarDays" },
    { href: "/workshops", label: "Workshop", icon: "Presentation" },
    { href: "/profile", label: "Cá nhân", icon: "User" },
  ];
  if (can(user.roles, "user:manage")) {
    items.push(
      { href: "/admin/users", label: "Người dùng & vai trò", icon: "Users", adminOnly: true },
      { href: "/admin/import", label: "Nhập CSV", icon: "FileUp", adminOnly: true },
      { href: "/admin/integrations", label: "Tích hợp", icon: "Plug", adminOnly: true },
      { href: "/admin/notifications", label: "Thông báo", icon: "Bell", adminOnly: true },
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-primary text-primary-foreground sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-2">
        <Link href="/dashboard" className="font-semibold">
          VinUni Schedule
        </Link>
        <div className="flex items-center gap-2 text-sm">
          <span className="hidden sm:inline">
            {user.name} · {user.roles.map((r) => ROLE_LABEL[r] ?? r).join(", ")}
          </span>
          <div className="bg-card text-foreground rounded-lg">
            <SignOutButton />
          </div>
        </div>
      </header>
      <div className="flex flex-1">
        <AppNav items={items} variant="sidebar" />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 md:pb-8">{children}</main>
      </div>
      <AppNav items={items} variant="bottom" />
    </div>
  );
}
