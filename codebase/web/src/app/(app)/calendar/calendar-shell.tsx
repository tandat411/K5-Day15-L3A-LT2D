"use client";

import dynamic from "next/dynamic";
import type { CalendarViewProps } from "./calendar-view";

// FullCalendar measures the browser window, so it renders on the client only.
const CalendarView = dynamic(() => import("./calendar-view").then((m) => m.CalendarView), {
  ssr: false,
  loading: () => <div className="bg-muted h-[560px] animate-pulse rounded-xl" aria-label="Đang tải lịch" />,
});

export function CalendarShell(props: CalendarViewProps) {
  return <CalendarView {...props} />;
}
