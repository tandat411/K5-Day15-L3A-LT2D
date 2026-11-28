import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CalendarRange,
  Clock,
  FileUp,
  MapPin,
  Presentation,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Video,
} from "lucide-react";
import { EventList } from "@/components/event-list";
import { NoticeCard } from "@/components/notice-card";
import { countPendingTasks } from "@/lib/assignments";
import { activeNoticesFor } from "@/lib/notices";
import { toNoticeView } from "@/lib/notice-view";
import { LiveClock } from "@/components/live-clock";
import { UserAvatar } from "@/components/user-avatar";
import { formatRelative, formatVnDateTime, formatVnRange, formatVnTime, vnDayKey, vnNow } from "@/lib/datetime";
import { upcomingForMe, type EventListItem } from "@/lib/events";
import { can, type RoleKey } from "@/lib/permissions";
import { roleLabel } from "@/lib/role-labels";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { myUpcomingWorkshops } from "@/lib/workshops";

export const metadata: Metadata = { title: "Trang chính" };

type Shortcut = { href: string; label: string; icon: typeof CalendarDays };

// Quick links depend on roles (links are a convenience; every page re-checks permissions).
function shortcutsFor(roles: RoleKey[]): Shortcut[] {
  const list: Shortcut[] = [
    { href: "/calendar", label: "Lịch đầy đủ", icon: CalendarDays },
    { href: "/workshops", label: "Workshop", icon: Presentation },
    { href: "/office-hours", label: "Office hour", icon: Clock },
  ];
  if (roles.some((r) => ["admin", "staff", "mentor", "lab_coach"].includes(r)))
    list.push({ href: "/duties", label: "Mentor duty", icon: ShieldCheck });
  if (can(roles, "user:manage"))
    list.push(
      { href: "/admin/users", label: "Người dùng", icon: Users },
      { href: "/admin/import", label: "Nhập CSV / Excel", icon: FileUp },
    );
  return list;
}

