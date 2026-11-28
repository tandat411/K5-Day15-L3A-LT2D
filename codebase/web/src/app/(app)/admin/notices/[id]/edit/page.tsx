import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { toVnLocalInput } from "@/lib/datetime";
import { requirePagePermission } from "@/lib/session";
import { NoticeForm } from "../../notice-form";
import { audienceOptions } from "../../options";
import { CrumbLabel } from "@/components/breadcrumbs";

export const metadata: Metadata = { title: "Sửa thông báo" };

export default async function EditNoticePage({ params }: PageProps<"/admin/notices/[id]/edit">) {
  await requirePagePermission("announcement:manage");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const [x] = await db
    .select()
    .from(schema.notices)
    .where(and(eq(schema.notices.id, id), isNull(schema.notices.deletedAt)));
  if (!x) notFound();
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <CrumbLabel segment={x.id} label={x.title} />
      <h1 className="text-primary text-2xl font-semibold">Sửa thông báo</h1>
      <NoticeForm
        options={await audienceOptions()}
        defaults={{
          id: x.id,
          title: x.title,
          body: x.body,
          kind: x.kind,
          importance: x.importance,
          linkUrl: x.linkUrl ?? "",
          startsAt: toVnLocalInput(x.startsAt),
          endsAt: toVnLocalInput(x.endsAt),
          pinned: x.pinned,
          push: x.push,
          audience: x.audience,
        }}
      />
    </div>
  );
}
