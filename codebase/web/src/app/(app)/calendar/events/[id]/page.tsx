import { notesForEvents } from "@/lib/event-notes";
import { LessonAiBlock } from "@/components/lesson-ai";
import { lessonForEvent } from "@/lib/lessons";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Info,
  MapPin,
  Megaphone,
  Pencil,
  RefreshCw,
  UserPlus,
  Video,
} from "lucide-react";
import { z } from "zod";
import { buttonVariants } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { formatRelative, formatVnRange, vnNow } from "@/lib/datetime";
import { getEvent } from "@/lib/events";
import { fileUrl } from "@/lib/files";
import { can } from "@/lib/permissions";
import { peopleLabel } from "@/lib/role-labels";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { workshopForEvent } from "@/lib/workshops";
import { CrumbLabel } from "@/components/breadcrumbs";
import { FROM } from "@/lib/breadcrumbs";
import { DeleteEventButton } from "../../delete-event-button";

export const metadata: Metadata = { title: "Chi tiết sự kiện" };

const ROLE_LABEL: Record<string, string> = {
  owner: "Phụ trách",
  instructor: "Giảng viên",
  mentor: "Mentor",
  lab_coach: "Lab coach",
  attendee: "Tham dự",
};
const SOURCE_LABEL: Record<string, string> = {
  manual: "Admin nhập tay",
  csv: "Import CSV",
  outlook: "Outlook",
  google: "Google Calendar",
  discord: "Discord",
};
const SYNCED = ["outlook", "google", "discord"];

function Row({ icon: Icon, label, children }: { icon: typeof Info; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="bg-secondary text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-muted-foreground text-xs">{label}</p>
        <div className="text-sm font-medium">{children}</div>
      </div>
    </div>
  );
}

