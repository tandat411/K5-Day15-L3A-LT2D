import type { Metadata } from "next";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { CheckCircle2, XCircle } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db, schema } from "@/db";
import { modelConfigured } from "@/lib/ai";
import { getAiSettings, monthStart } from "@/lib/ai-config";
import { PROVIDER_LABEL } from "@/lib/ai-models";
import { budgetState, FEATURE_LABEL, modelFor, type AiFeature } from "@/lib/ai-settings";
import { formatVnDateTime, hoursAgo } from "@/lib/datetime";
import { env } from "@/lib/env";
import { requirePagePermission } from "@/lib/session";
import { cn } from "@/lib/utils";
import { AiSettingsForm } from "./ai-settings-form";

export const metadata: Metadata = { title: "Cài đặt AI" };

const fmt = (n: number) => n.toLocaleString("vi-VN");
const OUTCOME_LABEL: Record<string, string> = {
  ai: "AI trả lời",
  fake: "Chưa có API key",
  off: "AI đang tắt",
  budget: "Hết ngân sách",
  empty: "Không có lịch để đọc",
  fallback_no_json: "AI trả sai định dạng",
  fallback_guard: "Bị chặn (thông tin không kiểm được)",
  fallback_error: "Lỗi kết nối AI",
  no_rows: "Ảnh không có dòng lịch",
  error: "Lỗi đọc ảnh",
};

