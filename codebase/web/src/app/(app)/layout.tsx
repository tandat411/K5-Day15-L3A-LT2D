import { cookies } from "next/headers";
import Link from "next/link";
import { BottomNav, Sidebar, type NavItem } from "@/components/app-nav";
import { BrandLockup } from "@/components/brand-logo";
import { NotificationBell } from "@/components/notification-bell";
import { SignOutButton } from "@/components/sign-out-button";
import { UserAvatar } from "@/components/user-avatar";
import { can } from "@/lib/permissions";
import { roleLabel } from "@/lib/role-labels";
import { SIDEBAR_COOKIE } from "@/lib/ui-prefs";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const sidebarCollapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "1";

  // Grouped for the sidebar: overview → schedule → my work → admin (data, system) → account.
  const onDuty = user.roles.some((r) => ["admin", "staff", "mentor", "lab_coach"].includes(r));
  const items: NavItem[] = [
    { href: "/dashboard", label: "Trang chính", icon: "LayoutDashboard", section: "overview", mobile: true },
    { href: "/calendar", label: "Lịch", icon: "CalendarDays", section: "schedule", mobile: true },
    { href: "/workshops", label: "Workshop", icon: "Presentation", section: "schedule", mobile: true },
    { href: "/office-hours", label: "Office hour", icon: "Clock", section: "schedule" },
  ];
  if (onDuty) items.push({ href: "/duties", label: "Mentor duty", icon: "ShieldCheck", section: "work" });
  if (can(user.roles, "user:manage")) {
    items.push(
      { href: "/admin/users", label: "Người dùng & vai trò", icon: "Users", section: "data" },
      { href: "/admin/import", label: "Nhập CSV / Excel", icon: "FileUp", section: "data" },
      { href: "/admin/media", label: "Ảnh & file", icon: "Image", section: "data" },
      { href: "/admin/integrations", label: "Tích hợp lịch", icon: "Plug", section: "system" },
      { href: "/admin/notifications", label: "Thông báo hệ thống", icon: "Bell", section: "system" },
    );
  }
  items.push({ href: "/profile", label: "Cá nhân", icon: "User", section: "account", mobile: true });
  const roles = user.roles.map(roleLabel).join(" · ");

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-card/95 sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b px-4 backdrop-blur md:px-6">
        <Link href="/dashboard" aria-label="VinUni Schedule — trang chính" className="rounded-md">
          <BrandLockup priority />
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <NotificationBell />
          <Link
            href="/profile"
            className="hover:bg-muted flex items-center gap-2.5 rounded-lg px-1.5 py-1"
            title={`${user.name} · ${roles}`}
          >
            <UserAvatar name={user.name} image={user.image} />
            <span className="hidden max-w-48 leading-tight sm:block">
              <span className="block truncate text-sm font-medium">{user.name}</span>
              <span className="text-muted-foreground block truncate text-xs">{roles}</span>
            </span>
          </Link>
          <span className="bg-border hidden h-6 w-px sm:block" aria-hidden />
          <SignOutButton />
        </div>
      </header>
      <div className="flex flex-1">
        <Sidebar items={items} defaultCollapsed={sidebarCollapsed} />
        <main className="mx-auto w-full max-w-screen-2xl min-w-0 flex-1 px-4 pt-6 pb-24 md:px-8 md:pb-10">
          {children}
        </main>
      </div>
      <BottomNav items={items} />
    </div>
  );
}
