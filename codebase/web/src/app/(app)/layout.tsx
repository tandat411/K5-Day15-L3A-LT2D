import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { BottomNav, Sidebar, type NavItem } from "@/components/app-nav";
import { BrandLockup } from "@/components/brand-logo";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { NotificationBell } from "@/components/notification-bell";
import { SignOutButton } from "@/components/sign-out-button";
import { UserAvatar } from "@/components/user-avatar";
import { countPendingTasks } from "@/lib/assignments";
import { activeNoticesFor } from "@/lib/notices";
import { can } from "@/lib/permissions";
import { roleLabel } from "@/lib/role-labels";
import { SIDEBAR_COOKIE } from "@/lib/ui-prefs";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const sidebarCollapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "1";

  // Grouped for the sidebar: overview → schedule → my work → admin (data, system) → account.
  // Who gets jobs (coach, lab coach, mentor, lecturer, staff). Admins see "Việc của tôi" only when they
  // also hold one of these roles or actually have a job waiting.
  const worker = user.roles.some((r) => ["staff", "mentor", "lab_coach", "lecturer"].includes(r));
  const isAdmin = can(user.roles, "user:manage");
  const [pendingTasks, myNotices] = await Promise.all([
    worker || isAdmin ? countPendingTasks(user.id) : 0,
    activeNoticesFor(user),
  ]);
  const showTasks = worker || pendingTasks > 0;
  // Mentor duty timetable (who is on duty when) is for everyone except lab coaches: their shifts are
  // personal and live in "Việc của tôi". Admins always see it (they plan it).
  const showDuties = isAdmin || !user.roles.includes("lab_coach");
  const openRegistrations = myNotices.filter((n) => n.kind === "registration" && !n.done).length;

  // Sidebar groups (see SECTIONS in app-nav): overview → my work → calendar → admin (plan, comms, system) → account.
  // `mobile` = position in the phone bottom bar; everything else is under "Thêm".
  const items: NavItem[] = [
    { href: "/dashboard", label: "Trang chính", icon: "LayoutDashboard", section: "overview", mobile: 1 },
    {
      href: "/hoi",
      label: "Hỏi lịch",
      mobileLabel: "Hỏi",
      icon: "Sparkles",
      section: "overview",
      mobile: 3,
      accent: true,
    },
    { href: "/thong-bao", label: "Thông báo", icon: "Newspaper", section: "overview", badge: openRegistrations },
    { href: "/calendar", label: "Lịch", icon: "CalendarDays", section: "schedule", mobile: 2 },
    {
      href: "/workshops",
      label: "Workshop",
      icon: "Presentation",
      section: "schedule",
      ...(showTasks ? {} : { mobile: 4 }),
    },
    { href: "/office-hours", label: "Office hour", icon: "Clock", section: "schedule" },
    { href: "/hoc-truoc", label: "Học trước", icon: "BookOpenCheck", section: "schedule" },
  ];
  if (showDuties)
    items.splice(items.length - 1, 0, {
      href: "/duties",
      label: "Mentor duty",
      icon: "ShieldCheck",
      section: "schedule",
    });
  if (showTasks)
    items.push({
      href: "/viec",
      label: "Việc của tôi",
      mobileLabel: "Việc",
      icon: "ClipboardCheck",
      section: "work",
      mobile: 4,
      badge: pendingTasks,
    });
  if (isAdmin) {
    items.push(
      { href: "/admin/shifts", label: "Phân công ca", icon: "ClipboardList", section: "plan" },
      { href: "/admin/import", label: "Nhập Excel / CSV", icon: "FileUp", section: "plan" },
      { href: "/admin/lessons", label: "Bài học trước (Preclass)", icon: "BookUp", section: "plan" },
      { href: "/admin/media", label: "Ảnh & file", icon: "Image", section: "plan" },
      { href: "/admin/notices", label: "Bảng tin & nhắc việc", icon: "Newspaper", section: "comms" },
      { href: "/admin/announcements", label: "Thông báo theo khoá", icon: "Megaphone", section: "comms" },
      { href: "/admin/assistant", label: "Hỏi lịch — chờ duyệt", icon: "MessageCircleQuestion", section: "comms" },
      { href: "/admin/users", label: "Người dùng & vai trò", icon: "Users", section: "system" },
      { href: "/admin/integrations", label: "Tích hợp lịch", icon: "Plug", section: "system" },
      { href: "/admin/notifications", label: "Thông báo đẩy", icon: "Bell", section: "system" },
    );
  }
  // Coaches / lab coaches post pre-class lessons for their khoá (admins have it under "Lên kế hoạch").
  if (!isAdmin && can(user.roles, "lesson:manage"))
    items.push({ href: "/admin/lessons", label: "Đăng bài học trước", icon: "BookUp", section: "work" });
  if (can(user.roles, "ai:manage"))
    items.push({ href: "/admin/ai", label: "Cài đặt AI", icon: "Bot", section: "system" });
  // "Cá nhân" sits under "Thêm" on phones (the avatar in the header also opens it).
  items.push({ href: "/profile", label: "Cá nhân", icon: "User", section: "account" });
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
          {/* "Đang ở đâu, từ đâu vào" on every page (reads ?from= on links into detail pages) */}
          <Suspense fallback={null}>
            <Breadcrumbs />
          </Suspense>
          {children}
        </main>
      </div>
      <BottomNav items={items} />
    </div>
  );
}
