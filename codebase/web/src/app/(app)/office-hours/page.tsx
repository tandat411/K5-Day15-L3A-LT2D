import type { Metadata } from "next";
import { EventList } from "@/components/event-list";
import { listUpcoming } from "@/lib/events";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Office hour" };

export default async function OfficeHoursPage() {
  const user = await requireUser();
  const items = await listUpcoming(user, "office_hour", { days: 30, onlyMine: false });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Office hour</h1>
        <p className="text-muted-foreground text-sm">Các buổi office hour bạn được xem trong 30 ngày tới.</p>
      </div>
      <EventList events={items} empty="Chưa có office hour nào trong 30 ngày tới." />
    </div>
  );
}
