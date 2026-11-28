import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { toVnLocalInput } from "@/lib/datetime";
import { cohortOptions, staffDirectory } from "@/lib/cohorts";
import { filterOptions, getEvent } from "@/lib/events";
import { requirePagePermission } from "@/lib/session";
import { EventForm } from "../../../event-form";
import { CrumbLabel } from "@/components/breadcrumbs";

export const metadata: Metadata = { title: "Sửa sự kiện" };

export default async function EditEventPage({ params }: PageProps<"/calendar/events/[id]/edit">) {
  const user = await requirePagePermission("event:update");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const [event, options, people, audience] = await Promise.all([
    getEvent(user, id),
    filterOptions(),
    staffDirectory(),
    cohortOptions(),
  ]);
  if (!event) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <CrumbLabel segment={id} label={event.title} />
      <h1 className="text-primary text-2xl font-semibold">Sửa sự kiện</h1>
      <div>
        <EventForm
          defaults={{
            id: event.id,
            typeKey: event.typeKey,
            title: event.title,
            description: event.description ?? "",
            startsAt: toVnLocalInput(event.startsAt),
            endsAt: toVnLocalInput(event.endsAt),
            courseId: event.courseId ?? "",
            locationId: event.locationId ?? "",
            onlineUrl: event.onlineUrl ?? "",
            visibility: event.visibility,
            assigneeIds: event.assignees.map((a) => a.userId),
            cohorts: event.cohorts,
            levels: event.levels,
            signupSlots: event.signupSlots,
          }}
          types={options.types}
          courses={options.courses}
          locations={options.locations}
          people={people}
          cohortOptions={audience.cohorts}
          levelOptions={audience.levels}
        />
      </div>
    </div>
  );
}
