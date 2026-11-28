import type { Metadata } from "next";
import { defaultSlot, toVnLocalInput } from "@/lib/datetime";
import { cohortOptions, staffDirectory } from "@/lib/cohorts";
import { filterOptions } from "@/lib/events";
import { requirePagePermission } from "@/lib/session";
import { WorkshopForm } from "../workshop-form";

export const metadata: Metadata = { title: "Tạo workshop" };

export default async function NewWorkshopPage() {
  await requirePagePermission("workshop:manage");
  const [options, people, audience] = await Promise.all([filterOptions(), staffDirectory(), cohortOptions()]);
  const { start, end } = defaultSlot(7, 90);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Tạo workshop</h1>
        <p className="text-muted-foreground text-sm">
          Workshop mở cho một hoặc nhiều khoá (không theo lớp), thường online, do coach / mentor cụ thể phụ trách.
        </p>
      </div>
      <div>
        <WorkshopForm
          defaults={{
            title: "",
            summary: "",
            description: "",
            startsAt: toVnLocalInput(start),
            endsAt: toVnLocalInput(end),
            locationId: "",
            onlineUrl: "",
            visibility: "internal",
            assigneeIds: [],
            cohorts: [],
            levels: [],
            capacity: "40",
            registrationOpen: true,
            registrationDeadline: "",
            hasCover: false,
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
