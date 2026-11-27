import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatVnDay, formatVnRange } from "@/lib/datetime";
import type { EventListItem } from "@/lib/events";

// Upcoming events grouped by day (Vietnam time). Used by the duty and office-hour pages.
export function EventList({ events, empty }: { events: EventListItem[]; empty: string }) {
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
                <Link href={`/calendar/events/${e.id}`} className="hover:bg-muted flex items-center gap-3 px-4 py-3">
                  <span className="h-10 w-1 shrink-0 rounded-full" style={{ background: e.color }} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{e.title}</span>
                    <span className="text-muted-foreground block text-xs">
                      {formatVnRange(e.startsAt, e.endsAt).split(" · ")[1]}
                      {e.locationCode ? ` · ${e.locationCode}` : e.onlineUrl ? " · online" : ""}
                      {e.courseCode ? ` · ${e.courseCode}` : ""}
                    </span>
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
