import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { toVnLocalInput } from "@/lib/datetime";
import { cohortOptions, staffDirectory } from "@/lib/cohorts";
import { filterOptions } from "@/lib/events";
import { requirePagePermission } from "@/lib/session";
import { getWorkshop } from "@/lib/workshops";
import { WorkshopForm } from "../../workshop-form";
import { CrumbLabel } from "@/components/breadcrumbs";

export const metadata: Metadata = { title: "Sửa workshop" };

export default async function EditWorkshopPage({ params }: PageProps<"/workshops/[id]/edit">) {
  const user = await requirePagePermission("workshop:manage");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const [w, options, people, audience] = await Promise.all([
    getWorkshop(user, id),
    filterOptions(),
    staffDirectory(),
    cohortOptions(),
  ]);
  if (!w) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <CrumbLabel segment={id} label={w.title} />
      <h1 className="text-primary text-2xl font-semibold">Sửa workshop</h1>
      <div>
        <WorkshopForm
          defaults={{
            id: w.id,
            title: w.title,
            summary: w.summary ?? "",
            description: w.description ?? "",
            startsAt: toVnLocalInput(w.startsAt),
            endsAt: toVnLocalInput(w.endsAt),
            locationId: w.locationId ?? "",
            onlineUrl: w.onlineUrl ?? "",
            visibility: w.visibility ?? "public",
            assigneeIds: w.owners.map((o) => o.userId),
            cohorts: w.cohorts,
            levels: w.levels,
            capacity: w.capacity?.toString() ?? "",
            registrationOpen: w.registrationOpen,
            registrationDeadline: w.registrationDeadline ? toVnLocalInput(w.registrationDeadline) : "",
            hasCover: !!w.coverFileId,
          }}
          locations={options.locations}
          people={people}
          cohortOptions={audience.cohorts}
          levelOptions={audience.levels}
        />
      </div>
    </div>
  );
}
