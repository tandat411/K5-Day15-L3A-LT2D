import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, isNull, sql } from "drizzle-orm";
import { ExternalLink, Pencil } from "lucide-react";
import { z } from "zod";
import { buttonVariants } from "@/components/ui/button";
import { db, schema } from "@/db";
import { formatVnDateTime } from "@/lib/datetime";
import { audienceSize, notDoneUsers } from "@/lib/notices";
import { describeAudience } from "@/lib/notify-rules";
import { roleLabel } from "@/lib/role-labels";
import { requirePagePermission } from "@/lib/session";
import { IMPORTANCE_LABEL, KIND_LABEL } from "../labels";
import { DeleteNoticeButton, RemindButton } from "./notice-actions";
import { CrumbLabel } from "@/components/breadcrumbs";

export const metadata: Metadata = { title: "Thông báo" };

export default async function NoticeDetailPage({ params }: PageProps<"/admin/notices/[id]">) {
  await requirePagePermission("announcement:manage");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const [x] = await db
    .select()
    .from(schema.notices)
    .where(and(eq(schema.notices.id, id), isNull(schema.notices.deletedAt)));
  if (!x) notFound();
  const r = schema.noticeReceipts;
  const [size, missing, [counts], courses] = await Promise.all([
    audienceSize(x.audience),
    x.kind === "registration" ? notDoneUsers(x.id, x.audience) : Promise.resolve([]),
    db
      .select({
        seen: sql<number>`count(${r.seenAt})::int`,
        done: sql<number>`count(${r.doneAt})::int`,
      })
      .from(r)
      .where(eq(r.noticeId, x.id)),
    db.select({ id: schema.courses.id, code: schema.courses.code }).from(schema.courses),
  ]);
  const names = { courses: new Map(courses.map((c) => [c.id, c.code])), roles: roleLabel };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <CrumbLabel segment={x.id} label={x.title} />
      <div className="bg-card space-y-3 rounded-xl border p-5">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="bg-secondary text-primary rounded-full px-2 py-0.5">{KIND_LABEL[x.kind]}</span>
          <span className="bg-muted rounded-full px-2 py-0.5">{IMPORTANCE_LABEL[x.importance]}</span>
        </div>
        <h1 className="text-primary text-xl font-semibold">{x.title}</h1>
        <p className="text-sm whitespace-pre-line">{x.body}</p>
        {x.linkUrl && (
          <a
            href={x.linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary flex items-center gap-1 text-sm hover:underline"
          >
            <ExternalLink className="size-4" aria-hidden /> {x.linkUrl}
          </a>
        )}
        <p className="text-muted-foreground text-xs">
          {describeAudience(x.audience, names)} · hiện {formatVnDateTime(x.startsAt)} → {formatVnDateTime(x.endsAt)}
          {x.push ? " · có nhắc tự động" : " · không gửi đẩy"}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/notices/${x.id}/edit`} className={buttonVariants({ variant: "outline", size: "sm" })}>
            <Pencil /> Sửa
          </Link>
          {x.kind === "registration" && <RemindButton id={x.id} />}
          <DeleteNoticeButton id={x.id} />
        </div>
      </div>

      <section className="grid grid-cols-3 gap-3">
        {[
          ["Người nhận", size],
          ["Đã xem", counts.seen],
          ["Đã đăng ký xong", x.kind === "registration" ? counts.done : "—"],
        ].map(([label, value]) => (
          <div key={String(label)} className="bg-card rounded-xl border p-4">
            <p className="text-muted-foreground text-xs">{label}</p>
            <p className="text-primary text-2xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </section>

      {x.kind === "registration" && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">Chưa đăng ký xong ({missing.length})</h2>
          {missing.length === 0 ? (
            <p className="text-success-foreground text-sm">Mọi người đã đăng ký xong.</p>
          ) : (
            <ul className="bg-card max-h-96 divide-y overflow-y-auto rounded-xl border text-sm">
              {missing.map((p) => (
                <li key={p.id} className="flex justify-between gap-2 px-4 py-2">
                  <span className="font-medium">{p.name}</span>
                  <span className="text-muted-foreground truncate">{p.email}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-muted-foreground text-xs">
            Danh sách dựa trên việc người dùng tự bấm “Tôi đã đăng ký xong” — đối chiếu với kết quả form nếu cần chắc
            chắn.
          </p>
        </section>
      )}
    </div>
  );
}
