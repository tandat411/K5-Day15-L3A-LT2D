import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ImportLink } from "@/components/import-link";
import { buttonVariants } from "@/components/ui/button";
import { assignableUsers, filterOptions } from "@/lib/events";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { CalendarShell } from "./calendar-shell";

export const metadata: Metadata = { title: "Lịch" };

export default async function CalendarPage() {
  const user = await requireUser();
  const options = await filterOptions();
  const people = can(user.roles, "user:read")
    ? (await assignableUsers()).map((p) => ({ id: p.id, name: p.name }))
    : undefined;
  const canCreate = can(user.roles, "event:create");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-primary text-2xl font-semibold">Lịch</h1>
          <p className="text-muted-foreground text-sm">Chỉ hiện những sự kiện bạn được phép xem.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can(user.roles, "csv:import") && <ImportLink />}
          {canCreate && (
            <Link href="/calendar/events/new" className={buttonVariants()}>
              <Plus /> Tạo sự kiện
            </Link>
          )}
        </div>
      </div>
      <CalendarShell {...options} people={people} />
    </div>
  );
}
