"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarDays,
  Clock,
  FileUp,
  Image,
  LayoutDashboard,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Presentation,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SIDEBAR_COOKIE } from "@/lib/ui-prefs";
import { cn } from "@/lib/utils";

const ICONS = {
  LayoutDashboard,
  CalendarDays,
  Presentation,
  User,
  Users,
  FileUp,
  Plug,
  Bell,
  Clock,
  ShieldCheck,
  Image,
};
export type NavSection = "overview" | "schedule" | "work" | "data" | "system" | "account";
export type NavItem = {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  section: NavSection;
  mobile?: boolean; // shown directly in the bottom bar; the rest go under "Thêm"
};

// Order = order on screen. Admin sections are drawn together inside a separate "Quản trị" block;
// "account" is pinned to the bottom of the sidebar.
const SECTIONS: { key: NavSection; title: string; admin?: boolean }[] = [
  { key: "overview", title: "Tổng quan" },
  { key: "schedule", title: "Lịch & sự kiện" },
  { key: "work", title: "Công việc của tôi" },
  { key: "data", title: "Người dùng & dữ liệu", admin: true },
  { key: "system", title: "Hệ thống", admin: true },
  { key: "account", title: "Tài khoản" },
];

function useIsActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
}

function groupBySection(items: NavItem[], keep: (s: (typeof SECTIONS)[number]) => boolean = () => true) {
  return SECTIONS.filter(keep)
    .map((s) => ({ ...s, items: items.filter((i) => i.section === s.key) }))
    .filter((g) => g.items.length > 0);
}

function SidebarLink({ item, active, collapsed }: { item: NavItem; active: boolean; collapsed: boolean }) {
  const Icon = ICONS[item.icon];
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      className={cn(
        "relative flex items-center gap-3 rounded-lg py-2 text-sm transition-colors",
        collapsed ? "justify-center px-0" : "px-3",
        active
          ? "bg-secondary text-primary before:bg-brand-red font-medium before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className={cn("size-4.5 shrink-0", active && "text-primary")} aria-hidden />
      <span className={cn("truncate", collapsed && "sr-only")}>{item.label}</span>
    </Link>
  );
}

function SidebarGroup(props: { title: string; items: NavItem[]; hideTitle?: boolean; collapsed: boolean }) {
  const isActive = useIsActive();
  return (
    <div role="group" aria-label={props.title}>
      {!props.hideTitle &&
        (props.collapsed ? (
          <hr className="mx-2 mb-2" aria-hidden />
        ) : (
          <p className="text-muted-foreground truncate px-3 pb-1.5 text-[11px] font-semibold tracking-wider uppercase">
            {props.title}
          </p>
        ))}
      <ul className="space-y-0.5">
        {props.items.map((item) => (
          <li key={item.href}>
            <SidebarLink item={item} active={isActive(item.href)} collapsed={props.collapsed} />
          </li>
        ))}
      </ul>
    </div>
  );
}

// Desktop sidebar, collapsible to an icon rail. The state is kept in a cookie so the server renders
// the right width on the next load (no flash). Ctrl/⌘ + B toggles it.
// Hiding links is only a convenience — every page re-checks permissions on the server.
export function Sidebar({ items, defaultCollapsed = false }: { items: NavItem[]; defaultCollapsed?: boolean }) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const personal = groupBySection(items, (s) => !s.admin && s.key !== "account");
  const admin = groupBySection(items, (s) => !!s.admin);
  const account = groupBySection(items, (s) => s.key === "account");

  const toggle = useCallback(() => {
    const next = !collapsed;
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
    setCollapsed(next);
  }, [collapsed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b" && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        "bg-card sticky top-14 hidden h-[calc(100dvh-3.5rem)] shrink-0 flex-col border-r transition-[width] duration-200 md:flex",
        collapsed ? "w-16" : "w-60",
      )}
    >
      <nav
        aria-label="Điều hướng chính"
        className={cn("flex-1 space-y-5 overflow-x-hidden overflow-y-auto py-4", collapsed ? "px-2" : "px-3")}
      >
        {personal.map((g) => (
          <SidebarGroup
            key={g.key}
            title={g.title}
            items={g.items}
            hideTitle={g.key === "overview"}
            collapsed={collapsed}
          />
        ))}

        {admin.length > 0 &&
          (collapsed ? (
            // Same grey box as the expanded "Quản trị" block, so admin links stay visually apart.
            <div className="bg-muted/60 space-y-2 rounded-xl border p-1 py-2" role="group" aria-label="Quản trị">
              {admin.map((g, i) => (
                <SidebarGroup key={g.key} title={g.title} items={g.items} hideTitle={i === 0} collapsed />
              ))}
            </div>
          ) : (
            <div className="bg-muted/60 space-y-4 rounded-xl border p-2 pt-3">
              <p className="text-primary flex items-center gap-1.5 px-2 text-xs font-semibold">
                <ShieldCheck className="size-3.5" aria-hidden /> Quản trị
              </p>
              {admin.map((g) => (
                <SidebarGroup key={g.key} title={g.title} items={g.items} collapsed={false} />
              ))}
            </div>
          ))}
      </nav>

      <div className={cn("space-y-2 border-t py-3", collapsed ? "px-2" : "px-3")}>
        {account.map((g) => (
          <SidebarGroup key={g.key} title={g.title} items={g.items} hideTitle collapsed={collapsed} />
        ))}
        {!collapsed && <p className="text-muted-foreground px-3 text-xs">Cần hỗ trợ? Liên hệ quản trị viên.</p>}
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
          title={`${collapsed ? "Mở rộng" : "Thu gọn"} (Ctrl + B)`}
          className={cn(
            "text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring/50 flex w-full items-center gap-3 rounded-lg py-2 text-sm transition-colors focus-visible:ring-3 focus-visible:outline-none",
            collapsed ? "justify-center px-0" : "px-3",
          )}
        >
          {collapsed ? (
            <PanelLeftOpen className="size-4.5 shrink-0" aria-hidden />
          ) : (
            <PanelLeftClose className="size-4.5 shrink-0" aria-hidden />
          )}
          {!collapsed && (
            <span className="flex flex-1 items-center justify-between">
              Thu gọn
              <kbd className="bg-muted rounded border px-1.5 font-sans text-[10px]">Ctrl B</kbd>
            </span>
          )}
        </button>
      </div>
    </aside>
  );
}

