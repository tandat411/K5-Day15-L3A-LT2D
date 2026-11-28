import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarClock, Clock, MapPin, Plus, Presentation, UserRound, Video } from "lucide-react";
import { CoverImage } from "@/components/cover-image";
import { ImportLink } from "@/components/import-link";
import { buttonVariants } from "@/components/ui/button";
import { formatRelative, formatVnDateTime, formatVnTime, VN_TZ, vnNow } from "@/lib/datetime";
import { calendarDetails } from "@/lib/events";
import { can } from "@/lib/permissions";
import { seatsLeft } from "@/lib/registration";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { listWorkshops, myRegistrationStatuses } from "@/lib/workshops";

export const metadata: Metadata = { title: "Workshop" };

type Workshop = Awaited<ReturnType<typeof listWorkshops>>[number];
type Mine = "registered" | "waitlisted" | undefined;
type Tone = "ok" | "warn" | "full" | "muted" | "mine";

const weekday = new Intl.DateTimeFormat("vi-VN", { weekday: "short", timeZone: VN_TZ });
const dayMonth = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", timeZone: VN_TZ });
const TONE: Record<Tone, string> = {
  ok: "bg-success text-success-foreground",
  warn: "bg-warning text-warning-foreground",
  full: "bg-brand-red text-white",
  muted: "bg-muted text-muted-foreground",
  mine: "bg-primary text-primary-foreground",
};

// One status per card, most useful first: my registration → closed → seats.
function status(w: Workshop, mine: Mine, past: boolean): { label: string; tone: Tone } {
  if (past) return { label: mine === "registered" ? "Bạn đã tham gia" : "Đã diễn ra", tone: "muted" };
  if (mine === "registered") return { label: "✓ Đã đăng ký", tone: "mine" };
  if (mine === "waitlisted") return { label: "Trong hàng chờ", tone: "warn" };
  if (!w.registrationOpen) return { label: "Đóng đăng ký", tone: "muted" };
  const left = seatsLeft(w.capacity, w.registeredCount);
  if (left === null) return { label: "Mở đăng ký", tone: "ok" };
  if (left <= 0) return { label: "Hết chỗ · có hàng chờ", tone: "full" };
  return { label: left <= 5 ? `Sắp hết · còn ${left} chỗ` : `Còn ${left} chỗ`, tone: left <= 5 ? "warn" : "ok" };
}

function Place({ w }: { w: Workshop }) {
  if (w.locationCode)
    return (
      <span className="flex items-center gap-1.5">
        <MapPin className="size-3.5 shrink-0" aria-hidden /> {w.locationCode}
      </span>
    );
  if (w.onlineUrl)
    return (
      <span className="flex items-center gap-1.5">
        <Video className="size-3.5 shrink-0" aria-hidden /> Online
      </span>
    );
  return null;
}

function Seats({ w }: { w: Workshop }) {
  if (!w.capacity)
    return <p className="text-muted-foreground text-xs">{w.registeredCount} người đã đăng ký · không giới hạn chỗ</p>;
  const ratio = Math.min(1, w.registeredCount / w.capacity);
  return (
    <div className="space-y-1">
      <div className="text-muted-foreground flex justify-between text-xs">
        <span>
          {w.registeredCount}/{w.capacity} chỗ
        </span>
        {w.waitlistCount > 0 && <span>{w.waitlistCount} chờ</span>}
      </div>
      <div className="bg-muted h-1.5 overflow-hidden rounded-full" aria-hidden>
        <div
          className={cn(
            "h-full rounded-full",
            ratio >= 1 ? "bg-brand-red" : ratio >= 0.8 ? "bg-amber-500" : "bg-primary",
          )}
          style={{ width: `${Math.max(3, ratio * 100)}%` }}
        />
      </div>
    </div>
  );
}

function DateTile({ date, className }: { date: Date; className?: string }) {
  // formatToParts: vi-VN may join day and month with "/" or "-" depending on the ICU version.
  const parts = dayMonth.formatToParts(date);
  const d = parts.find((p) => p.type === "day")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  return (
    <div className={cn("bg-card/95 w-14 rounded-xl py-1.5 text-center shadow-sm backdrop-blur", className)}>
      <p className="text-brand-red text-[0.65rem] font-semibold uppercase">{weekday.format(date)}</p>
      <p className="text-primary text-xl leading-none font-bold">{d}</p>
      <p className="text-muted-foreground text-[0.65rem]">Th {Number(m)}</p>
    </div>
  );
}

