import type { Metadata } from "next";
import Link from "next/link";
import { Pin, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { db, schema } from "@/db";
import { formatVnDateTime, vnNow } from "@/lib/datetime";
import { noticesForAdmin } from "@/lib/notices";
import { describeAudience } from "@/lib/notify-rules";
import { roleLabel } from "@/lib/role-labels";
import { requirePagePermission } from "@/lib/session";
import { cn } from "@/lib/utils";
import { IMPORTANCE_LABEL, KIND_LABEL } from "./labels";

export const metadata: Metadata = { title: "Bảng tin & nhắc việc" };

export default async function NoticesAdminPage() {
  await requirePagePermission("announcement:manage");
  const [rows, courses] = await Promise.all([
    noticesForAdmin(),
    db.select({ id: schema.courses.id, code: schema.courses.code }).from(schema.courses),
  ]);
  const names = { courses: new Map(courses.map((c) => [c.id, c.code])), roles: roleLabel };
  const { now } = vnNow();

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-primary text-2xl font-semibold">Bảng tin & nhắc việc</h1>
          <p className="text-muted-foreground text-sm">
            Gửi thông báo tới đúng nhóm người, nhắc đăng ký form bên ngoài cho tới khi họ bấm “đã đăng ký xong”.
          </p>
        </div>
        <Link href="/admin/notices/new" className={buttonVariants()}>
          <Plus /> Soạn thông báo
        </Link>
      </div>

      {rows.length === 0 ? (
        <p className="text-muted-foreground bg-card rounded-xl border border-dashed p-10 text-center text-sm">
          Chưa có thông báo nào.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((x) => {
            const state = now < x.startsAt ? "Sắp hiện" : now >= x.endsAt ? "Đã hết hạn" : "Đang hiện";
            const pct = x.size ? Math.round(((x.kind === "registration" ? x.done : x.seen) / x.size) * 100) : 0;
            return (
              <li key={x.id}>
                <Link
                  href={`/admin/notices/${x.id}`}
                  className="bg-card hover:border-primary/40 block space-y-2 rounded-xl border p-4"
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-medium",
                        state === "Đang hiện" ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {state}
                    </span>
                    <span className="bg-secondary text-primary rounded-full px-2 py-0.5">{KIND_LABEL[x.kind]}</span>
                    {x.importance !== "normal" && (
                      <span className="bg-destructive/10 text-destructive rounded-full px-2 py-0.5 font-medium">
                        {IMPORTANCE_LABEL[x.importance]}
                      </span>
                    )}
                    {x.pinned && <Pin className="text-primary size-3.5" aria-label="Ghim" />}
                  </div>
                  <p className="font-semibold">{x.title}</p>
                  <p className="text-muted-foreground text-xs">
                    {describeAudience(x.audience, names)} · {formatVnDateTime(x.startsAt)} →{" "}
                    {formatVnDateTime(x.endsAt)}
                  </p>
                  <div className="flex items-center gap-3 text-xs">
                    <div className="bg-muted h-2 flex-1 overflow-hidden rounded-full">
                      <div className="bg-primary h-full rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="tabular-nums">
                      {x.kind === "registration" ? `${x.done}/${x.size} đã đăng ký` : `${x.seen}/${x.size} đã xem`}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
