"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Popover } from "@base-ui/react/popover";
import { Bell, BellRing, CalendarClock, CalendarDays, ListTodo, MessageCircleQuestion, Settings } from "lucide-react";
import type { NotificationFeed } from "@/app/api/notifications/route";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Navbar bell: what starts in the next 24 h + reminders already pushed to me.
// "Read" state lives in localStorage (per device) — no extra table for a convenience badge.
const SEEN_KEY = "vs-notifications-seen";
const SEEN_EVENT = "vs-notifications-seen";
const REFRESH_MS = 5 * 60_000;

function subscribeSeen(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SEEN_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SEEN_EVENT, onChange);
  };
}
function markSeen(keys: string[]) {
  const prev: string[] = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
  localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...keys, ...prev])].slice(0, 200)));
  window.dispatchEvent(new Event(SEEN_EVENT));
}
const keysOf = (f: NotificationFeed) => [
  ...f.todo.map((t) => t.key),
  ...f.answers.map((a) => `a:${a.id}`),
  ...f.upcoming.map((u) => `u:${u.id}`),
  ...f.reminders.map((r) => `r:${r.id}`),
];

const VN = "Asia/Ho_Chi_Minh";
const timeFmt = new Intl.DateTimeFormat("vi-VN", { timeZone: VN, hour: "2-digit", minute: "2-digit", hour12: false });
const rtf = new Intl.RelativeTimeFormat("vi", { numeric: "auto" });
function relative(iso: string, now: number) {
  const minutes = Math.round((new Date(iso).getTime() - now) / 60_000);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  if (Math.abs(minutes) < 1440) return rtf.format(Math.round(minutes / 60), "hour");
  return rtf.format(Math.round(minutes / 1440), "day");
}

