import type { Metadata } from "next";
import { defaultSlot, toVnLocalInput } from "@/lib/datetime";
import { cohortOptions, staffDirectory } from "@/lib/cohorts";
import { EVENT_TYPE_KEYS } from "@/lib/event-schemas";
import { filterOptions } from "@/lib/events";
import { requirePagePermission } from "@/lib/session";
import { EventForm } from "../../event-form";

export const metadata: Metadata = { title: "Tạo sự kiện" };

// ?type=mentor_duty|office_hour… preselects the type (e.g. "Tạo ca trực" on the Mentor duty page).
export default async function NewEventPage({ searchParams }: PageProps<"/calendar/events/new">) {
  await requirePagePermission("event:create");
  const wanted = (await searchParams).type;
  const typeKey = EVENT_TYPE_KEYS.find((k) => k === wanted) ?? "class";
  const [options, people, audience] = await Promise.all([filterOptions(), staffDirectory(), cohortOptions()]);

  const { start, end } = defaultSlot(0, 60); // next full hour, 1 hour long

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="text-primary text-2xl font-semibold">Tạo sự kiện</h1>
      <div>
        <EventForm
          defaults={{
            typeKey,
            title: "",
            description: "",
            startsAt: toVnLocalInput(start),
            endsAt: toVnLocalInput(end),
            courseId: "",
            locationId: "",
            onlineUrl: "",
            visibility: typeKey === "class" ? "assigned" : "internal",
            assigneeIds: [],
            cohorts: [],
            levels: [],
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
