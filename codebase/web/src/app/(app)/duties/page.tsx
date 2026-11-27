import type { Metadata } from "next";
import { EventList } from "@/components/event-list";
import { listUpcoming } from "@/lib/events";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Mentor duty" };

// Mentor / lab coach: own duties. Admin / staff: every duty (they can see all).
export default async function DutiesPage() {
  const user = await requireUser();
  const seesAll = user.roles.includes("admin") || user.roles.includes("staff");
  const duties = await listUpcoming(user, "mentor_duty", { days: 30, onlyMine: !seesAll });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Mentor duty</h1>
        <p className="text-muted-foreground text-sm">
          {seesAll ? "Mọi ca trực trong 30 ngày tới." : "Ca trực được phân cho bạn trong 30 ngày tới."}
        </p>
      </div>
      <EventList events={duties} empty="Bạn chưa có ca trực nào trong 30 ngày tới." />
    </div>
  );
}
