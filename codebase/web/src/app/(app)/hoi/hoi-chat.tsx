"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  BookOpenCheck,
  CalendarDays,
  ClipboardCheck,
  ExternalLink,
  Presentation,
  ShieldCheck,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  Info,
  Link2,
  Loader2,
  MapPin,
  Megaphone,
  Moon,
  RefreshCw,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import type { AnswerSession, AssistantAnswer, Label } from "@/lib/assistant/core";
import { cn } from "@/lib/utils";
import { askSchedule } from "./actions";

export type HoiChatProps = {
  userId: string;
  firstName: string;
  dayKey: string;
  remaining: number;
  canAskOthers: boolean;
  aiReady: boolean;
  initialQuestion: string;
};

type Turn = {
  id: string;
  question: string;
  forWhom?: string;
  state: "pending" | "done" | "error";
  answer?: AssistantAnswer;
  forName?: string | null;
  error?: string;
};

const SUGGESTIONS = [
  { q: "Hôm nay học gì?", icon: CalendarDays },
  { q: "Ngày mai học mấy giờ, phòng nào?", icon: Moon },
  { q: "Có mentor duty nào sắp tới?", icon: ShieldCheck },
  { q: "Tôi cần đăng ký gì?", icon: ClipboardCheck },
  { q: "Bài học trước sắp tới?", icon: BookOpenCheck },
  { q: "Tuần này có đổi phòng hay đổi giờ không?", icon: RefreshCw },
  { q: "Buổi tiếp theo học online hay ở phòng nào?", icon: Link2 },
];

const TODO_KIND: Record<string, { text: string; icon: typeof CheckCircle2 }> = {
  registration: { text: "Cần đăng ký", icon: ClipboardCheck },
  workshop: { text: "Workshop mở đăng ký", icon: Presentation },
  schedule_change: { text: "Thay đổi lịch", icon: RefreshCw },
  info: { text: "Thông tin", icon: Megaphone },
};

const LABEL: Record<Label, { text: string; icon: typeof CheckCircle2; chip: string; edge: string }> = {
  da_chot: {
    text: "Đã chốt",
    icon: CheckCircle2,
    chip: "bg-success text-success-foreground",
    edge: "border-l-success-foreground/60",
  },
  co_thay_doi: { text: "Có thay đổi", icon: RefreshCw, chip: "bg-secondary text-primary", edge: "border-l-primary" },
  lech_nguon: {
    text: "Lệch nguồn",
    icon: AlertTriangle,
    chip: "bg-destructive/10 text-destructive",
    edge: "border-l-destructive",
  },
  chua_co_thong_tin: {
    text: "Chưa có thông tin",
    icon: HelpCircle,
    chip: "bg-muted text-muted-foreground",
    edge: "border-l-border",
  },
  xem_thong_bao: {
    text: "Có thông báo",
    icon: Megaphone,
    chip: "bg-warning text-warning-foreground",
    edge: "border-l-warning-foreground/60",
  },
};
const CHANNEL: Record<string, string> = {
  discord: "Discord",
  phoenix: "Phoenix",
  email: "Email",
  zalo: "Zalo",
  other: "Khác",
  app: "Bảng tin",
};
const WEEKDAY = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
const dayTitle = (k: string) =>
  `${WEEKDAY[new Date(`${k}T00:00:00Z`).getUTCDay()]}, ${k.slice(8, 10)}/${k.slice(5, 7)}`;

// History stays on this device for today only (a fresh page every day, nothing sent to the server).
function load(key: string): Turn[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "[]") as Turn[];
    return raw.filter((t) => t.state !== "pending");
  } catch {
    return [];
  }
}

