import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatVnDay, formatVnRange } from "@/lib/datetime";
import type { EventListItem } from "@/lib/events";

// Upcoming events grouped by day (Vietnam time). Used by the duty and office-hour pages.
// `from` is passed on to the detail page so its breadcrumb shows where the person came from.
// `people` (event id → names) adds who is on duty under the time.
export function EventList({
  events,
  empty,
  from,
  people,
}: {
  events: EventListItem[];
  empty: string;
  from?: string;
  people?: Map<string, string[]>;
}) {
  if (events.length === 0) {
    return <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">{empty}</p>;
  }
  const groups = new Map<string, EventListItem[]>();
  for (const e of events) {
    const day = formatVnDay(e.startsAt);
    groups.set(day, [...(groups.get(day) ?? []), e]);
  }
  return (
    <div className="space-y-4">
      {[...groups.entries()].map(([day, items]) => (
        <section key={day}>
          <h2 className="text-muted-foreground mb-2 text-sm font-medium capitalize">{day}</h2>
          <ul className="bg-card divide-y rounded-xl border">
            {items.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/calendar/events/${e.id}${from ? `?from=${from}` : ""}`}
                  className="hover:bg-muted flex items-center gap-3 px-4 py-3"
                >
                  <span className="h-10 w-1 shrink-0 rounded-full" style={{ background: e.color }} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{e.title}</span>
                    <span className="text-muted-foreground block text-xs">
                      {formatVnRange(e.startsAt, e.endsAt).split(" · ")[1]}
                      {e.locationCode ? ` · ${e.locationCode}` : e.onlineUrl ? " · online" : ""}
                      {e.courseCode ? ` · ${e.courseCode}` : ""}
                    </span>
                    {people?.get(e.id)?.length ? (
                      <span className="block truncate text-xs font-medium">{people.get(e.id)!.join(", ")}</span>
                    ) : null}
                  </span>
                  <ChevronRight className="text-muted-foreground size-4" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
