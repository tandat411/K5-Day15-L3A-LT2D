"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, CalendarDays, FileUp, LayoutDashboard, Plug, Presentation, User, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = { LayoutDashboard, CalendarDays, Presentation, User, Users, FileUp, Plug, Bell };
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; adminOnly?: boolean };

// Hiding links is only a convenience — every page re-checks permissions on the server.
export function AppNav({ items, variant }: { items: NavItem[]; variant: "sidebar" | "bottom" }) {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  if (variant === "bottom") {
    return (
      <nav
        aria-label="Điều hướng chính"
        className="bg-card fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {items
          .filter((i) => !i.adminOnly)
          .slice(0, 4)
          .map((item) => {
            const Icon = ICONS[item.icon];
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2 text-xs",
                  isActive(item.href) ? "text-primary font-semibold" : "text-muted-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {item.label}
              </Link>
            );
          })}
      </nav>
    );
  }

  return (
    <nav aria-label="Điều hướng chính" className="hidden w-56 shrink-0 flex-col gap-1 border-r p-3 md:flex">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(item.href) ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-lg px-3 py-2 text-sm",
              isActive(item.href) ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