export function HoiChat(props: HoiChatProps) {
  const storageKey = `hoi:${props.userId}:${props.dayKey}`;
  const [turns, setTurns] = useState<Turn[]>(() => load(storageKey));
  const [text, setText] = useState("");
  const [forWhom, setForWhom] = useState("");
  const [askingOther, setAskingOther] = useState(false);
  const [remaining, setRemaining] = useState(props.remaining);
  const busy = turns.some((t) => t.state === "pending");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const autoAsked = useRef(false);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(turns.filter((t) => t.state !== "pending").slice(-20)));
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, storageKey]);

  function ask(question: string) {
    const q = question.trim();
    if (q.length < 2 || busy) return;
    const id = crypto.randomUUID();
    const who = askingOther ? forWhom.trim() : "";
    setTurns((ts) => [...ts, { id, question: q, forWhom: who || undefined, state: "pending" }]);
    setText("");
    if (inputRef.current) inputRef.current.style.height = "";
    askSchedule(q, who || undefined)
      .then((r) => {
        if (r.remaining !== undefined) setRemaining(r.remaining);
        setTurns((ts) =>
          ts.map((t) =>
            t.id !== id
              ? t
              : r.ok
                ? { ...t, state: "done", answer: r.answer, forName: r.forName }
                : { ...t, state: "error", error: r.message },
          ),
        );
      })
      .catch(() =>
        setTurns((ts) =>
          ts.map((t) => (t.id === id ? { ...t, state: "error", error: "Mất kết nối, thử lại nhé." } : t)),
        ),
      );
  }

  // /hoi?q=… (from the dashboard bar) asks once on arrival.
  useEffect(() => {
    if (!props.initialQuestion || autoAsked.current) return;
    autoAsked.current = true;
    const t = setTimeout(() => ask(props.initialQuestion), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once for the initial question
  }, []);

  const empty = turns.length === 0;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center gap-2">
        <Link href="/dashboard" aria-label="Về trang chính" className="hover:bg-muted -ml-2 rounded-full p-2 md:hidden">
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="text-primary flex items-center gap-2 text-lg font-semibold">
          <Sparkles className="size-5" aria-hidden /> Hỏi lịch
        </h1>
        {!empty && (
          <button
            type="button"
            onClick={() => setTurns([])}
            className="text-muted-foreground hover:text-foreground ml-auto text-xs"
          >
            Xoá lịch sử
          </button>
        )}
      </div>

      {empty ? (
        <section className="pt-4 pb-56 text-center md:pb-8">
          <span className="bg-primary text-primary-foreground mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl shadow-md">
            <Sparkles className="size-7" aria-hidden />
          </span>
          <h2 className="text-xl font-semibold">Chào {props.firstName}, bạn muốn biết gì?</h2>
          <p className="text-muted-foreground mx-auto mt-1 max-w-xs text-sm">
            Mình đọc thời khoá biểu và thông báo chính thức của lớp bạn.
          </p>
          {!props.aiReady && (
            <p className="bg-muted text-muted-foreground mx-auto mt-3 max-w-xs rounded-lg px-3 py-2 text-xs">
              AI chưa bật — câu trả lời dựa trên thời khoá biểu.
            </p>
          )}
          <div className="mt-6 grid gap-2 text-left">
            {SUGGESTIONS.map(({ q, icon: Icon }) => (
              <button
                key={q}
                type="button"
                onClick={() => ask(q)}
                className="bg-card hover:border-primary/40 active:bg-muted flex min-h-14 items-center gap-3 rounded-2xl border px-4 text-sm font-medium transition-colors"
              >
                <span className="bg-secondary text-primary flex size-9 shrink-0 items-center justify-center rounded-xl">
                  <Icon className="size-4.5" aria-hidden />
                </span>
                <span className="flex-1 text-left leading-snug">{q}</span>
                <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden />
              </button>
            ))}
          </div>
        </section>
      ) : (
        <ol className="space-y-6 pb-56 md:pb-8" aria-live="polite">
          {turns.map((t) => (
            <li key={t.id} className="space-y-3">
              <div className="flex justify-end">
                <p className="bg-primary text-primary-foreground max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 text-[15px]">
                  {t.question}
                  {t.forWhom && <span className="block text-xs opacity-80">Hỏi cho: {t.forWhom}</span>}
                </p>
              </div>
              {t.state === "pending" && <Thinking />}
              {t.state === "error" && (
                <div className="bg-destructive/10 text-destructive flex items-start gap-2 rounded-2xl px-4 py-3 text-sm">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span className="flex-1">{t.error}</span>
                  <button type="button" onClick={() => ask(t.question)} className="font-medium underline">
                    Thử lại
                  </button>
                </div>
              )}
              {t.state === "done" && t.answer && <Answer answer={t.answer} forName={t.forName ?? null} />}
            </li>
          ))}
          <div ref={endRef} />
        </ol>
      )}

      {/* Composer: pinned to the bottom of the screen on phones (bottom nav is hidden on this page). */}
      <div className="bg-card/95 fixed inset-x-0 bottom-0 z-30 border-t px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:sticky md:bottom-4 md:mt-4 md:rounded-2xl md:border md:shadow-lg">
        {!empty && (
          <div className="-mx-3 mb-2 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none]">
            {SUGGESTIONS.map(({ q }) => (
              <button
                key={q}
                type="button"
                disabled={busy}
                onClick={() => ask(q)}
                className="bg-background shrink-0 rounded-full border px-3 py-1.5 text-xs whitespace-nowrap disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        )}
        {props.canAskOthers && (
          <div className="mb-2 flex items-center gap-2">
            {askingOther ? (
              <>
                <UserRound className="text-muted-foreground size-4 shrink-0" aria-hidden />
                <input
                  value={forWhom}
                  onChange={(e) => setForWhom(e.target.value)}
                  placeholder="Hỏi cho: email hoặc MSSV"
                  aria-label="Hỏi lịch cho người khác (email hoặc MSSV)"
                  className="bg-background h-9 min-w-0 flex-1 rounded-lg border px-3 text-sm"
                />
                <button
                  type="button"
                  aria-label="Hỏi cho chính tôi"
                  onClick={() => {
                    setAskingOther(false);
                    setForWhom("");
                  }}
                  className="hover:bg-muted rounded-full p-1.5"
                >
                  <X className="size-4" />
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setAskingOther(true)} className="text-primary text-xs font-medium">
                + Hỏi cho người khác (admin)
              </button>
            )}
          </div>
        )}
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
        >
          <textarea
            ref={inputRef}
            value={text}
            rows={1}
            maxLength={300}
            enterKeyHint="send"
            placeholder={remaining > 0 ? "Hỏi về lịch của bạn…" : "Hết lượt hỏi hôm nay"}
            disabled={remaining <= 0}
            aria-label="Câu hỏi về lịch"
            onChange={(e) => {
              setText(e.target.value);
              e.target.style.height = "";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                ask(text);
              }
            }}
            className="bg-background focus-visible:ring-ring/50 min-h-11 flex-1 resize-none rounded-2xl border px-4 py-2.5 text-[15px] leading-snug outline-none focus-visible:ring-3"
          />
          <button
            type="submit"
            aria-label="Gửi câu hỏi"
            disabled={busy || text.trim().length < 2 || remaining <= 0}
            className="bg-primary text-primary-foreground flex size-11 shrink-0 items-center justify-center rounded-full shadow-sm transition-opacity disabled:opacity-40"
          >
            {busy ? <Loader2 className="size-5 animate-spin" /> : <ArrowUp className="size-5" />}
          </button>
        </form>
        <p className="text-muted-foreground mt-1 text-right text-[11px]">Còn {remaining} lượt hôm nay</p>
      </div>
    </div>
  );
}

function Thinking() {
  return (
    <div className="space-y-2" aria-label="Đang tra lịch">
      <p className="text-muted-foreground flex items-center gap-2 text-sm">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Đang đọc thời khoá biểu và thông báo…
      </p>
      {[0, 1].map((i) => (
        <div key={i} className="bg-muted h-24 animate-pulse rounded-2xl" />
      ))}
    </div>
  );
}

function Answer({ answer, forName }: { answer: AssistantAnswer; forName: string | null }) {
  const byKey = new Map(answer.announcements.map((a) => [a.key, a]));
  const days = [...new Set(answer.sessions.map((s) => s.dayKey))];
  return (
    <div className="space-y-3">
      {forName && <p className="text-muted-foreground text-xs">Lịch của {forName}</p>}
      <p className="text-[15px] leading-relaxed">{answer.summary}</p>
      {answer.fallbackReason && (
        <p className="bg-muted text-muted-foreground flex gap-2 rounded-xl px-3 py-2 text-xs">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span className="first-letter:uppercase">{answer.fallbackReason}</span>
        </p>
      )}
      {days.map((day) => (
        <section key={day} className="space-y-2">
          {days.length > 1 && (
            <h3 className="text-muted-foreground text-xs font-semibold uppercase">{dayTitle(day)}</h3>
          )}
          {answer.sessions
            .filter((s) => s.dayKey === day)
            .map((s) => (
              <SessionCard key={s.key} s={s} sources={s.sources.map((k) => byKey.get(k)).filter((a) => !!a)} />
            ))}
        </section>
      ))}
      {answer.hint && (
        <p className="bg-warning text-warning-foreground flex gap-2 rounded-xl px-3 py-2 text-xs">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {answer.hint}
        </p>
      )}
      {answer.todos && answer.todos.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-muted-foreground text-xs font-semibold uppercase">Việc cần làm</h3>
          {answer.todos.map((t) => {
            const K = TODO_KIND[t.kind] ?? TODO_KIND.info;
            return (
              <Link
                key={t.id}
                href={t.href}
                className="bg-card hover:border-primary/40 flex items-center gap-3 rounded-2xl border p-3"
              >
                <span className="bg-secondary text-primary flex size-9 shrink-0 items-center justify-center rounded-xl">
                  <K.icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="text-muted-foreground block text-[11px] font-medium">{K.text}</span>
                  <span className="block text-sm leading-snug font-semibold">{t.title}</span>
                  {t.due && (
                    <span className="text-muted-foreground block text-xs">
                      {t.kind === "workshop" ? "Đăng ký trước" : "Hạn"}: {t.due}
                    </span>
                  )}
                </span>
                <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden />
              </Link>
            );
          })}
        </section>
      )}
      {answer.lessons && answer.lessons.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-muted-foreground text-xs font-semibold uppercase">Học trước</h3>
          {answer.lessons.map((l) => (
            <article key={l.id} className="bg-card space-y-2 rounded-2xl border p-3">
              <div>
                <p className="text-sm leading-snug font-semibold">{l.title}</p>
                <p className="text-muted-foreground text-xs">
                  {l.when ? `Lịch học trước: ${l.when}` : "Chưa có giờ học cụ thể"}
                </p>
              </div>
              {l.keywords.length > 0 && (
                <ul className="list-disc space-y-0.5 pl-5 text-xs">
                  {l.keywords.slice(0, 3).map((k, i) => (
                    <li key={i}>{k}</li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-3 text-xs font-medium">
                <Link href={l.href} className="text-primary underline">
                  Xem ý chính & gợi ý
                </Link>
                {l.url && (
                  <a
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary flex items-center gap-1 underline"
                  >
                    Mở bài <ExternalLink className="size-3" aria-hidden />
                  </a>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
      {answer.escalated && (
        <p className="bg-destructive/5 text-destructive flex gap-2 rounded-xl px-3 py-2 text-xs">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          Các nguồn chưa thống nhất — đã gửi bản nháp cho admin xác nhận. Bạn sẽ nhận thông báo khi có kết quả.
        </p>
      )}
      {answer.mode === "ai" && (
        <p className="text-muted-foreground text-[11px]">ⓘ AI có thể sai — chạm “Nguồn” để xem thông báo gốc.</p>
      )}
    </div>
  );
}

function SessionCard({ s, sources }: { s: AnswerSession; sources: AssistantAnswer["announcements"] }) {
  const L = LABEL[s.label];
  return (
    <article className={cn("bg-card rounded-2xl border border-l-4 p-4", L.edge, s.past && "opacity-60")}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-base font-semibold tabular-nums">
          {s.start}–{s.end}
          {s.past && <span className="text-muted-foreground ml-2 text-xs font-normal">đã qua</span>}
        </p>
        <span className={cn("flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium", L.chip)}>
          <L.icon className="size-3.5" aria-hidden /> {L.text}
        </span>
      </div>
      <Link
        href={`/calendar/events/${s.eventId}?from=hoi`}
        className="mt-1 block text-[15px] leading-snug font-semibold"
      >
        {s.title}
      </Link>
      <p className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="flex items-center gap-1">
          <MapPin className="size-3.5" aria-hidden />
          {s.room ? `Phòng ${s.room}` : s.online ? "Online" : "Chưa có phòng"}
        </span>
        {s.courseCode && <span>Lớp {s.courseCode}</span>}
        {s.people.length > 0 && <span>{s.people.join(", ")}</span>}
      </p>
      {s.change && (
        <p className="text-primary mt-2 flex items-start gap-1.5 text-sm font-medium">
          <RefreshCw className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {s.change}
        </p>
      )}
      {s.label === "lech_nguon" && (
        <p className="text-destructive mt-2 text-sm">Chưa thể xác nhận giờ chính xác — đang chờ admin.</p>
      )}
      {sources.length > 0 && (
        <details className="mt-3 border-t pt-2">
          <summary className="text-muted-foreground cursor-pointer py-1 text-xs font-medium">
            Nguồn: {sources.map((a) => `${CHANNEL[a.channel] ?? a.channel} ${a.postedAt}`).join(" · ")}
          </summary>
          <ul className="mt-2 space-y-2">
            {sources.map((a) => (
              <li key={a.key} className="bg-muted/60 rounded-xl p-3 text-sm">
                <p className="text-muted-foreground mb-1 text-xs">
                  {CHANNEL[a.channel] ?? a.channel} · {a.author} · {a.postedAt}
                  {!a.official && " · không chính thức"}
                </p>
                <p className="whitespace-pre-line">{a.content}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}
