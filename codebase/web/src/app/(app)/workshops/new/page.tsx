import type { Metadata } from "next";
import { defaultSlot, toVnLocalInput } from "@/lib/datetime";
import { assignableUsers, filterOptions } from "@/lib/events";
import { requirePagePermission } from "@/lib/session";
import { WorkshopForm } from "../workshop-form";

export const metadata: Metadata = { title: "Tạo workshop" };

export default async function NewWorkshopPage() {
  await requirePagePermission("workshop:manage");
  const [options, people] = await Promise.all([filterOptions(), assignableUsers()]);
  const { start, end } = defaultSlot(7, 90);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-primary text-2xl font-semibold">Tạo workshop</h1>
      <div className="bg-card rounded-xl border p-4">
        <WorkshopForm
          defaults={{
            title: "",
            summary: "",
            description: "",
            startsAt: toVnLocalInput(start),
            endsAt: toVnLocalInput(end),
            locationId: "",
            onlineUrl: "",
            visibility: "public",
            assigneeIds: [],
            capacity: "40",
            registrationOpen: true,
            registrationDeadline: "",
            hasCover: false,
          }}
          locations={options.locations}
          people={people}
        />
      </div>
    </div>
  );
}
