"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import FullCalendar from "@fullcalendar/react";
import type { EventContentArg, EventInput, EventSourceFuncArg } from "@fullcalendar/core";
import viLocale from "@fullcalendar/core/locales/vi";
import dayGridPlugin from "@fullcalendar/daygrid";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import { ChevronLeft, ChevronRight, Loader2, SlidersHorizontal } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { peopleLabel } from "@/lib/role-labels";
import { cn } from "@/lib/utils";

type Option = { id: string; code: string; name: string };
export type CalendarViewProps = {
  types: { key: string; label: string; color: string }[];
  courses: Option[];
  locations: Option[];
  people?: { id: string; name: string }[]; // only passed to admin / staff
};

type Filters = { types: string[]; courseId: string; locationId: string; userId: string; mine: boolean };
type EventExtras = {
  type: string;
  typeLabel: string;
  place: string;
  courseCode: string;
  people: string[]; // assignees set by admin (event form / CSV `assignee_emails`)
  coverUrl: string | null; // workshop cover (workshop form)
  notes?: number; // official notices about this session (đổi phòng, đổi giờ…)
  conflict?: boolean; // official notices disagree
  noteText?: string; // first official notice (tooltip)
};

// "Có thông báo" / "Lệch nguồn" tag on a session, same matching as the "Hỏi lịch" assistant.
function NoteTag({ e, className = "" }: { e: EventExtras; className?: string }) {
  if (!e.notes && !e.conflict) return null;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded px-1 text-[10px] leading-4 font-semibold ${
        e.conflict ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"
      } ${className}`}
    >
      {e.conflict ? "⚠ Lệch nguồn" : "📢 Có thông báo"}
    </span>
  );
}

// Type colours in the DB are soft tints (background). A darker accent per type keeps events
// distinguishable and readable on top of them.
const ACCENT: Record<string, string> = {
  class: "#35426E",
  teaching: "#2F6B47",
  mentor_duty: "#6B4A8A",
  workshop: "#C4232A",
  office_hour: "#8A6116",
  preclass: "#1F6F7A", // "Học trước" (pre-class lessons)
  deadline: "#C2410C", // "Hạn: …" registration deadlines from the Bảng tin
};

function details(e: EventExtras) {
  const course = (e.type === "class" || e.type === "teaching") && e.courseCode ? `Lớp ${e.courseCode}` : "";
  const place = e.place && e.place !== "Online" ? `Phòng ${e.place}` : e.place;
  const label = peopleLabel(e.type);
  const names = e.people?.join(", ") ?? "";
  // Joined strings for the tooltip and the list view.
  const where = [course, place].filter(Boolean).join(" · ");
  const people = names ? `${label}: ${names}` : "";
  return { course, place, label, names, where, people };
}

// Event body per view. Week/day boxes are CSS containers: a narrow box (two events side by side)
// shows only the start time; wider boxes show the full time range and a bigger cover.
// Hierarchy: title bold/dark → time in the type colour → details (class, room) muted → people.
function EventBody({ arg, compact }: { arg: EventContentArg; compact: boolean }) {
  const extras = arg.event.extendedProps as EventExtras;
  const accent = ACCENT[extras.type] ?? "#35426E";
  const d = details(extras);
  const start = arg.timeText.split(/\s*[-–]\s*/)[0];

  if (arg.view.type.startsWith("list")) {
    return (
      <span>
        <span className="font-semibold">{arg.event.title}</span> <NoteTag e={extras} />
        {[d.where, d.people].filter(Boolean).map((t) => (
          <span key={t} className="text-muted-foreground">
            {" "}
            · {t}
          </span>
        ))}
      </span>
    );
  }
  if (arg.view.type === "dayGridMonth" && compact) {
    // Phone month grid: a coloured dot per event (cells are ~50px wide); tap the day number for details.
    return (
      <span
        className={`block size-2 rounded-full ${extras.notes || extras.conflict ? "ring-2 ring-amber-400" : ""}`}
        style={{ background: accent }}
        title={arg.event.title}
      >
        <span className="sr-only">
          {start} {arg.event.title}
        </span>
      </span>
    );
  }
  if (arg.view.type === "dayGridMonth") {
    return (
      <div className="flex min-w-0 items-start gap-1 px-1 py-0.5 text-[11px] leading-tight">
        <span className="mt-[3px] size-1.5 shrink-0 rounded-full" style={{ background: accent }} aria-hidden />
        <span className="line-clamp-2 min-w-0 break-words">
          {/* Month cells clamp to 2 lines: a short icon in front stays visible. */}
          {(extras.conflict || !!extras.notes) && (
            <span aria-label={extras.conflict ? "Lệch nguồn" : "Có thông báo"}>{extras.conflict ? "⚠ " : "📢 "}</span>
          )}
          <span className="text-muted-foreground tabular-nums">{start}</span>{" "}
          <span className="text-foreground font-semibold">{arg.event.title}</span>
        </span>
      </div>
    );
  }
  return (
    <div
      className="@container fc-event-body-fade h-full space-y-0.5 overflow-hidden border-l-[3px] px-1 py-1 text-[10px] leading-snug @[3.75rem]:px-1.5 @[3.75rem]:text-[11px]"
      style={{ borderLeftColor: accent }}
    >
      {extras.coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- private /api/files image, small banner
        <img
          src={extras.coverUrl}
          alt=""
          className="mb-1 hidden h-10 w-full rounded object-cover @[5rem]:block @[14rem]:h-16"
        />
      )}
      <p className="text-foreground text-[11px] leading-tight font-semibold [overflow-wrap:normal] @[3.75rem]:text-xs @[3.75rem]:break-words">
        {arg.event.title}
      </p>
      <NoteTag e={extras} className="hidden @[3.75rem]:inline-flex" />
      <p className="font-medium whitespace-nowrap tabular-nums" style={{ color: accent }}>
        <span className="@[7.5rem]:hidden">{start}</span>
        <span className="hidden @[7.5rem]:inline">{arg.timeText}</span>
      </p>
      {d.course && <p className="text-muted-foreground hidden break-words @[3.75rem]:block">{d.course}</p>}
      {d.place && <p className="text-muted-foreground hidden break-words @[3.75rem]:block">{d.place}</p>}
      {d.names && (
        <p className="hidden break-words @[3.75rem]:block">
          <span className="text-muted-foreground">{d.label}: </span>
          <span className="text-foreground font-medium">{d.names}</span>
        </p>
      )}
    </div>
  );
}

const selectClass = "border-input bg-background h-8 rounded-lg border px-2 text-sm";
const WEEKDAY = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

// Views offered per screen size. Phones get "3 ngày" instead of a 7-column week (columns would be ~40px).
const VIEWS = {
  desktop: [
    ["dayGridMonth", "Tháng"],
    ["timeGridWeek", "Tuần"],
    ["timeGridDay", "Ngày"],
    ["listWeek", "Danh sách"],
  ],
  mobile: [
    ["dayGridMonth", "Tháng"],
    ["timeGrid3Day", "3 ngày"],
    ["timeGridDay", "Ngày"],
    ["listWeek", "Danh sách"],
  ],
} as const;

const NO_FILTERS: Filters = { types: [], courseId: "", locationId: "", userId: "", mine: false };

export function CalendarView({ types, courses, locations, people }: CalendarViewProps) {
  const router = useRouter();
  const calendarRef = useRef<FullCalendar>(null);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const filtersRef = useRef(filters);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [isMobile] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  const views = isMobile ? VIEWS.mobile : VIEWS.desktop;
  // Own toolbar (FullCalendar's is hidden): title / current view / "today in range" come from datesSet.
  const [nav, setNav] = useState({ title: "", view: "", hasToday: true });
  const [showFilters, setShowFilters] = useState(false);
  const api = () => calendarRef.current?.getApi();

  // Re-fetch when filters change (the event source reads the latest filters from the ref).
  useEffect(() => {
    filtersRef.current = filters;
    calendarRef.current?.getApi().refetchEvents();
  }, [filters]);

  const fetchEvents = useCallback(
    async (info: EventSourceFuncArg, success: (events: EventInput[]) => void, failure: (e: Error) => void) => {
      const f = filtersRef.current;
      const params = new URLSearchParams({ from: info.startStr, to: info.endStr });
      if (f.types.length) params.set("types", f.types.join(","));
      if (f.courseId) params.set("courseId", f.courseId);
      if (f.locationId) params.set("locationId", f.locationId);
      if (f.userId) params.set("userId", f.userId);
      if (f.mine) params.set("mine", "1");
      try {
        const res = await fetch(`/api/events?${params}`, { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error ?? "Không tải được lịch");
        setError(null);
        success(body as EventInput[]);
      } catch (e) {
        const message = e instanceof Error ? e.message : "Không tải được lịch";
        setError(message);
        failure(new Error(message));
      }
    },
    [],
  );

  const toggleType = (key: string) =>
    setFilters((f) => ({ ...f, types: f.types.includes(key) ? f.types.filter((t) => t !== key) : [...f.types, key] }));
  const activeFilters =
    [filters.courseId, filters.locationId, filters.userId].filter(Boolean).length + (filters.mine ? 1 : 0);
  const anyFilter = filters.types.length > 0 || activeFilters > 0;

  return (
    <div className="space-y-3">
      {/* Type chips: one horizontally scrollable row on phones, wrapped on desktop */}
      <div
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0"
        role="group"
        aria-label="Lọc theo loại"
      >
        {types.map((t) => {
          const active = filters.types.length === 0 || filters.types.includes(t.key);
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => toggleType(t.key)}
              aria-pressed={filters.types.includes(t.key)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs whitespace-nowrap transition-opacity",
                active ? "opacity-100" : "opacity-50",
                filters.types.includes(t.key) && "border-primary",
              )}
            >
              <span
                className="size-2.5 rounded-full border border-black/10"
                style={{ background: ACCENT[t.key] ?? t.color }}
                aria-hidden
              />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Phones: the select filters fold behind one button */}
      <div className="flex items-center gap-2 md:hidden">
        <Button variant="outline" size="sm" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
          <SlidersHorizontal /> Bộ lọc{activeFilters ? ` (${activeFilters})` : ""}
        </Button>
        {anyFilter && (
          <Button variant="ghost" size="sm" onClick={() => setFilters(NO_FILTERS)}>
            Bỏ lọc
          </Button>
        )}
        {loading && <Loader2 className="text-muted-foreground size-4 animate-spin" aria-label="Đang tải" />}
      </div>

      <div
        className={cn(
          "flex-col gap-2 md:flex md:flex-row md:flex-wrap md:items-center",
          showFilters ? "flex" : "hidden",
        )}
      >
        <select
          className={cn(selectClass, "w-full md:w-auto")}
          value={filters.courseId}
          onChange={(e) => setFilters((f) => ({ ...f, courseId: e.target.value }))}
          aria-label="Lọc theo khoá học"
        >
          <option value="">Mọi khoá học</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.name}
            </option>
          ))}
        </select>
        <select
          className={cn(selectClass, "w-full md:w-auto")}
          value={filters.locationId}
          onChange={(e) => setFilters((f) => ({ ...f, locationId: e.target.value }))}
          aria-label="Lọc theo phòng"
        >
          <option value="">Mọi phòng</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.code}
            </option>
          ))}
        </select>
        {people && people.length > 0 && (
          <select
            className={cn(selectClass, "w-full md:w-auto")}
            value={filters.userId}
            onChange={(e) => setFilters((f) => ({ ...f, userId: e.target.value }))}
            aria-label="Lọc theo người phụ trách"
          >
            <option value="">Mọi người phụ trách</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        <label className="flex items-center gap-2 py-1 text-sm">
          <input
            type="checkbox"
            checked={filters.mine}
            onChange={(e) => setFilters((f) => ({ ...f, mine: e.target.checked }))}
          />
          Chỉ lịch của tôi
        </label>
        {anyFilter && (
          <Button variant="ghost" size="sm" className="hidden md:inline-flex" onClick={() => setFilters(NO_FILTERS)}>
            Bỏ lọc
          </Button>
        )}
        {loading && (
          <span className="text-muted-foreground hidden items-center gap-1 text-xs md:flex" aria-live="polite">
            <Loader2 className="size-3 animate-spin" /> Đang tải…
          </span>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-2">
            {error}
            <Button size="xs" variant="outline" onClick={() => calendarRef.current?.getApi().refetchEvents()}>
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {!error && !loading && count === 0 && (
        <p className="text-muted-foreground rounded-lg border border-dashed px-4 py-3 text-sm">
          Khoảng thời gian này không có sự kiện nào{filters.types.length || filters.mine ? " khớp bộ lọc" : ""}.
        </p>
      )}

      <div className={cn("bg-card rounded-xl border p-2 sm:p-3", isMobile && "fc-compact")}>
        {/* Toolbar: prev/next + title + "Hôm nay" on one row, then equal-width view tabs (never wraps unevenly) */}
        <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex shrink-0 rounded-lg border">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Trước"
                onClick={() => api()?.prev()}
                className="rounded-r-none"
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Sau"
                onClick={() => api()?.next()}
                className="rounded-l-none border-l"
              >
                <ChevronRight />
              </Button>
            </div>
            <h2
              className="text-primary min-w-0 flex-1 truncate text-center text-base font-semibold sm:text-lg lg:flex-none lg:text-left"
              aria-live="polite"
            >
              {nav.title}
            </h2>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
              disabled={nav.hasToday}
              onClick={() => api()?.today()}
            >
              Hôm nay
            </Button>
          </div>
          <div role="tablist" aria-label="Chế độ xem" className="bg-muted grid grid-cols-4 gap-1 rounded-lg p-1">
            {views.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={nav.view === key}
                onClick={() => api()?.changeView(key)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors sm:text-sm",
                  nav.view === key ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <FullCalendar
          ref={calendarRef}
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin]}
          locale={viLocale}
          firstDay={1}
          initialView={isMobile ? "listWeek" : "timeGridWeek"}
          headerToolbar={false}
          datesSet={(arg) => {
            const now = Date.now();
            setNav({
              title: arg.view.title,
              view: arg.view.type,
              hasToday: arg.view.currentStart.getTime() <= now && now < arg.view.currentEnd.getTime(),
            });
          }}
          navLinks // tap a day number / header → that day
          height="auto"
          slotMinTime="07:00:00"
          slotMaxTime="23:00:00"
          allDaySlot // "Hạn: …" registration markers from the Bảng tin
          allDayText="Hạn"
          nowIndicator
          eventTimeFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
          slotLabelFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
          // Readability: overlapping events sit side by side, short events still show 2 lines,
          // month cells show at most 3 events (+N opens the rest); phones show every event as a dot.
          slotEventOverlap={false}
          eventMinHeight={40}
          views={{
            dayGridMonth: { eventDisplay: "block", dayMaxEvents: isMobile ? false : 3 },

            timeGrid3Day: {
              type: "timeGrid",
              duration: { days: 3 },
            },
            timeGridDay: { dayHeaderFormat: { weekday: "long", day: "numeric", month: "numeric" } },
          }}
          dayHeaderContent={(arg) => {
            if (arg.view.type === "timeGridWeek" || arg.view.type === "timeGrid3Day")
              return `${WEEKDAY[arg.date.getDay()]} ${arg.date.getDate()}/${arg.date.getMonth() + 1}`;
            if (arg.view.type === "dayGridMonth" && isMobile) return WEEKDAY[arg.date.getDay()];
            return arg.text;
          }}
          moreLinkContent={(arg) => `+${arg.num} lịch`}
          eventContent={(arg) => <EventBody arg={arg} compact={isMobile} />}
          eventDidMount={(info) => {
            // Native tooltip with everything, in case a very small box still clips text.
            const extras = info.event.extendedProps as EventExtras;
            const { people, where } = details(extras);
            info.el.title = [info.timeText, info.event.title, extras.typeLabel, where, people, extras.noteText]
              .filter(Boolean)
              .join("\n");
          }}
          noEventsContent="Không có sự kiện nào trong khoảng này."
          events={fetchEvents}
          loading={setLoading}
          eventsSet={(events) => setCount(events.length)}
          eventClick={(info) => {
            info.jsEvent.preventDefault();
            if (info.event.url) router.push(info.event.url);
          }}
        />
      </div>
    </div>
  );
}
