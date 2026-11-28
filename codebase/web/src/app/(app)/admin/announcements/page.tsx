import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, desc, eq, gt, isNull, lte, sql } from "drizzle-orm";
import { ArrowRight, GraduationCap, Megaphone, Plus, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { db, schema } from "@/db";
import { cohortOptions } from "@/lib/cohorts";
import { formatVnDateTime, formatVnDay, toVnLocalInput, vnNow } from "@/lib/datetime";
import { requirePagePermission } from "@/lib/session";
import { roleLabel } from "@/lib/role-labels";
import { cn } from "@/lib/utils";
import { IMPORTANCE_LABEL, KIND_LABEL } from "../notices/labels";
import { AnnouncementForm, DeleteAnnouncement } from "./announcement-forms";

export const metadata: Metadata = { title: "Thông báo theo khoá" };

const CHANNEL: Record<string, string> = {
  discord: "Discord",
  phoenix: "Phoenix",
  email: "Email",
  zalo: "Zalo",
  other: "Khác",
};
const STAFF_ROLES = ["lecturer", "lab_coach", "mentor", "staff", "admin"];

// Who a Bảng tin notice is for, as one of three columns.
function bucket(roles: string[]): "students" | "team" | "everyone" {
  if (!roles.length) return "everyone";
  const students = roles.includes("student");
  const team = roles.some((r) => STAFF_ROLES.includes(r));
  return students && team ? "everyone" : students ? "students" : team ? "team" : "everyone";
}
const BUCKETS = [
  { key: "everyone", label: "Mọi người", icon: Users },
  { key: "students", label: "Học viên", icon: GraduationCap },
  { key: "team", label: "Đội ngũ (coach · lab coach · mentor)", icon: ShieldCheck },
] as const;

// One place for "what is announced to whom, per khoá":
//  1. Bảng tin hệ thống (admin → people, by role / khoá / level; shown in app + push), live right now;
//  2. Thông báo lớp cho học viên (pasted from Discord / Phoenix / email; the "Hỏi lịch" AI reads them).
export default async function AnnouncementsPage({ searchParams }: PageProps<"/admin/announcements">) {
  await requirePagePermission("announcement:manage");
  const sp = await searchParams;
  const { now } = vnNow();
  const a = schema.announcements;
  const n = schema.notices;
  const { cohorts } = await cohortOptions();
  const cohort = typeof sp.khoa === "string" && cohorts.includes(sp.khoa) ? sp.khoa : "";

  const [courses, rows, live] = await Promise.all([
    db
      .select({ id: schema.courses.id, code: schema.courses.code })
      .from(schema.courses)
      .where(isNull(schema.courses.deletedAt))
      .orderBy(asc(schema.courses.code)),
    db
      .select({
        id: a.id,
        channel: a.channel,
        official: a.official,
        author: a.author,
        postedAt: a.postedAt,
        content: a.content,
        cohorts: a.cohorts,
        courseCode: schema.courses.code,
      })
      .from(a)
      .leftJoin(schema.courses, eq(a.courseId, schema.courses.id))
      .where(
        and(
          isNull(a.deletedAt),
          cohort ? sql`(cardinality(${a.cohorts}) = 0 or ${cohort} = any(${a.cohorts}))` : undefined,
        ),
      )
      .orderBy(desc(a.postedAt))
      .limit(100),
    db
      .select({
        id: n.id,
        title: n.title,
        kind: n.kind,
        importance: n.importance,
        endsAt: n.endsAt,
        pinned: n.pinned,
        audience: n.audience,
      })
      .from(n)
      .where(and(isNull(n.deletedAt), lte(n.startsAt, now), gt(n.endsAt, now)))
      .orderBy(desc(n.pinned), desc(n.startsAt))
      .limit(60),
  ]);

  const liveForCohort = live.filter(
    (x) => !cohort || !x.audience.cohorts.length || x.audience.cohorts.includes(cohort),
  );
  const byDay = new Map<string, typeof rows>();
  for (const r of rows) {
    const day = formatVnDay(r.postedAt);
    byDay.set(day, [...(byDay.get(day) ?? []), r]);
  }
  const tab = (k: string) => (k ? `?khoa=${encodeURIComponent(k)}` : "?");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Thông báo theo khoá</h1>
        <p className="text-muted-foreground text-sm">
          Xem nhanh mọi thông báo đang chạy cho từng khoá: bảng tin hệ thống (gửi theo vai trò) và thông báo lớp cho học
          viên (trợ lý Hỏi lịch đọc).
        </p>
      </div>

      <nav className="flex flex-wrap gap-1.5" aria-label="Lọc theo khoá">
        {["", ...cohorts].map((k) => (
          <Link
            key={k || "all"}
            href={tab(k)}
            aria-current={cohort === k ? "page" : undefined}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
              cohort === k ? "border-primary bg-primary text-primary-foreground font-medium" : "hover:bg-muted",
            )}
          >
            {k ? `Khoá ${k}` : "Mọi khoá"}
          </Link>
        ))}
      </nav>

      {/* 1. System notices, live now, by who they are for */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-semibold">
              <Megaphone className="text-primary size-4" aria-hidden /> Bảng tin đang hiển thị
              <span className="text-muted-foreground text-sm font-normal">{liveForCohort.length}</span>
            </h2>
            <p className="text-muted-foreground text-xs">
              Admin gửi theo vai trò · khoá · level; hiện trên trang chính, chuông và thông báo đẩy.
            </p>
          </div>
          <Link href="/admin/notices/new" className={buttonVariants({ size: "sm" })}>
            <Plus /> Soạn bảng tin
          </Link>
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          {BUCKETS.map((b) => {
            const list = liveForCohort.filter((x) => bucket(x.audience.roles) === b.key);
            return (
              <div key={b.key} className="bg-muted/40 space-y-2 rounded-xl border p-3">
                <p className="flex items-center gap-1.5 text-sm font-medium">
                  <b.icon className="text-primary size-4" aria-hidden /> {b.label}
                  <span className="text-muted-foreground font-normal">· {list.length}</span>
                </p>
                {list.length === 0 ? (
                  <p className="text-muted-foreground px-1 py-3 text-center text-xs">Không có bảng tin nào.</p>
                ) : (
                  <ul className="space-y-2">
                    {list.map((x) => (
                      <li key={x.id}>
                        <Link
                          href={`/admin/notices/${x.id}`}
                          className="bg-card hover:border-primary/40 block space-y-1.5 rounded-lg border p-3"
                        >
                          <p className="line-clamp-2 text-sm leading-snug font-semibold">{x.title}</p>
                          <div className="flex flex-wrap gap-1">
                            <Badge variant="secondary">{KIND_LABEL[x.kind]}</Badge>
                            {x.importance !== "normal" && (
                              <Badge variant={x.importance === "urgent" ? "destructive" : "outline"}>
                                {IMPORTANCE_LABEL[x.importance]}
                              </Badge>
                            )}
                            {x.audience.cohorts.map((c) => (
                              <Badge key={c} variant="outline">
                                {c}
                              </Badge>
                            ))}
                            {x.audience.roles
                              .filter((r) => b.key !== "students" || r !== "student")
                              .map((r) => (
                                <Badge key={r} variant="outline">
                                  {roleLabel(r)}
                                </Badge>
                              ))}
                          </div>
                          <p className="text-muted-foreground text-xs">đến {formatVnDateTime(x.endsAt)}</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
        <Link href="/admin/notices" className="text-primary inline-flex items-center gap-1 text-sm hover:underline">
          Tất cả bảng tin (cả đã hết hạn) <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </section>

      {/* 2. Class announcements for students (AI source) */}
      <section className="grid gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div className="bg-card h-fit space-y-3 rounded-xl border p-5 lg:sticky lg:top-20">
          <div>
            <h2 className="flex items-center gap-2 font-semibold">
              <Sparkles className="text-primary size-4" aria-hidden /> Thông báo lớp cho học viên
            </h2>
            <p className="text-muted-foreground text-xs">
              Dán nguyên văn từ Discord, Phoenix, email, Zalo. Trợ lý Hỏi lịch đối chiếu với thời khoá biểu của học viên
              đúng khoá; khi hai thông báo chính thức mâu thuẫn, câu hỏi chuyển vào hàng chờ admin.
            </p>
          </div>
          <AnnouncementForm courses={courses} cohorts={cohorts} defaultCohort={cohort} nowLocal={toVnLocalInput(now)} />
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold">
            Đã lưu {cohort ? `cho khoá ${cohort}` : ""} ({rows.length})
          </h2>
          {rows.length === 0 ? (
            <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center text-sm">
              Chưa có thông báo lớp nào{cohort ? ` cho khoá ${cohort}` : ""}. Trợ lý sẽ chỉ trả lời theo thời khoá biểu.
            </p>
          ) : (
            [...byDay.entries()].map(([day, list]) => (
              <div key={day} className="space-y-2">
                <p className="text-muted-foreground text-xs font-medium capitalize">{day}</p>
                <ul className="space-y-2">
                  {list.map((r) => (
                    <li key={r.id} className="bg-card flex gap-3 rounded-xl border p-4">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          {r.cohorts.length ? (
                            r.cohorts.map((c) => <Badge key={c}>{c}</Badge>)
                          ) : (
                            <Badge>Mọi khoá</Badge>
                          )}
                          {r.courseCode && <Badge variant="outline">Lớp {r.courseCode}</Badge>}
                          <Badge variant="secondary">{CHANNEL[r.channel]}</Badge>
                          {!r.official && <Badge variant="destructive">Không chính thức</Badge>}
                          <span className="text-muted-foreground">
                            {r.author} · {formatVnDateTime(r.postedAt)}
                          </span>
                        </div>
                        <p className="text-sm whitespace-pre-line">{r.content}</p>
                      </div>
                      <DeleteAnnouncement id={r.id} />
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
