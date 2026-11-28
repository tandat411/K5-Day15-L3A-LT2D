import type { Metadata } from "next";
import Link from "next/link";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { Badge } from "@/components/ui/badge";
import { db, schema } from "@/db";
import { modelConfigured } from "@/lib/ai";
import { formatVnDateTime, hoursAgo } from "@/lib/datetime";
import { env } from "@/lib/env";
import { requirePagePermission } from "@/lib/session";
import { DecideForm } from "./decide-form";

export const metadata: Metadata = { title: "Hỏi lịch — chờ duyệt" };

const OUTCOME: Record<string, string> = {
  ai: "AI trả lời",
  fake: "Chưa có API key",
  empty: "Không có dữ liệu",
  fallback_no_json: "AI không trả JSON",
  fallback_guard: "Bị chặn (sai nguồn)",
  fallback_error: "Lỗi gọi AI",
};

export default async function AssistantQueuePage() {
  await requirePagePermission("announcement:manage");
  const e = schema.assistantEscalations;
  const r = schema.assistantRequests;
  const since = hoursAgo(24 * 7);
  const [pending, recent, usage, byOutcome] = await Promise.all([
    db
      .select({
        id: e.id,
        reason: e.reason,
        draft: e.draft,
        createdAt: e.createdAt,
        name: schema.users.name,
        email: schema.users.email,
        eventId: e.eventId,
        eventTitle: schema.events.title,
      })
      .from(e)
      .innerJoin(schema.users, eq(e.userId, schema.users.id))
      .leftJoin(schema.events, eq(e.eventId, schema.events.id))
      .where(eq(e.status, "pending"))
      .orderBy(desc(e.createdAt))
      .limit(50),
    db
      .select({
        id: e.id,
        status: e.status,
        resolution: e.resolution,
        resolvedAt: e.resolvedAt,
        name: schema.users.name,
      })
      .from(e)
      .innerJoin(schema.users, eq(e.userId, schema.users.id))
      .where(and(sql`${e.status} <> 'pending'`, gte(e.updatedAt, since)))
      .orderBy(desc(e.updatedAt))
      .limit(10),
    db
      .select({
        n: count(),
        tokensIn: sql<number>`coalesce(sum(${r.tokensIn}), 0)::int`,
        tokensOut: sql<number>`coalesce(sum(${r.tokensOut}), 0)::int`,
        avgMs: sql<number>`coalesce(avg(${r.latencyMs}), 0)::int`,
      })
      .from(r)
      .where(gte(r.createdAt, since)),
    db.select({ outcome: r.outcome, n: count() }).from(r).where(gte(r.createdAt, since)).groupBy(r.outcome),
  ]);
  const u = usage[0];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Hỏi lịch — chờ duyệt</h1>
        <p className="text-muted-foreground text-sm">
          Khi các thông báo chính thức mâu thuẫn, trợ lý không chọn hộ mà tạo bản nháp ở đây. Học viên chỉ nhận thông
          tin sau khi admin xác nhận.
        </p>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Lượt hỏi 7 ngày", u.n],
          ["Token vào / ra", `${u.tokensIn} / ${u.tokensOut}`],
          ["Thời gian TB", `${(u.avgMs / 1000).toFixed(1)} s`],
          ["AI", modelConfigured() ? `${env().MODEL_NAME}` : "Chưa có API key"],
        ].map(([label, value]) => (
          <div key={String(label)} className="bg-card rounded-xl border p-4">
            <p className="text-muted-foreground text-xs">{label}</p>
            <p className="text-primary truncate text-lg font-semibold">{value}</p>
          </div>
        ))}
      </section>
      {byOutcome.length > 0 && (
        <p className="text-muted-foreground flex flex-wrap gap-2 text-xs">
          {byOutcome.map((o) => (
            <Badge key={o.outcome} variant="outline">
              {OUTCOME[o.outcome] ?? o.outcome}: {o.n}
            </Badge>
          ))}
        </p>
      )}

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Chờ xử lý ({pending.length})</h2>
        {pending.length === 0 ? (
          <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center text-sm">
            Không có câu hỏi nào đang chờ.
          </p>
        ) : (
          <ul className="space-y-3">
            {pending.map((p) => (
              <li key={p.id} className="bg-card space-y-3 rounded-xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium">
                    {p.name} <span className="text-muted-foreground font-normal">· {p.email}</span>
                  </span>
                  <span className="text-muted-foreground text-xs">{formatVnDateTime(p.createdAt)}</span>
                </div>
                {p.eventId && (
                  <Link
                    href={`/calendar/events/${p.eventId}`}
                    className="text-primary text-sm font-medium hover:underline"
                  >
                    {p.eventTitle}
                  </Link>
                )}
                <p className="bg-destructive/5 text-destructive rounded-lg px-3 py-2 text-sm">{p.reason}</p>
                <p className="text-muted-foreground text-xs">{p.draft}</p>
                <DecideForm id={p.id} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {recent.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">Đã xử lý gần đây</h2>
          <ul className="bg-card divide-y rounded-xl border text-sm">
            {recent.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-2 px-4 py-2">
                <Badge variant={x.status === "resolved" ? "secondary" : "outline"}>
                  {x.status === "resolved" ? "Đã xác nhận" : "Bỏ qua"}
                </Badge>
                <span className="font-medium">{x.name}</span>
                <span className="text-muted-foreground min-w-0 flex-1 truncate">{x.resolution ?? ""}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