function greeting(hour: number) {
  if (hour < 11) return "Chào buổi sáng";
  if (hour < 13) return "Chào buổi trưa";
  if (hour < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

const placeOf = (e: EventListItem) => e.locationCode ?? (e.onlineUrl ? "Online" : "Chưa có phòng");

export default async function DashboardPage() {
  const user = await requireUser();
  const { now, dayKey, hour, label } = vnNow();
  const doesWork = user.roles.some((r) => ["admin", "staff", "mentor", "lab_coach", "lecturer"].includes(r));
  const [week, workshops, notices, pendingTasks] = await Promise.all([
    upcomingForMe(user, { limit: 200, hours: 24 * 7 }),
    myUpcomingWorkshops(user.id),
    activeNoticesFor(user),
    doesWork ? countPendingTasks(user.id) : 0,
  ]);
  const today = week.filter((e) => vnDayKey(e.startsAt) <= dayKey); // started today or earlier and still running
  const later = week.filter((e) => vnDayKey(e.startsAt) > dayKey);
  const next = week[0] ?? null;
  const isLive = (e: EventListItem) => e.startsAt <= now && e.endsAt > now;
  const openRegs = notices.filter((n) => n.kind === "registration" && !n.done);
  const urgent = openRegs.find((n) => n.importance !== "normal" || n.pinned) ?? null;
  const todo = openRegs.filter((n) => n.id !== urgent?.id);
  const news = notices.filter((n) => n.kind !== "registration");
  const isGuest = user.roles.length === 1 && user.roles[0] === "guest";

  const stats = [
    { label: "Còn lại hôm nay", value: today.length, icon: Sun },
    { label: "7 ngày tới", value: week.length, icon: CalendarRange },
    {
      label: "Workshop đã đăng ký",
      value: workshops.filter((w) => w.status === "registered").length,
      icon: Presentation,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <UserAvatar name={user.name} image={user.image} size="md" className="hidden sm:flex" />
          <div className="min-w-0">
            <p className="text-muted-foreground text-sm">{greeting(hour)},</p>
            <h1 className="text-primary text-2xl leading-tight font-semibold text-balance">{user.name}</h1>
            <p className="text-muted-foreground mt-0.5 text-xs">{user.roles.map(roleLabel).join(" · ")}</p>
          </div>
        </div>
        <LiveClock fallbackDate={label} className="shrink-0 sm:min-w-56" />
      </div>

      {isGuest && (
        <p className="bg-warning text-warning-foreground rounded-lg px-4 py-3 text-sm">
          Tài khoản chưa được cấp vai trò nên chỉ xem được nội dung công khai. Liên hệ quản trị viên.
        </p>
      )}

      {/* Important "please register" items stay pinned on top until done or expired. */}
      {urgent && <NoticeCard n={toNoticeView(urgent, now)} compact />}

      {/* Quick ask → /hoi?q=… (plain GET form, works before JS loads) */}
      {can(user.roles, "assistant:ask") && (
        <form action="/hoi" className="relative" role="search" aria-label="Hỏi về lịch">
          <Sparkles className="text-primary absolute top-1/2 left-4 size-5 -translate-y-1/2" aria-hidden />
          <input
            name="q"
            required
            minLength={2}
            maxLength={300}
            enterKeyHint="send"
            placeholder="Hỏi lịch: Thứ 7 này học phòng nào?"
            aria-label="Câu hỏi về lịch"
            className="bg-card focus-visible:ring-ring/50 h-13 w-full rounded-2xl border pr-14 pl-12 text-[15px] shadow-sm outline-none focus-visible:ring-3"
          />
          <button
            type="submit"
            aria-label="Hỏi"
            className="bg-primary text-primary-foreground absolute top-1/2 right-1.5 flex size-10 -translate-y-1/2 items-center justify-center rounded-xl"
          >
            <ArrowRight className="size-5" aria-hidden />
          </button>
        </form>
      )}

      {/* Next up */}
      {next ? (
        <section
          aria-label="Lịch tiếp theo"
          className="bg-primary text-primary-foreground relative overflow-hidden rounded-2xl p-5 sm:p-6"
          style={{
            backgroundImage: "radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-white/15 px-2.5 py-1 font-medium">Tiếp theo · {next.typeLabel}</span>
            <span
              className={cn(
                "rounded-full px-2.5 py-1 font-semibold",
                isLive(next) ? "bg-success text-success-foreground" : "bg-white text-primary",
              )}
            >
              {isLive(next) ? "Đang diễn ra" : `Bắt đầu ${formatRelative(next.startsAt, now)}`}
            </span>
          </div>
          <h2 className="mt-3 text-xl leading-snug font-semibold sm:text-2xl">{next.title}</h2>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/85">
            <span className="flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden /> {formatVnRange(next.startsAt, next.endsAt)}
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden /> {placeOf(next)}
              {next.courseCode && ` · ${next.courseCode}`}
            </span>
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href={`/calendar/events/${next.id}?from=dashboard`}
              className="text-primary inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-4 text-sm font-medium hover:bg-white/90"
            >
              Xem chi tiết <ArrowRight className="size-4" aria-hidden />
            </Link>
            {next.onlineUrl && (
              <a
                href={next.onlineUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/30 px-4 text-sm font-medium hover:bg-white/10"
              >
                <Video className="size-4" aria-hidden /> Vào phòng online
              </a>
            )}
          </div>
        </section>
      ) : (
        <section className="bg-card rounded-2xl border border-dashed p-6 text-center">
          <CalendarDays className="text-muted-foreground mx-auto mb-2 size-8" aria-hidden />
          <p className="font-medium">Không có lịch nào trong 7 ngày tới</p>
          <p className="text-muted-foreground mt-1 text-sm">Khi có lịch mới, lịch sẽ hiện ở đây.</p>
        </section>
      )}

      {/* Things to do: registrations (external forms) + jobs waiting for my answer */}
      {(todo.length > 0 || pendingTasks > 0) && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Việc cần làm</h2>
            <Link href="/thong-bao" className="text-primary text-sm hover:underline">
              Tất cả
            </Link>
          </div>
          {pendingTasks > 0 && (
            <Link
              href="/viec"
              className="bg-warning text-warning-foreground flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-medium"
            >
              Bạn có {pendingTasks} ca chờ xác nhận
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
          {todo.slice(0, 3).map((n) => (
            <NoticeCard key={n.id} n={toNoticeView(n, now)} compact />
          ))}
        </section>
      )}
      {news.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Bảng tin</h2>
          {news.slice(0, 2).map((n) => (
            <NoticeCard key={n.id} n={toNoticeView(n, now)} compact />
          ))}
        </section>
      )}

      {/* Stats */}
      <ul className="grid grid-cols-3 gap-3">
        {stats.map(({ label, value, icon: Icon }) => (
          <li key={label} className="bg-card rounded-xl border p-3 sm:p-4">
            <Icon className="text-primary mb-2 size-4" aria-hidden />
            <p className="text-primary text-2xl font-semibold tabular-nums">{value}</p>
            <p className="text-muted-foreground text-xs leading-tight">{label}</p>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Today + coming days */}
        <div className="space-y-6 lg:col-span-2">
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Hôm nay</h2>
              <Link href="/calendar" className="text-primary text-sm hover:underline">
                Mở lịch
              </Link>
            </div>
            {today.length === 0 ? (
              <p className="text-muted-foreground bg-card rounded-xl border border-dashed p-6 text-center text-sm">
                Hôm nay bạn không còn lịch nào.
              </p>
            ) : (
              <ol className="bg-card divide-y rounded-xl border">
                {today.map((e) => (
                  <li key={e.id}>
                    <Link
                      href={`/calendar/events/${e.id}?from=dashboard`}
                      className="hover:bg-muted flex items-center gap-4 px-4 py-3"
                    >
                      <span className="w-12 shrink-0 text-sm leading-tight tabular-nums">
                        <span className="block font-semibold">{formatVnTime(e.startsAt)}</span>
                        <span className="text-muted-foreground block text-xs">{formatVnTime(e.endsAt)}</span>
                      </span>
                      <span className="h-10 w-1 shrink-0 rounded-full" style={{ background: e.color }} aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{e.title}</span>
                        <span className="text-muted-foreground block truncate text-xs">
                          {e.typeLabel} · {placeOf(e)}
                          {e.courseCode && ` · ${e.courseCode}`}
                        </span>
                      </span>
                      {isLive(e) && (
                        <span className="bg-success text-success-foreground shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium">
                          Đang diễn ra
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section>
            <h2 className="mb-3 font-semibold">Những ngày tới</h2>
            <EventList from="dashboard" events={later.slice(0, 8)} empty="Không có lịch nào trong 6 ngày tiếp theo." />
          </section>
        </div>

        {/* Side column */}
        <div className="space-y-6">
          <section className="bg-card rounded-xl border p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Workshop của tôi</h2>
              <Link href="/workshops" className="text-primary text-sm hover:underline">
                Tất cả
              </Link>
            </div>
            {workshops.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                Bạn chưa đăng ký workshop nào.{" "}
                <Link href="/workshops" className="text-primary hover:underline">
                  Xem workshop sắp tới
                </Link>
              </p>
            ) : (
              <ul className="space-y-3">
                {workshops.map((w) => (
                  <li key={w.id}>
                    <Link href={`/workshops/${w.id}`} className="group block">
                      <span className="group-hover:text-primary block truncate text-sm font-medium">{w.title}</span>
                      <span className="text-muted-foreground flex items-center gap-2 text-xs">
                        {formatVnDateTime(w.startsAt)}
                        {w.locationCode && ` · ${w.locationCode}`}
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-px text-[10px] font-medium",
                            w.status === "registered"
                              ? "bg-success text-success-foreground"
                              : "bg-warning text-warning-foreground",
                          )}
                        >
                          {w.status === "registered" ? "Đã giữ chỗ" : "Danh sách chờ"}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="mb-3 font-semibold">Truy cập nhanh</h2>
            <ul className="grid grid-cols-2 gap-2">
              {shortcutsFor(user.roles).map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="bg-card hover:border-primary/30 hover:text-primary flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition-colors"
                  >
                    <Icon className="text-primary size-4 shrink-0" aria-hidden />
                    <span className="truncate">{label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
