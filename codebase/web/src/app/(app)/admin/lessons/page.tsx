import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ExternalLink, Flag, Plug, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cohortOptions } from "@/lib/cohorts";
import { formatVnDateTime } from "@/lib/datetime";
import { env } from "@/lib/env";
import { lessonsForAdmin } from "@/lib/lessons";
import { requirePagePermission } from "@/lib/session";
import { LessonActions, LessonForm } from "./lesson-forms";

export const metadata: Metadata = { title: "Bài học trước" };

const AI_STATUS: Record<string, { label: string; variant: "secondary" | "outline" | "destructive" }> = {
  done: { label: "AI đã gợi ý", variant: "secondary" },
  pending: { label: "AI đang chờ", variant: "outline" },
  failed: { label: "AI lỗi — thử lại", variant: "destructive" },
  off: { label: "AI tắt", variant: "outline" },
};

const SAMPLE = `{
  "id": "preclass-lesson-123",
  "title": "Bài 3 — Prompt engineering cơ bản",
  "url": "https://preclass-online.com/...",
  "cohorts": ["K5"],
  "starts_at": "2026-12-01T19:00:00+07:00",
  "ends_at": "2026-12-01T20:30:00+07:00",
  "content": "Mục tiêu bài, dàn ý hoặc nội dung (text hoặc HTML)"
}`;

export default async function LessonsAdminPage() {
  const user = await requirePagePermission("lesson:manage");
  const admin = user.roles.includes("admin") || user.roles.includes("staff");
  const [lessons, options] = await Promise.all([lessonsForAdmin(user), cohortOptions()]);
  const cohorts = admin ? options.cohorts : options.cohorts.filter((c) => user.cohorts.includes(c));
  const gatewayOn = !!env().PRECLASS_WEBHOOK_SECRET;
  const webhookUrl = `${env().BETTER_AUTH_URL}/api/integrations/preclass/webhook`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Bài học trước (Preclass)</h1>
        <p className="text-muted-foreground text-sm">
          Bài mới hoặc bài sửa trên Preclass vào đây qua cổng kết nối (hoặc đăng tay). Mỗi bài tự lên lịch “Học trước”
          của đúng khoá, báo học viên qua thông báo đẩy và có ý chính + gợi ý YouTube do AI tạo.
        </p>
      </div>

      {admin && (
        <section className="bg-card space-y-3 rounded-xl border p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <Plug className="text-primary size-4" aria-hidden /> Cổng kết nối Preclass
          </h2>
          <p className="flex items-center gap-2 text-sm">
            {gatewayOn ? (
              <CheckCircle2 className="text-success-foreground size-4" aria-hidden />
            ) : (
              <XCircle className="text-brand-red size-4" aria-hidden />
            )}
            {gatewayOn ? "Cổng đang bật" : "Cổng đang tắt — đặt PRECLASS_WEBHOOK_SECRET (≥ 16 ký tự) trong .env"}
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2 text-sm">
              <p>
                <span className="text-muted-foreground">Địa chỉ nhận (POST, JSON):</span>
                <code className="bg-muted mt-1 block rounded-md px-2 py-1.5 text-xs break-all">{webhookUrl}</code>
              </p>
              <p className="text-muted-foreground">Xác thực — chọn một trong hai:</p>
              <ul className="list-disc space-y-1 pl-5 text-xs">
                <li>
                  Header <code>Authorization: Bearer &lt;mã bí mật&gt;</code> (dễ cấu hình trong Make / Zapier)
                </li>
                <li>
                  Header <code>X-Preclass-Signature: sha256=&lt;HMAC-SHA256 của body&gt;</code> (an toàn hơn)
                </li>
              </ul>
              <p className="text-muted-foreground text-xs">
                Preclass chưa có API công khai, nên dùng một công cụ chuyển tiếp: Make / Zapier (theo dõi email “bài
                mới” hoặc RSS nếu có) hay Google Apps Script, rồi gửi POST tới địa chỉ trên. Gửi lại cùng{" "}
                <code>id</code> = cập nhật bài; nội dung không đổi thì bỏ qua. Nhiều bài một lần:{" "}
                <code>{`{"lessons": [...]}`}</code> (≤ 50).
              </p>
            </div>
            <pre className="bg-muted overflow-x-auto rounded-lg p-3 text-xs leading-relaxed">{SAMPLE}</pre>
          </div>
        </section>
      )}

      <section className="grid gap-4 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <div className="bg-card h-fit space-y-3 rounded-xl border p-5 lg:sticky lg:top-20">
          <h2 className="font-semibold">Đăng bài tay</h2>
          <p className="text-muted-foreground text-xs">
            Khi chưa nối cổng, hoặc lab coach muốn đăng ngay.{" "}
            {admin ? "" : "Bạn chỉ đăng được cho khoá mình phụ trách."}
          </p>
          <LessonForm cohorts={cohorts} levels={options.levels} mustPickCohort={!admin} />
        </div>

        <div className="space-y-2">
          <h2 className="text-sm font-semibold">Các bài ({lessons.length})</h2>
          {lessons.length === 0 ? (
            <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center text-sm">
              Chưa có bài nào. Gửi thử qua cổng hoặc đăng tay.
            </p>
          ) : (
            <ul className="space-y-2">
              {lessons.map((l) => {
                const s = AI_STATUS[l.aiStatus];
                return (
                  <li key={l.id} className={`bg-card space-y-2 rounded-xl border p-4 ${l.hidden ? "opacity-60" : ""}`}>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <Badge variant="secondary">{l.source === "preclass" ? "Preclass" : "Đăng tay"}</Badge>
                      {l.cohorts.length ? l.cohorts.map((c) => <Badge key={c}>{c}</Badge>) : <Badge>Mọi khoá</Badge>}
                      {l.levels.map((v) => (
                        <Badge key={v} variant="outline">
                          {v}
                        </Badge>
                      ))}
                      <Badge variant={s.variant}>{s.label}</Badge>
                      {l.hidden && <Badge variant="destructive">Đã ẩn</Badge>}
                      {l.aiHidden && <Badge variant="outline">Ẩn gợi ý AI</Badge>}
                      {l.aiReports > 0 && (
                        <Badge variant="destructive" className="gap-1">
                          <Flag className="size-3" aria-hidden /> {l.aiReports} báo sai
                        </Badge>
                      )}
                      {l.version > 1 && <span className="text-muted-foreground">cập nhật lần {l.version}</span>}
                    </div>
                    <p className="font-semibold">{l.title}</p>
                    <p className="text-muted-foreground text-xs">
                      Mở {formatVnDateTime(l.availableAt)}
                      {l.startsAt && ` · Lịch học trước ${formatVnDateTime(l.startsAt)}`}
                      {l.content
                        ? ` · ${l.content.length.toLocaleString("vi-VN")} ký tự nội dung`
                        : " · chưa có nội dung (AI chỉ dựa vào tiêu đề)"}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex gap-3 text-xs">
                        {l.url && (
                          <a
                            href={l.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary flex items-center gap-1 underline"
                          >
                            Bài gốc <ExternalLink className="size-3" aria-hidden />
                          </a>
                        )}
                        {!l.hidden && (
                          <Link href={`/hoc-truoc#bai-${l.id}`} className="text-primary underline">
                            Xem như học viên
                          </Link>
                        )}
                        {l.eventId && !l.hidden && (
                          <Link href={`/calendar/events/${l.eventId}`} className="text-primary underline">
                            Trên lịch
                          </Link>
                        )}
                      </div>
                      <LessonActions id={l.id} hidden={l.hidden} aiHidden={l.aiHidden} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