export default async function AiSettingsPage() {
  await requirePagePermission("ai:manage");
  const r = schema.assistantRequests;
  const since = monthStart();
  const tokens = sql<number>`coalesce(sum(${r.tokensIn} + ${r.tokensOut}), 0)::int`;
  const day = sql<string>`to_char(${r.createdAt} at time zone 'Asia/Ho_Chi_Minh', 'DD/MM')`;

  const [settings, byFeature, byOutcome, daily, people] = await Promise.all([
    getAiSettings(),
    db
      .select({
        feature: r.feature,
        n: count(),
        tokensIn: sql<number>`coalesce(sum(${r.tokensIn}), 0)::int`,
        tokensOut: sql<number>`coalesce(sum(${r.tokensOut}), 0)::int`,
      })
      .from(r)
      .where(gte(r.createdAt, since))
      .groupBy(r.feature),
    db.select({ outcome: r.outcome, n: count() }).from(r).where(gte(r.createdAt, since)).groupBy(r.outcome),
    db
      .select({ day, n: count(), tokens })
      .from(r)
      .where(gte(r.createdAt, hoursAgo(14 * 24)))
      .groupBy(day)
      .orderBy(sql`min(${r.createdAt})`),
    db
      .select({
        name: schema.users.name,
        email: schema.users.email,
        asks: sql<number>`count(*) filter (where ${r.feature} = 'ask')::int`,
        images: sql<number>`count(*) filter (where ${r.feature} = 'image')::int`,
        tokens,
        last: sql<Date>`max(${r.createdAt})`,
      })
      .from(r)
      .innerJoin(schema.users, eq(r.userId, schema.users.id))
      .where(and(gte(r.createdAt, since)))
      .groupBy(schema.users.id, schema.users.name, schema.users.email)
      .orderBy(desc(tokens), desc(count()))
      .limit(15),
  ]);

  const used = byFeature.reduce((s, f) => s + f.tokensIn + f.tokensOut, 0);
  const budget = budgetState(used, settings.monthlyTokenBudget);
  const e = env();
  const keyOk = modelConfigured(settings.model);
  const askModel = modelFor("ask", settings) || e.MODEL_NAME || "—";
  const imageModel = modelFor("image", settings) || e.MODEL_NAME || "—";
  const maxDay = Math.max(1, ...daily.map((d) => d.tokens));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Cài đặt AI</h1>
        <p className="text-muted-foreground text-sm">
          Bật/tắt từng tính năng, chọn model, giới hạn số câu hỏi và ngân sách token. Token lấy đúng số API trả về cho
          từng lượt (không ước lượng).
          {settings.updatedAt && ` Lưu lần cuối: ${formatVnDateTime(settings.updatedAt)}.`}
        </p>
      </div>

      {/* Status + this month's budget */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="bg-card space-y-2 rounded-xl border p-5 text-sm">
          <h2 className="font-semibold">Kết nối</h2>
          <p className="flex items-center gap-2">
            {keyOk ? (
              <CheckCircle2 className="text-success-foreground size-4" aria-hidden />
            ) : (
              <XCircle className="text-brand-red size-4" aria-hidden />
            )}
            {keyOk ? "Đã có API key" : "Chưa có API key"}
          </p>
          {!keyOk && (
            <p className="bg-warning text-warning-foreground rounded-lg px-3 py-2 text-xs">
              Dán key vào <code>MODEL_API_KEY</code> trong .env (lấy ở aistudio.google.com/apikey) rồi khởi động lại
              server. Trong lúc chưa có key, Hỏi lịch vẫn trả lời theo thời khoá biểu.
            </p>
          )}
          <p>
            <span className="text-muted-foreground">Nhà cung cấp:</span>{" "}
            {PROVIDER_LABEL[e.MODEL_PROVIDER] ?? e.MODEL_PROVIDER}
          </p>
          <p>
            <span className="text-muted-foreground">Hỏi lịch:</span> {askModel}
          </p>
          <p>
            <span className="text-muted-foreground">Đọc ảnh:</span> {imageModel}
          </p>
        </div>

        <div className="bg-card space-y-3 rounded-xl border p-5 lg:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold">Token tháng này</h2>
            <span className="text-muted-foreground text-xs">Tính lại ngày 1 hằng tháng</span>
          </div>
          <p className="text-primary text-2xl font-semibold">
            {fmt(used)}
            <span className="text-muted-foreground text-sm font-normal">
              {" "}
              / {budget.level === "unlimited" ? "không giới hạn" : fmt(settings.monthlyTokenBudget)}
            </span>
          </p>
          {budget.level !== "unlimited" && (
            <div
              className="bg-muted h-2.5 overflow-hidden rounded-full"
              role="progressbar"
              aria-label="Đã dùng ngân sách token"
              aria-valuenow={Math.round(budget.ratio * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={cn(
                  "h-full rounded-full",
                  budget.level === "over" ? "bg-brand-red" : budget.level === "warn" ? "bg-amber-500" : "bg-primary",
                )}
                style={{ width: `${Math.min(100, budget.ratio * 100)}%` }}
              />
            </div>
          )}
          {budget.level === "over" && (
            <p className="text-brand-red text-sm font-medium">
              Đã hết ngân sách — đang không gọi AI. Tăng ngân sách bên dưới nếu cần.
            </p>
          )}
          {budget.level === "warn" && (
            <p className="text-warning-foreground text-sm font-medium">Đã dùng trên 80% ngân sách tháng.</p>
          )}
          <div className="grid gap-2 text-sm sm:grid-cols-3 sm:gap-3">
            {(["ask", "image", "lesson"] as AiFeature[]).map((f) => {
              const row = byFeature.find((x) => x.feature === f);
              return (
                <div
                  key={f}
                  className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg border px-3 py-2 sm:block sm:py-3"
                >
                  <p className="text-muted-foreground text-xs">{FEATURE_LABEL[f]}</p>
                  <p className="font-semibold">{fmt(row?.n ?? 0)} lượt</p>
                  <p className="text-muted-foreground w-full text-xs sm:w-auto">
                    {fmt(row?.tokensIn ?? 0)} vào · {fmt(row?.tokensOut ?? 0)} ra
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bg-card rounded-xl border p-5">
        <AiSettingsForm settings={settings} provider={e.MODEL_PROVIDER} envModel={e.MODEL_NAME ?? null} />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="bg-card space-y-3 rounded-xl border p-5">
          <h2 className="font-semibold">14 ngày gần đây</h2>
          {daily.length === 0 ? (
            <p className="text-muted-foreground text-sm">Chưa có lượt dùng nào.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {daily.map((d) => (
                <li key={d.day} className="grid grid-cols-[3rem_1fr_8rem] items-center gap-3">
                  <span className="text-muted-foreground tabular-nums">{d.day}</span>
                  <span className="bg-muted h-2 overflow-hidden rounded-full" aria-hidden>
                    <span
                      className="bg-primary block h-full rounded-full"
                      style={{ width: `${Math.max(2, (d.tokens / maxDay) * 100)}%` }}
                    />
                  </span>
                  <span className="text-right text-xs tabular-nums">
                    {fmt(d.tokens)} token · {d.n} lượt
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="bg-card space-y-3 rounded-xl border p-5">
          <h2 className="font-semibold">Kết quả các lượt tháng này</h2>
          {byOutcome.length === 0 ? (
            <p className="text-muted-foreground text-sm">Chưa có lượt dùng nào.</p>
          ) : (
            <ul className="divide-y text-sm">
              {byOutcome
                .sort((a, b) => b.n - a.n)
                .map((o) => (
                  <li key={o.outcome} className="flex justify-between py-1.5">
                    <span>{OUTCOME_LABEL[o.outcome] ?? o.outcome}</span>
                    <span className="tabular-nums">{fmt(o.n)}</span>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Ai dùng nhiều nhất tháng này</h2>
        {people.length === 0 ? (
          <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">
            Chưa có lượt dùng nào.
          </p>
        ) : (
          <div className="bg-card overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Người dùng</TableHead>
                  <TableHead className="text-right">Hỏi lịch</TableHead>
                  <TableHead className="text-right">Đọc ảnh</TableHead>
                  <TableHead className="text-right">Token</TableHead>
                  <TableHead>Lần cuối</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {people.map((p) => (
                  <TableRow key={p.email}>
                    <TableCell>
                      <span className="block font-medium">{p.name}</span>
                      <span className="text-muted-foreground text-xs">{p.email}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{p.asks}</TableCell>
                    <TableCell className="text-right tabular-nums">{p.images}</TableCell>
                    <TableCell className="text-right tabular-nums">{fmt(p.tokens)}</TableCell>
                    <TableCell className="text-xs">{formatVnDateTime(new Date(p.last))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