async function fetchFeed(): Promise<NotificationFeed | null> {
  try {
    const res = await fetch("/api/notifications", { cache: "no-store" });
    return res.ok ? await res.json() : null;
  } catch {
    return null; // offline / network error → error state with a retry button
  }
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [feed, setFeed] = useState<NotificationFeed | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(0);

  const seenRaw = useSyncExternalStore(
    subscribeSeen,
    () => localStorage.getItem(SEEN_KEY) ?? "[]",
    () => null,
  );
  const seen = useMemo(() => new Set<string>(seenRaw ? JSON.parse(seenRaw) : []), [seenRaw]);
  const unread = feed && seenRaw !== null ? keysOf(feed).filter((k) => !seen.has(k)).length : 0;

  // State is only set in the promise callback, never synchronously inside the effect.
  const load = useCallback(
    () =>
      fetchFeed().then((next) => {
        if (next) setFeed(next);
        setFailed(!next);
        setNow(Date.now());
      }),
    [],
  );

  useEffect(() => {
    const first = setTimeout(load, 0);
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      clearTimeout(first);
      window.removeEventListener("focus", onFocus);
      clearInterval(timer);
    };
  }, [load]);

  // Items that were unread when the panel opened: highlighted for this viewing, then marked read.
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) return;
    void load();
    if (!feed) return;
    const keys = keysOf(feed);
    setFresh(new Set(keys.filter((k) => !seen.has(k))));
    markSeen(keys);
  }

  const isNew = (key: string) => fresh.has(key);
  const close = () => setOpen(false);

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground relative"
            aria-label={unread ? `Thông báo, ${unread} mục mới` : "Thông báo"}
            title="Thông báo"
          />
        }
      >
        <Bell className="size-5" aria-hidden />
        {unread > 0 && (
          <span className="bg-brand-red ring-card absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold text-white ring-2">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={8} className="z-50">
          <Popover.Popup className="bg-popover text-popover-foreground ring-foreground/10 flex max-h-[min(34rem,calc(100dvh-5rem))] w-[min(22rem,calc(100vw-1.5rem))] origin-(--transform-origin) flex-col overflow-hidden rounded-xl shadow-lg ring-1 transition-[opacity,scale] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <Popover.Title className="text-primary font-semibold">Thông báo</Popover.Title>
              <Link
                href="/profile"
                onClick={close}
                className="text-muted-foreground hover:text-primary flex items-center gap-1 text-xs"
              >
                <Settings className="size-3.5" aria-hidden /> Cài đặt nhắc
              </Link>
            </div>

            <div className="flex-1 overflow-y-auto">
              {!feed && !failed && (
                <div className="space-y-3 p-4" aria-label="Đang tải">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="bg-muted h-12 animate-pulse rounded-lg" />
                  ))}
                </div>
              )}

              {!feed && failed && (
                <div className="p-6 text-center text-sm">
                  <p className="text-muted-foreground">Không tải được thông báo.</p>
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
                    Thử lại
                  </Button>
                </div>
              )}

              {feed && (
                <>
                  {feed.todo.length > 0 && (
                    <Section icon={ListTodo} title="Cần làm">
                      {feed.todo.map((t) => (
                        <Item key={t.key} href={t.href} onClick={close} unread={isNew(t.key)}>
                          <ListTodo
                            className={cn("mt-0.5 size-4 shrink-0", t.urgent ? "text-destructive" : "text-primary")}
                            aria-hidden
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{t.title}</span>
                            <span className="text-muted-foreground block truncate text-xs">{t.detail}</span>
                          </span>
                        </Item>
                      ))}
                    </Section>
                  )}
                  {feed.answers.length > 0 && (
                    <Section icon={MessageCircleQuestion} title="Admin đã xác nhận">
                      {feed.answers.map((a) => (
                        <Item
                          key={a.id}
                          href={a.eventId ? `/calendar/events/${a.eventId}` : "/hoi"}
                          onClick={close}
                          unread={isNew(`a:${a.id}`)}
                        >
                          <MessageCircleQuestion className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{a.title ?? "Câu hỏi về lịch"}</span>
                            <span className="text-muted-foreground line-clamp-2 text-xs">
                              {a.resolution} · {relative(a.resolvedAt, now)}
                            </span>
                          </span>
                        </Item>
                      ))}
                    </Section>
                  )}
                  <Section icon={CalendarClock} title="Sắp diễn ra · 24 giờ tới">
                    {feed.upcoming.length === 0 ? (
                      <Empty text="Không có lịch nào trong 24 giờ tới." />
                    ) : (
                      feed.upcoming.map((e) => {
                        const live = new Date(e.startsAt).getTime() <= now;
                        return (
                          <Item
                            key={e.id}
                            href={`/calendar/events/${e.id}`}
                            onClick={close}
                            unread={isNew(`u:${e.id}`)}
                          >
                            <span
                              className="mt-1.5 size-2 shrink-0 rounded-full"
                              style={{ backgroundColor: e.color }}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">{e.title}</span>
                              <span className="text-muted-foreground block truncate text-xs">
                                {timeFmt.format(new Date(e.startsAt))}–{timeFmt.format(new Date(e.endsAt))}
                                {e.place && ` · ${e.place}`} · {e.typeLabel}
                              </span>
                            </span>
                            <span
                              className={cn(
                                "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium",
                                live ? "bg-success text-success-foreground" : "bg-secondary text-primary",
                              )}
                            >
                              {live ? "Đang diễn ra" : relative(e.startsAt, now)}
                            </span>
                          </Item>
                        );
                      })
                    )}
                  </Section>

                  <Section icon={BellRing} title="Đã nhắc gần đây">
                    {feed.reminders.length === 0 ? (
                      <Empty text="Chưa có nhắc lịch nào trong 7 ngày qua. Bật thông báo ở trang Cá nhân để nhận nhắc." />
                    ) : (
                      feed.reminders.map((r) => (
                        <Item
                          key={r.id}
                          href={`/calendar/events/${r.eventId}`}
                          onClick={close}
                          unread={isNew(`r:${r.id}`)}
                        >
                          <BellRing className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{r.title}</span>
                            <span className="text-muted-foreground block truncate text-xs">
                              {r.label}
                              {r.place && ` · ${r.place}`} · {relative(r.sentAt, now)}
                            </span>
                          </span>
                        </Item>
                      ))
                    )}
                  </Section>
                </>
              )}
            </div>

            <Link
              href="/calendar"
              onClick={close}
              className="text-primary hover:bg-muted flex items-center justify-center gap-1.5 border-t py-2.5 text-sm font-medium"
            >
              <CalendarDays className="size-4" aria-hidden /> Mở lịch đầy đủ
            </Link>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Section({ icon: Icon, title, children }: { icon: typeof Bell; title: string; children: React.ReactNode }) {
  return (
    <section className="border-b py-2 last:border-b-0">
      <h3 className="text-muted-foreground flex items-center gap-1.5 px-4 py-1.5 text-[11px] font-semibold tracking-wider uppercase">
        <Icon className="size-3.5" aria-hidden /> {title}
      </h3>
      <ul>{children}</ul>
    </section>
  );
}

function Item(props: { href: string; onClick: () => void; unread: boolean; children: React.ReactNode }) {
  return (
    <li>
      <Link
        href={props.href}
        onClick={props.onClick}
        className={cn(
          "hover:bg-muted relative flex items-start gap-3 px-4 py-2.5 transition-colors",
          props.unread &&
            "bg-secondary/60 before:bg-brand-red before:absolute before:inset-y-3 before:left-1.5 before:w-0.5 before:rounded-full",
        )}
      >
        {props.children}
        {props.unread && <span className="sr-only">(mới)</span>}
      </Link>
    </li>
  );
}

function Empty({ text }: { text: string }) {
  return <li className="text-muted-foreground px-4 py-3 text-xs">{text}</li>;
}
