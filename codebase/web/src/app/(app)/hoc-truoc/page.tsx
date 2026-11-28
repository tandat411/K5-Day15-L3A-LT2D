import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenCheck, CalendarClock, ExternalLink } from "lucide-react";
import { LessonAiBlock } from "@/components/lesson-ai";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatRelative, formatVnDateTime, formatVnTime, vnNow } from "@/lib/datetime";
import { lessonsFor } from "@/lib/lessons";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Học trước" };

// Pre-class lessons of my khoá: newest first, when to study (calendar), link to the lesson, AI key points + YouTube.
export default async function PreclassPage() {
  const user = await requireUser();
  const lessons = await lessonsFor(user);
  const { now } = vnNow();
  const recent = (d: Date) => now.getTime() - d.getTime() < 3 * 86_400_000;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-primary text-2xl font-semibold">Học trước</h1>
          <p className="text-muted-foreground text-sm">
            Bài học trước của khoá {user.cohort ?? (user.cohorts.join(", ") || "bạn")} — tự cập nhật từ Preclass. Mỗi
            bài có ý chính cần nắm và gợi ý xem thêm do AI tạo.
          </p>
        </div>
        {can(user.roles, "lesson:manage") && (
          <Link href="/admin/lessons" className={buttonVariants({ variant: "outline" })}>
            Quản lý bài học trước
          </Link>
        )}
      </div>

      {lessons.length === 0 ? (
        <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center text-sm">
          <BookOpenCheck className="size-8" aria-hidden />
          Chưa có bài học trước nào cho khoá của bạn.
        </div>
      ) : (
        <ul className="space-y-4">
          {lessons.map((l) => {
            return (
              <li key={l.id} id={`bai-${l.id}`} className="bg-card scroll-mt-20 space-y-3 rounded-2xl border p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <Badge variant="secondary">{l.source === "preclass" ? "Preclass" : "Đăng tay"}</Badge>
                      {recent(l.updatedAt) && l.version > 1 && <Badge>Vừa cập nhật</Badge>}
                      {recent(l.availableAt) && l.version === 1 && <Badge>Mới</Badge>}
                      <span className="text-muted-foreground">Thông báo {formatVnDateTime(l.availableAt)}</span>
                    </div>
                    <h2 className="text-primary text-lg leading-snug font-semibold">{l.title}</h2>
                    {/* A schedule notice, not a deadline: neutral colour, with a link to the calendar. */}
                    <p className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-sm">
                      <CalendarClock className="size-4" aria-hidden />
                      {l.startsAt ? (
                        <>
                          Lịch học trước:
                          <span className="text-foreground font-medium">
                            {formatVnDateTime(l.startsAt)}
                            {l.endsAt && `–${formatVnTime(l.endsAt)}`}
                          </span>
                          {l.startsAt > now && <span>({formatRelative(l.startsAt, now)})</span>}
                        </>
                      ) : (
                        <>Đã lên lịch ngày {formatVnDateTime(l.availableAt)}</>
                      )}
                      {l.eventId && (
                        <Link href={`/calendar/events/${l.eventId}?from=hoc-truoc`} className="text-primary underline">
                          Xem trên lịch
                        </Link>
                      )}
                    </p>
                  </div>
                  {l.url && (
                    <a href={l.url} target="_blank" rel="noopener noreferrer" className={buttonVariants()}>
                      Mở bài <ExternalLink aria-hidden />
                    </a>
                  )}
                </div>
                <LessonAiBlock lesson={l} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
