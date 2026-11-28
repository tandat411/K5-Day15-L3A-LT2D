import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Pencil } from "lucide-react";
import { ImportLink } from "@/components/import-link";
import { buttonVariants } from "@/components/ui/button";
import { staffingIssues } from "@/lib/assignments";
import { formatVnRange } from "@/lib/datetime";
import { requirePagePermission } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Phân công ca" };

const STATUS: Record<string, [string, string]> = {
  pending: ["chờ xác nhận", "text-warning-foreground"],
  accepted: ["đã nhận", "text-success-foreground"],
  declined: ["báo bận", "text-destructive"],
};

export default async function ShiftsPage() {
  await requirePagePermission("event:update");
  const rows = await staffingIssues();
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="space-y-3">
        <h1 className="text-primary text-2xl font-semibold">Phân công ca</h1>
        <p className="text-muted-foreground text-sm">
          Các buổi trong 14 ngày tới cần xử lý: chưa có người, có người báo bận, chưa ai xác nhận khi còn dưới 24 giờ,
          hoặc ca mở đăng ký còn trống chỗ.
        </p>
        <div className="flex flex-wrap gap-2">
          <ImportLink template="mentor_duty" label="Nhập mentor duty" />
          <ImportLink template="office_hour" label="Nhập office hour" />
          <ImportLink template="teaching_schedule" label="Nhập lịch dạy" />
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="bg-card text-success-foreground flex items-center justify-center gap-2 rounded-xl border p-8 text-sm">
          <CheckCircle2 className="size-4" aria-hidden /> Mọi ca trong 14 ngày tới đã đủ người.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li
              key={r.eventId}
              className="bg-card space-y-2 rounded-xl border border-l-4 p-4"
              style={{ borderLeftColor: r.color }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link href={`/calendar/events/${r.eventId}?from=shifts`} className="font-semibold hover:underline">
                    {r.title}
                  </Link>
                  <p className="text-muted-foreground text-sm">
                    {r.typeLabel} · {formatVnRange(r.startsAt, r.endsAt)}
                    {r.room ? ` · ${r.room}` : ""}
                  </p>
                </div>
                <Link
                  href={r.typeKey === "workshop" ? "/workshops" : `/calendar/events/${r.eventId}/edit?from=shifts`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <Pencil /> Sắp xếp
                </Link>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {r.problems.map((p) => (
                  <span
                    key={p}
                    className="bg-destructive/10 text-destructive flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
                  >
                    <AlertTriangle className="size-3" aria-hidden /> {p}
                  </span>
                ))}
              </div>
              {r.people.length > 0 && (
                <ul className="text-sm">
                  {r.people.map((p) => (
                    <li key={p.name}>
                      {p.name} —{" "}
                      <span className={cn("font-medium", STATUS[p.status]?.[1])}>{STATUS[p.status]?.[0]}</span>
                      {p.note && <span className="text-muted-foreground"> · “{p.note}”</span>}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