export function BottomNav({ items }: { items: NavItem[] }) {
  const isActive = useIsActive();
  const [moreOpen, setMoreOpen] = useState(false);
  const primary = items.filter((i) => i.mobile);
  const rest = items.filter((i) => !i.mobile);
  const restActive = rest.some((i) => isActive(i.href));

  const tab = (active: boolean) =>
    cn(
      "flex flex-col items-center gap-1 pt-2 pb-1.5 text-[11px]",
      active ? "text-primary font-semibold" : "text-muted-foreground",
    );
  const pill = (active: boolean) =>
    cn("flex h-7 w-12 items-center justify-center rounded-full transition-colors", active && "bg-secondary");

  return (
    <>
      <nav
        aria-label="Điều hướng chính"
        className="bg-card/95 fixed inset-x-0 bottom-0 z-40 flex border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {primary.map((item) => {
          const Icon = ICONS[item.icon];
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn("flex-1", tab(active))}
            >
              <span className={pill(active)}>
                <Icon className="size-5" aria-hidden />
              </span>
              {item.label}
            </Link>
          );
        })}
        {rest.length > 0 && (
          <button type="button" onClick={() => setMoreOpen(true)} className={cn("flex-1", tab(restActive))}>
            <span className={pill(restActive)}>
              <LayoutGrid className="size-5" aria-hidden />
            </span>
            Thêm
          </button>
        )}
      </nav>

      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent className="top-auto bottom-4 translate-y-0">
          <DialogHeader>
            <DialogTitle>Thêm</DialogTitle>
          </DialogHeader>
          {groupBySection(rest).map(({ key, title, items }) => (
            <div key={key}>
              <p className="text-muted-foreground pb-2 text-[11px] font-semibold tracking-wider uppercase">{title}</p>
              <div className="grid grid-cols-3 gap-2">
                {items.map((item) => {
                  const Icon = ICONS[item.icon];
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex flex-col items-center gap-1.5 rounded-lg border p-3 text-center text-xs",
                        active ? "border-primary bg-secondary text-primary font-medium" : "hover:bg-muted",
                      )}
                    >
                      <Icon className="size-5" aria-hidden />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </DialogContent>
      </Dialog>
    </>
  );
}
