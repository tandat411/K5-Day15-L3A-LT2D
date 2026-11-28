import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { EventList } from "@/components/event-list";
import { buttonVariants } from "@/components/ui/button";
import { ImportLink } from "@/components/import-link";
import { listUpcoming } from "@/lib/events";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Office hour" };

export default async function OfficeHoursPage() {
  const user = await requireUser();
  const items = await listUpcoming(user, "office_hour", { days: 30, onlyMine: false });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-primary text-2xl font-semibold">Office hour</h1>
          <p className="text-muted-foreground text-sm">Các buổi office hour bạn được xem trong 30 ngày tới.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can(user.roles, "csv:import") && <ImportLink template="office_hour" label="Nhập office hour" />}
          {can(user.roles, "event:create") && (
            <Link href="/calendar/events/new?type=office_hour" className={buttonVariants()}>
              <Plus /> Tạo office hour
            </Link>
          )}
        </div>
      </div>
      <EventList from="office-hours" events={items} empty="Chưa có office hour nào trong 30 ngày tới." />
    </div>
  );
}
