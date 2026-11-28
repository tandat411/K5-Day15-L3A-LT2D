"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Eye, EyeOff, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { createLesson, regenerateLessonAi, toggleLesson, type LessonResult } from "./actions";

function Chips(props: { name: string; options: string[]; all: string; required?: boolean }) {
  const [chosen, setChosen] = useState<string[]>([]);
  return (
    <div className="flex flex-wrap gap-1.5">
      {chosen.map((c) => (
        <input key={c} type="hidden" name={props.name} value={c} />
      ))}
      {!props.required && (
        <button
          type="button"
          aria-pressed={chosen.length === 0}
          onClick={() => setChosen([])}
          className={cn(
            "rounded-full border px-3 py-1 text-sm",
            chosen.length === 0 ? "border-primary bg-secondary text-primary font-medium" : "hover:bg-muted",
          )}
        >
          {props.all}
        </button>
      )}
      {props.options.map((c) => {
        const on = chosen.includes(c);
        return (
          <button
            key={c}
            type="button"
            aria-pressed={on}
            onClick={() => setChosen((l) => (on ? l.filter((x) => x !== c) : [...l, c]))}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              on ? "border-primary bg-primary text-primary-foreground font-medium" : "hover:bg-muted",
            )}
          >
            {on ? "✓ " : ""}
            {c}
          </button>
        );
      })}
      {props.options.length === 0 && <span className="text-muted-foreground text-sm">Chưa có khoá nào</span>}
    </div>
  );
}

export function LessonForm(props: { cohorts: string[]; levels: string[]; mustPickCohort: boolean }) {
  const [state, action, pending] = useActionState(createLesson, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message);
      ref.current?.reset();
    } else toast.error(state.message);
  }, [state]);
  const field = "border-input bg-background w-full rounded-lg border px-3 py-2 text-sm";
  return (
    <form ref={ref} action={action} className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor="l-title">Tiêu đề bài</Label>
        <Input id="l-title" name="title" required placeholder="VD Bài 3 — Prompt engineering cơ bản" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="l-url">Link bài trên Preclass</Label>
        <Input id="l-url" name="url" type="url" placeholder="https://preclass-online.com/…" />
      </div>
      <div className="space-y-1.5">
        <Label>Khoá nhận bài</Label>
        <Chips name="cohorts" options={props.cohorts} all="Mọi khoá" required={props.mustPickCohort} />
      </div>
      {props.levels.length > 0 && (
        <div className="space-y-1.5">
          <Label>Level</Label>
          <Chips name="levels" options={props.levels} all="Mọi level" />
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="l-start">Lịch học trước — bắt đầu (tuỳ chọn)</Label>
          <Input id="l-start" name="startsAt" type="datetime-local" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="l-end">Kết thúc (trống = 60 phút)</Label>
          <Input id="l-end" name="endsAt" type="datetime-local" />
        </div>
        <p className="text-muted-foreground text-xs sm:col-span-2">
          Không phải hạn nộp — chỉ là giờ học trước hiện trên lịch của khoá. Để trống thì lịch đánh dấu ngày có thông
          báo.
        </p>
      </div>
      <div className="space-y-1">
        <Label htmlFor="l-content">Nội dung bài (dán vào để AI gợi ý chính xác)</Label>
        <textarea
          id="l-content"
          name="content"
          rows={6}
          maxLength={20000}
          className={field}
          placeholder="Dán mục tiêu, dàn ý hoặc toàn bộ nội dung bài. Trống thì AI chỉ dựa vào tiêu đề."
        />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Sparkles />} Đăng & báo học viên
      </Button>
    </form>
  );
}

function useRun() {
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<LessonResult>) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  return { pending, run };
}

export function LessonActions({ id, hidden, aiHidden }: { id: string; hidden: boolean; aiHidden: boolean }) {
  const { pending, run } = useRun();
  return (
    <div className="flex flex-wrap gap-1">
      <Button size="xs" variant="outline" disabled={pending} onClick={() => run(() => regenerateLessonAi(id))}>
        {pending ? <Loader2 className="animate-spin" /> : <RefreshCw />} Tạo lại gợi ý AI
      </Button>
      <Button
        size="xs"
        variant="ghost"
        disabled={pending}
        onClick={() => run(() => toggleLesson(id, "aiHidden", !aiHidden))}
      >
        {aiHidden ? <Eye /> : <EyeOff />} {aiHidden ? "Hiện gợi ý AI" : "Ẩn gợi ý AI"}
      </Button>
      <Button
        size="xs"
        variant="ghost"
        disabled={pending}
        onClick={() => run(() => toggleLesson(id, "hidden", !hidden))}
      >
        {hidden ? <Eye /> : <EyeOff />} {hidden ? "Hiện bài" : "Ẩn bài"}
      </Button>
    </div>
  );
}
