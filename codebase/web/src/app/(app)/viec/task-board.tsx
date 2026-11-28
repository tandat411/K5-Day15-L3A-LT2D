"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Loader2, MapPin, UserPlus, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { TaskResult } from "@/lib/assignments";
import { cn } from "@/lib/utils";
import { cancelTask, respondTask, signupTask } from "./actions";

export type TaskCard = {
  id: string | null; // assignment id (null for an open shift)
  eventId: string;
  title: string;
  typeLabel: string;
  color: string;
  day: string;
  time: string;
  place: string;
  startsInHours: number;
  status: "pending" | "accepted" | "declined" | "open";
  selfSignup: boolean;
  note: string | null;
  past: boolean;
  slots?: string;
};

type Tab = "todo" | "upcoming" | "open" | "done";

function useResult(state: TaskResult | null) {
  useEffect(() => {
    if (!state) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
}

export function TaskBoard({ tasks, shifts, canSignup }: { tasks: TaskCard[]; shifts: TaskCard[]; canSignup: boolean }) {
  const lists: Record<Tab, TaskCard[]> = {
    todo: tasks.filter((t) => !t.past && t.status === "pending"),
    upcoming: tasks.filter((t) => !t.past && t.status !== "pending"),
    open: shifts,
    done: tasks.filter((t) => t.past).reverse(),
  };
  const tabs: [Tab, string][] = [
    ["todo", "Cần nhận"],
    ["upcoming", "Sắp tới"],
    ...(canSignup ? ([["open", "Ca trống"]] as [Tab, string][]) : []),
    ["done", "Đã xong"],
  ];
  const [tab, setTab] = useState<Tab>(lists.todo.length ? "todo" : "upcoming");
  const empty: Record<Tab, string> = {
    todo: "Không có ca nào chờ bạn xác nhận.",
    upcoming: "Chưa có ca nào sắp tới.",
    open: "Hiện chưa có ca trống để đăng ký.",
    done: "Chưa có ca nào trong 14 ngày qua.",
  };

  return (
    <div className="space-y-3">
      <div
        role="tablist"
        aria-label="Nhóm việc"
        className={cn("bg-muted grid gap-1 rounded-lg p-1", canSignup ? "grid-cols-4" : "grid-cols-3")}
      >
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "flex items-center justify-center gap-1 rounded-md px-1 py-2 text-xs font-medium sm:text-sm",
              tab === key ? "bg-card text-primary shadow-sm" : "text-muted-foreground",
            )}
          >
            {label}
            {lists[key].length > 0 && key !== "done" && (
              <span
                className={cn(
                  "rounded-full px-1.5 text-[10px] tabular-nums",
                  key === "todo" ? "bg-brand-red text-white" : "bg-secondary text-primary",
                )}
              >
                {lists[key].length}
              </span>
            )}
          </button>
        ))}
      </div>

      {lists[tab].length === 0 ? (
        <p className="text-muted-foreground bg-card rounded-xl border border-dashed p-8 text-center text-sm">
          {empty[tab]}
        </p>
      ) : (
        <ul className="space-y-3">
          {lists[tab].map((t) => (
            <li key={t.id ?? t.eventId}>
              <Card t={t} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Card({ t }: { t: TaskCard }) {
  return (
    <article
      className={cn("bg-card rounded-2xl border border-l-4 p-4", t.past && "opacity-70")}
      style={{ borderLeftColor: t.color }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-muted-foreground text-xs capitalize">{t.day}</p>
          <p className="text-base font-semibold tabular-nums">{t.time}</p>
        </div>
        <StatusChip t={t} />
      </div>
      <Link
        href={`/calendar/events/${t.eventId}?from=viec`}
        className="mt-1 block text-[15px] font-semibold hover:underline"
      >
        {t.title}
      </Link>
      <p className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span>{t.typeLabel}</span>
        <span className="flex items-center gap-1">
          <MapPin className="size-3.5" aria-hidden /> {t.place}
        </span>
        {t.slots && <span>Đã có {t.slots} người</span>}
        {!t.past && t.startsInHours >= 0 && t.startsInHours < 48 && (
          <span className="text-warning-foreground flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden /> còn {t.startsInHours < 1 ? "dưới 1" : t.startsInHours} giờ
          </span>
        )}
      </p>
      {t.status === "declined" && t.note && <p className="text-destructive mt-2 text-sm">Lý do báo bận: {t.note}</p>}
      {!t.past && <Actions t={t} />}
    </article>
  );
}

function StatusChip({ t }: { t: TaskCard }) {
  const map = {
    pending: ["Chờ xác nhận", "bg-warning text-warning-foreground"],
    accepted: [t.selfSignup ? "Đã đăng ký" : "Đã nhận", "bg-success text-success-foreground"],
    declined: ["Đã báo bận", "bg-destructive/10 text-destructive"],
    open: ["Ca trống", "bg-secondary text-primary"],
  } as const;
  const [text, cls] = map[t.status];
  return <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-medium", cls)}>{text}</span>;
}

function Actions({ t }: { t: TaskCard }) {
  const [respondState, respond, responding] = useActionState(respondTask, null);
  const [signupState, signup, signingUp] = useActionState(signupTask, null);
  const [cancelState, cancel, cancelling] = useActionState(cancelTask, null);
  const [declining, setDeclining] = useState(false);
  useResult(respondState);
  useResult(signupState);
  useResult(cancelState);
  const busy = responding || signingUp || cancelling;

  if (t.status === "open") {
    return (
      <form action={signup} className="mt-3">
        <input type="hidden" name="eventId" value={t.eventId} />
        <Button type="submit" className="h-11 w-full sm:w-auto" disabled={busy}>
          {signingUp ? <Loader2 className="animate-spin" /> : <UserPlus />} Đăng ký ca
        </Button>
      </form>
    );
  }
  if (declining) {
    return (
      <form action={respond} className="mt-3 space-y-2">
        <input type="hidden" name="id" value={t.id!} />
        <input type="hidden" name="decision" value="declined" />
        <textarea
          name="note"
          required
          minLength={3}
          maxLength={300}
          rows={2}
          autoFocus
          placeholder="Lý do báo bận, VD: trùng lịch dạy lớp khác"
          aria-label="Lý do báo bận"
          className="border-input bg-background w-full rounded-lg border px-3 py-2 text-sm"
        />
        <div className="flex gap-2">
          <Button type="submit" variant="destructive" className="h-10 flex-1 sm:flex-none" disabled={busy}>
            {responding && <Loader2 className="animate-spin" />} Gửi báo bận
          </Button>
          <Button type="button" variant="ghost" className="h-10" onClick={() => setDeclining(false)}>
            Huỷ
          </Button>
        </div>
      </form>
    );
  }
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {t.status === "pending" && (
        <form action={respond} className="flex-1 sm:flex-none">
          <input type="hidden" name="id" value={t.id!} />
          <input type="hidden" name="decision" value="accepted" />
          <Button type="submit" className="h-11 w-full" disabled={busy}>
            {responding ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Nhận ca
          </Button>
        </form>
      )}
      {t.status === "declined" && (
        <form action={respond}>
          <input type="hidden" name="id" value={t.id!} />
          <input type="hidden" name="decision" value="accepted" />
          <Button type="submit" variant="outline" className="h-10" disabled={busy}>
            Nhận lại ca
          </Button>
        </form>
      )}
      {t.status !== "declined" && (
        <Button
          type="button"
          variant={t.status === "pending" ? "outline" : "ghost"}
          className="h-11 flex-1 sm:flex-none"
          onClick={() => setDeclining(true)}
          disabled={busy}
        >
          <XCircle /> Báo bận
        </Button>
      )}
      {t.status === "accepted" && t.selfSignup && t.startsInHours >= 24 && (
        <form action={cancel}>
          <input type="hidden" name="id" value={t.id!} />
          <Button type="submit" variant="ghost" className="text-muted-foreground h-11" disabled={busy}>
            Huỷ đăng ký
          </Button>
        </form>
      )}
    </div>
  );
}
