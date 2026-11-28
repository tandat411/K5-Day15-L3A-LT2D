import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck, Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EventList } from "@/components/event-list";
import { ImportLink } from "@/components/import-link";
import { calendarDetails, listUpcoming } from "@/lib/events";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Mentor duty" };

// Who is on mentor duty, and when (next 14 days) — for students looking for help and for the team.
// A mentor's own shifts (accept, sign up) stay in "Việc của tôi". Lab coaches don't get this page in
// the sidebar: their shifts are personal.
export default async function DutiesPage() {
  const user = await requireUser();
  const items = await listUpcoming(user, "mentor_duty", { days: 14, onlyMine: false });
  const { people } = await calendarDetails(items.map((e) => e.id));
  const worker = user.roles.some((r) => ["mentor", "lab_coach", "staff", "lecturer"].includes(r));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-primary text-2xl font-semibold">Mentor duty</h1>
          <p className="text-muted-foreground text-sm">Lịch trực mentor 14 ngày tới — ai trực, ở đâu.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {worker && (
            <Link href="/viec" className={buttonVariants({ variant: "outline" })}>
              <ClipboardCheck /> Ca của tôi
            </Link>
          )}
          {can(user.roles, "csv:import") && <ImportLink template="mentor_duty" label="Nhập mentor duty" />}
          {can(user.roles, "event:create") && (
            <Link href="/calendar/events/new?type=mentor_duty" className={buttonVariants()}>
              <Plus /> Tạo ca trực
            </Link>
          )}
        </div>
      </div>
      <EventList from="duties" events={items} people={people} empty="Chưa có ca trực nào trong 14 ngày tới." />
    </div>
  );
}