export default async function EventDetailPage({ params, searchParams }: PageProps<"/calendar/events/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const fromParam = (await searchParams).from;
  const from = typeof fromParam === "string" && fromParam in FROM ? `?from=${fromParam}` : "";
  if (!z.string().uuid().safeParse(id).success) notFound();
  // Not found, deleted, or not visible to this user → the same 404 (do not reveal that it exists).
  const event = await getEvent(user, id);
  if (!event) notFound();
  const workshop = event.typeKey === "workshop" ? await workshopForEvent(event.id) : null;
  const lesson = event.typeKey === "preclass" ? await lessonForEvent(user, event.id) : null;
  // Notices about this session (same matching as the "Hỏi lịch" assistant).
  const related = (await notesForEvents(user, [event])).get(event.id);
  const cover = fileUrl(workshop?.coverFileId);

  const { now } = vnNow();
  const live = event.startsAt <= now && event.endsAt > now;
  const ended = event.endsAt <= now;
  const synced = SYNCED.includes(event.source);
  const canEdit = !workshop && !synced && can(user.roles, "event:update");
  const canDelete = !workshop && !synced && can(user.roles, "event:delete");
  const people = peopleLabel(event.typeKey);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <CrumbLabel segment={event.id} label={event.title} />
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Main information */}
        <article className="bg-card overflow-hidden rounded-2xl border lg:col-span-2">
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element -- private /api/files image
            <img src={cover} alt="" className="bg-muted h-48 w-full object-contain sm:h-64" />
          ) : (
            <div className="h-2" style={{ background: event.color }} aria-hidden />
          )}
          <div className="space-y-6 p-5 sm:p-6">
            <header className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full px-2.5 py-0.5 font-medium" style={{ background: event.color }}>
                  {event.typeLabel}
                </span>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 font-medium",
                    live
                      ? "bg-success text-success-foreground"
                      : ended
                        ? "bg-muted text-muted-foreground"
                        : "bg-secondary text-primary",
                  )}
                >
                  {live ? "Đang diễn ra" : ended ? "Đã kết thúc" : `Bắt đầu ${formatRelative(event.startsAt, now)}`}
                </span>
              </div>
              <h1 className="text-primary text-2xl leading-snug font-semibold">{event.title}</h1>
            </header>

            <div className="grid gap-4 sm:grid-cols-2">
              <Row icon={CalendarClock} label="Thời gian">
                {formatVnRange(event.startsAt, event.endsAt)}
              </Row>
              <Row icon={MapPin} label="Địa điểm">
                {event.locationCode ? (
                  <>
                    {event.locationCode}
                    {event.locationName && (
                      <span className="text-muted-foreground font-normal"> · {event.locationName}</span>
                    )}
                  </>
                ) : event.onlineUrl ? (
                  lesson ? (
                    "Online — tự học"
                  ) : (
                    "Online"
                  )
                ) : (
                  <span className="text-warning-foreground">Chưa có phòng hay link</span>
                )}
              </Row>
              {event.courseCode && (
                <Row icon={BookOpen} label="Lớp">
                  {event.courseCode}
                  {event.courseName && <span className="text-muted-foreground font-normal"> · {event.courseName}</span>}
                </Row>
              )}
              {event.onlineUrl && (
                <Row icon={Video} label={lesson ? "Bài trên Preclass" : "Học online"}>
                  <a
                    href={event.onlineUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline-offset-4 hover:underline"
                  >
                    {lesson ? "Mở bài học ↗" : "Vào buổi online ↗"}
                  </a>
                </Row>
              )}
            </div>

            <section className="space-y-1.5 border-t pt-4">
              <h2 className="text-sm font-semibold">Mô tả</h2>
              {event.description ? (
                <p className="text-sm leading-relaxed whitespace-pre-line">{event.description}</p>
              ) : (
                <p className="text-muted-foreground text-sm">Chưa có mô tả.</p>
              )}
            </section>
            {related && (
              <section className="space-y-2 border-t pt-4">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                  <Megaphone className="size-4" aria-hidden /> Thông báo liên quan
                </h2>
                {related.conflict && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">
                    ⚠ Các thông báo chính thức đang mâu thuẫn — chờ admin xác nhận, hỏi Ban đào tạo nếu cần gấp.
                  </p>
                )}
                <ul className="space-y-2">
                  {related.notes.map((n) => (
                    <li key={n.id} className={cn("rounded-lg border p-3 text-sm", !n.official && "opacity-70")}>
                      <p className="text-muted-foreground mb-1 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="bg-muted rounded px-1.5 py-0.5 font-medium capitalize">
                          {n.channel === "app" ? "Bảng tin" : n.channel}
                        </span>
                        {n.official ? (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-900">
                            Chính thức
                          </span>
                        ) : (
                          <span className="rounded bg-red-50 px-1.5 py-0.5 font-medium text-red-700">
                            Không chính thức — không dùng làm nguồn
                          </span>
                        )}
                        {n.author} · {n.postedAt}
                      </p>
                      <p className="whitespace-pre-line">{n.content}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {lesson && (
              <section className="space-y-2 border-t pt-4">
                <LessonAiBlock lesson={lesson} compact />
                <Link href={`/hoc-truoc#bai-${lesson.id}`} className="text-primary text-sm underline">
                  Xem đầy đủ ở mục Học trước
                </Link>
              </section>
            )}
          </div>
        </article>

        {/* Side: people + actions */}
        <aside className="space-y-4">
          <section className={cn("bg-card rounded-2xl border p-5", lesson && !event.assignees.length && "hidden")}>
            <h2 className="mb-3 text-sm font-semibold">{people}</h2>
            {event.assignees.length === 0 ? (
              <p className="text-muted-foreground flex items-start gap-2 text-sm">
                <UserPlus className="mt-0.5 size-4 shrink-0" aria-hidden />
                Chưa gán {people.toLowerCase()}.
                {(canEdit || workshop) && can(user.roles, "event:update") && " Admin thêm ở mục Sửa."}
              </p>
            ) : (
              <ul className="space-y-3">
                {event.assignees.map((a) => (
                  <li key={`${a.userId}-${a.role}`} className="flex items-center gap-3">
                    <UserAvatar name={a.name} image={a.image} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{a.name}</p>
                      <p className="text-muted-foreground text-xs">
                        {ROLE_LABEL[a.role] ?? a.role} ·{" "}
                        <span
                          className={cn(
                            a.status === "accepted" && "text-success-foreground",
                            a.status === "pending" && "text-warning-foreground",
                            a.status === "declined" && "text-destructive",
                          )}
                        >
                          {a.status === "accepted" ? "đã nhận" : a.status === "pending" ? "chờ xác nhận" : "báo bận"}
                        </span>
                        {a.status === "declined" && a.note ? ` — ${a.note}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-card space-y-3 rounded-2xl border p-5">
            {workshop && (
              <Link href={`/workshops/${workshop.id}`} className={cn(buttonVariants(), "w-full")}>
                Xem workshop & đăng ký <ArrowRight data-icon="inline-end" />
              </Link>
            )}
            {workshop && can(user.roles, "workshop:manage") && (
              <Link
                href={`/workshops/${workshop.id}/edit`}
                className={cn(buttonVariants({ variant: "outline" }), "w-full")}
              >
                <Pencil /> Sửa workshop (ảnh, mentor)
              </Link>
            )}
            {(canEdit || canDelete) && (
              <div className="flex gap-2">
                {canEdit && (
                  <Link
                    href={`/calendar/events/${event.id}/edit${from}`}
                    className={cn(buttonVariants({ variant: "outline" }), "flex-1")}
                  >
                    <Pencil /> Sửa
                  </Link>
                )}
                {canDelete && <DeleteEventButton id={event.id} />}
              </div>
            )}
            <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
              {synced ? <RefreshCw className="size-3.5" aria-hidden /> : <Info className="size-3.5" aria-hidden />}
              Nguồn:{" "}
              {lesson
                ? lesson.source === "preclass"
                  ? "Preclass (qua cổng kết nối)"
                  : "Đăng tay"
                : (SOURCE_LABEL[event.source] ?? event.source)}
              {synced && " · chỉ xem, sửa tại nguồn"}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
