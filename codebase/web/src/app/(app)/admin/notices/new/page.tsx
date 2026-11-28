import type { Metadata } from "next";
import { toVnLocalInput, vnNow } from "@/lib/datetime";
import { requirePagePermission } from "@/lib/session";
import { NoticeForm } from "../notice-form";
import { audienceOptions } from "../options";

export const metadata: Metadata = { title: "Soạn thông báo" };

export default async function NewNoticePage() {
  await requirePagePermission("announcement:manage");
  const { now } = vnNow();
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-primary text-2xl font-semibold">Soạn thông báo</h1>
      <NoticeForm
        options={await audienceOptions()}
        defaults={{
          title: "",
          body: "",
          kind: "registration",
          importance: "normal",
          linkUrl: "",
          startsAt: toVnLocalInput(now),
          endsAt: toVnLocalInput(new Date(now.getTime() + 7 * 86_400_000)),
          pinned: false,
          push: true,
          audience: { cohorts: [], levels: [], courseIds: [], roles: [] },
        }}
      />
    </div>
  );
}
