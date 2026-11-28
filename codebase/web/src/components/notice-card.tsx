"use client";

import { useActionState, useEffect } from "react";
import { CheckCircle2, Clock, ExternalLink, Loader2, Megaphone, Pin, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { markNoticeDone } from "@/app/(app)/thong-bao/actions";

export type NoticeView = {
  id: string;
  title: string;
  body: string;
  kind: "info" | "registration" | "schedule_change";
  importance: "normal" | "important" | "urgent";
  linkUrl: string | null;
  endsLabel: string; // "Thứ Sáu, 05/12 · 23:59"
  hoursLeft: number;
  pinned: boolean;
  done: boolean;
};

const IMPORTANCE = {
  normal: null,
  important: ["Quan trọng", "bg-destructive/10 text-destructive"],
  urgent: ["Khẩn", "bg-destructive text-white"],
} as const;

export function NoticeCard({ n, compact = false }: { n: NoticeView; compact?: boolean }) {
  const [state, action, pending] = useActionState(markNoticeDone, null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
  const imp = IMPORTANCE[n.importance];
  const reg = n.kind === "registration";
  const left =
    n.hoursLeft < 1 ? "dưới 1 giờ" : n.hoursLeft < 48 ? `${n.hoursLeft} giờ` : `${Math.floor(n.hoursLeft / 24)} ngày`;

  return (
    <article
      className={cn(
        "bg-card rounded-2xl border p-4",
        reg && !n.done && n.importance !== "normal" && "border-destructive/40",
        n.done && "opacity-70",
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {n.pinned && <Pin className="text-primary size-3.5" aria-label="Ghim" />}
        <span className="bg-secondary text-primary flex items-center gap-1 rounded-full px-2 py-0.5">
          <Megaphone className="size-3" aria-hidden />
          {reg ? "Cần đăng ký" : n.kind === "schedule_change" ? "Thay đổi lịch" : "Thông báo"}
        </span>
        {imp && <span className={cn("rounded-full px-2 py-0.5 font-medium", imp[1])}>{imp[0]}</span>}
        {reg && !n.done && (
          <span
            className={cn(
              "ml-auto flex items-center gap-1",
              n.hoursLeft < 24 ? "text-destructive font-medium" : "text-muted-foreground",
            )}
          >
            <Clock className="size-3.5" aria-hidden /> còn {left}
          </span>
        )}
      </div>
      <h3 className="mt-2 text-[15px] leading-snug font-semibold">{n.title}</h3>
      <p className={cn("text-muted-foreground mt-1 text-sm whitespace-pre-line", compact && "line-clamp-2")}>
        {n.body}
      </p>
      {reg && <p className="text-muted-foreground mt-1 text-xs">Hạn chót: {n.endsLabel}</p>}

      {reg && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          {n.linkUrl && !n.done && (
            <a
              href={n.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-primary text-primary-foreground inline-flex h-11 items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-medium whitespace-nowrap"
            >
              Đăng ký ngay <ExternalLink className="size-4" aria-hidden />
            </a>
          )}
          <form action={action}>
            <input type="hidden" name="id" value={n.id} />
            <input type="hidden" name="done" value={n.done ? "0" : "1"} />
            <Button type="submit" variant={n.done ? "ghost" : "outline"} className="h-11 w-full" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : n.done ? <RotateCcw /> : <CheckCircle2 />}
              {n.done ? "Chưa xong" : "Tôi đã đăng ký xong"}
            </Button>
          </form>
        </div>
      )}
      {!reg && n.linkUrl && (
        <a
          href={n.linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary mt-2 inline-flex items-center gap-1 text-sm hover:underline"
        >
          Xem chi tiết <ExternalLink className="size-3.5" aria-hidden />
        </a>
      )}
    </article>
  );
}
