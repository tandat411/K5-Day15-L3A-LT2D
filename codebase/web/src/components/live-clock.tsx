"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

// Live Vietnam-time clock. A 1-second ticking store read through useSyncExternalStore:
// the server render (and first hydration) shows `fallbackDate` + "--:--:--", so markup always matches.
const VN = "Asia/Ho_Chi_Minh";
const timeFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: VN,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});
const dateFmt = new Intl.DateTimeFormat("vi-VN", {
  timeZone: VN,
  weekday: "long",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function subscribe(onTick: () => void) {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
}
const currentSecond = () => Math.floor(Date.now() / 1000); // stable within a second → no extra renders
const noTimeOnServer = () => null;

export function LiveClock({ fallbackDate, className }: { fallbackDate: string; className?: string }) {
  const second = useSyncExternalStore(subscribe, currentSecond, noTimeOnServer);
  const now = second === null ? null : new Date(second * 1000);

  return (
    <div className={cn("bg-card rounded-xl border px-4 py-3", className)}>
      <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
        <span className="relative flex size-1.5" aria-hidden>
          <span className="bg-success-foreground absolute inset-0 rounded-full opacity-60 motion-safe:animate-ping" />
          <span className="bg-success-foreground relative size-1.5 rounded-full" />
        </span>
        Giờ Việt Nam (GMT+7)
      </p>
      <time
        dateTime={now?.toISOString()}
        className="text-primary block text-3xl leading-tight font-semibold tracking-tight tabular-nums"
        aria-live="off"
      >
        {now ? timeFmt.format(now) : "--:--:--"}
      </time>
      <p className="text-muted-foreground text-xs capitalize">{now ? dateFmt.format(now) : fallbackDate}</p>
    </div>
  );
}
