import type { Metadata } from "next";
import { defaultSlot, toVnLocalInput } from "@/lib/datetime";
import { assignableUsers, filterOptions } from "@/lib/events";
import { requirePagePermission } from "@/lib/session";
import { EventForm } from "../../event-form";

export const metadata: Metadata = { title: "Tạo sự kiện" };

export default async function NewEventPage() {
  await requirePagePermission("event:create");
  const [options, people] = await Promise.all([filterOptions(), assignableUsers()]);

  const { start, end } = defaultSlot(0, 60); // next full hour, 1 hour long

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-primary text-2xl font-semibold">Tạo sự kiện</h1>
      <div className="bg-card rounded-xl border p-4">
        <EventForm
          defaults={{
            typeKey: "class",
            title: "",
            description: "",
            startsAt: toVnLocalInput(start),
            endsAt: toVnLocalInput(end),
            courseId: "",
            locationId: "",
            onlineUrl: "",
            visibility: "assigned",
            assigneeIds: [],
          }}
          types={options.types}
          courses={options.courses}
          locations={options.locations}
          people={people}
        />
      </div>
    </div>
  );
}