export default async function WorkshopsPage({ searchParams }: PageProps<"/workshops">) {
  const user = await requireUser();
  const sp = await searchParams;
  const when = sp.when === "past" ? "past" : "upcoming";
  const onlyMine = sp.mine === "1";
  const all = await listWorkshops(user, when);
  const [mine, { people }] = await Promise.all([
    myRegistrationStatuses(
      user.id,
      all.map((w) => w.id),
    ),
    calendarDetails(all.map((w) => w.eventId)),
  ]);
  const workshops = onlyMine ? all.filter((w) => mine.has(w.id)) : all;
  const past = when === "past";
  const { now } = vnNow();
  // The next one gets the big card (only in the plain "Sắp tới" list).
  const featured = !past && !onlyMine && workshops.length > 0 ? workshops[0] : null;
  const rest = featured ? workshops.slice(1) : workshops;
  const href = (p: { when?: string; mine?: boolean }) => {
    const q = new URLSearchParams();
    if (p.when === "past") q.set("when", "past");
    if (p.mine) q.set("mine", "1");
    return `/workshops${q.size ? `?${q}` : ""}`;
  };
  const mentors = (w: Workshop) => people.get(w.eventId) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-primary text-2xl font-semibold">Workshop</h1>
          <p className="text-muted-foreground text-sm">
            Buổi chia sẻ và thực hành cùng mentor — xem chi tiết rồi đăng ký giữ chỗ ngay trên app.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can(user.roles, "csv:import") && <ImportLink template="workshop" label="Nhập workshop" />}
          {can(user.roles, "workshop:manage") && (
            <Link href="/workshops/new" className={buttonVariants()}>
              <Plus /> Tạo workshop
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="bg-muted inline-flex rounded-full p-1" aria-label="Thời gian">
          {(["upcoming", "past"] as const).map((k) => (
            <Link
              key={k}
              href={href({ when: k, mine: onlyMine })}
              aria-current={when === k ? "page" : undefined}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                when === k ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {k === "upcoming" ? "Sắp tới" : "Đã qua"}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <span className="text-muted-foreground text-sm">{workshops.length} workshop</span>
          <Link
            href={href({ when, mine: !onlyMine })}
            aria-pressed={onlyMine}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm transition-colors",
              onlyMine ? "border-primary bg-secondary text-primary font-medium" : "hover:bg-muted",
            )}
          >
            {onlyMine ? "✓ " : ""}Tôi đã đăng ký
          </Link>
        </div>
      </div>

      {workshops.length === 0 ? (
        <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center text-sm">
          <Presentation className="size-8" aria-hidden />
          {onlyMine
            ? past
              ? "Bạn chưa tham gia workshop nào."
              : "Bạn chưa đăng ký workshop nào sắp tới."
            : past
              ? "Chưa có workshop nào đã diễn ra."
              : "Chưa có workshop nào sắp tới."}
          {onlyMine && (
            <Link href={href({ when })} className="text-primary underline">
              Xem tất cả workshop
            </Link>
          )}
        </div>
      ) : (
        <>
          {featured && (
            <Link
              href={`/workshops/${featured.id}`}
              className="bg-card group grid overflow-hidden rounded-2xl border transition-shadow hover:shadow-md md:grid-cols-[1.15fr_1fr]"
            >
              <div className="relative">
                <CoverImage
                  fileId={featured.coverFileId}
                  alt={featured.title}
                  className="h-full md:aspect-auto md:min-h-72"
                />
                <DateTile date={featured.startsAt} className="absolute top-3 left-3" />
              </div>
              <div className="flex flex-col gap-3 p-5 md:p-6">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-brand-red font-semibold tracking-wide uppercase">Sắp diễn ra</span>
                  <span className="text-muted-foreground">· {formatRelative(featured.startsAt, now)}</span>
                </div>
                <h2 className="text-primary text-xl leading-snug font-bold md:text-2xl">{featured.title}</h2>
                {featured.summary && <p className="text-muted-foreground line-clamp-3 text-sm">{featured.summary}</p>}
                <div className="text-muted-foreground space-y-1.5 text-sm">
                  <span className="flex items-center gap-1.5">
                    <Clock className="size-3.5 shrink-0" aria-hidden />
                    {formatVnTime(featured.startsAt)}–{formatVnTime(featured.endsAt)}
                  </span>
                  <Place w={featured} />
                  {mentors(featured).length > 0 && (
                    <span className="text-foreground flex items-center gap-1.5 font-medium">
                      <UserRound className="size-3.5 shrink-0" aria-hidden /> {mentors(featured).join(", ")}
                    </span>
                  )}
                </div>
                <div className="mt-auto space-y-3 pt-2">
                  <Seats w={featured} />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusPill {...status(featured, mine.get(featured.id), false)} />
                    <span className="text-primary flex items-center gap-1 text-sm font-medium group-hover:underline">
                      Xem chi tiết & đăng ký <ArrowRight className="size-4" aria-hidden />
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          )}

          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rest.map((w) => {
              const s = status(w, mine.get(w.id), past);
              const who = mentors(w);
              return (
                <li key={w.id}>
                  <Link
                    href={`/workshops/${w.id}`}
                    className="bg-card group flex h-full flex-col overflow-hidden rounded-xl border transition-shadow hover:shadow-md"
                  >
                    <div className="relative">
                      <CoverImage fileId={w.coverFileId} alt={w.title} className={cn(past && "opacity-70 grayscale")} />
                      <DateTile date={w.startsAt} className="absolute top-2.5 left-2.5" />
                      <StatusPill {...s} className="absolute top-2.5 right-2.5" />
                    </div>
                    <div className="flex flex-1 flex-col gap-2 p-4">
                      <h2 className="line-clamp-2 leading-snug font-semibold group-hover:underline">{w.title}</h2>
                      {w.summary && <p className="text-muted-foreground line-clamp-2 text-sm">{w.summary}</p>}
                      <div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-xs">
                        <span className="flex items-center gap-1.5">
                          <Clock className="size-3.5 shrink-0" aria-hidden />
                          {formatVnTime(w.startsAt)}–{formatVnTime(w.endsAt)}
                        </span>
                        <Place w={w} />
                      </div>
                      {who.length > 0 && (
                        <p className="flex items-center gap-1.5 text-xs font-medium">
                          <UserRound className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
                          <span className="truncate">{who.join(", ")}</span>
                        </p>
                      )}
                      <div className="mt-auto space-y-2 pt-2">
                        {!past && <Seats w={w} />}
                        {!past && w.registrationOpen && w.registrationDeadline && !mine.get(w.id) && (
                          <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                            <CalendarClock className="size-3.5" aria-hidden /> Hạn đăng ký{" "}
                            {formatVnDateTime(w.registrationDeadline)}
                          </p>
                        )}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

function StatusPill({ label, tone, className }: { label: string; tone: Tone; className?: string }) {
  return (
    <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm", TONE[tone], className)}>
      {label}
    </span>
  );
}
