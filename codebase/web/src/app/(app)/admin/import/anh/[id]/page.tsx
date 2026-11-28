import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { CrumbLabel } from "@/components/breadcrumbs";
import { db, schema } from "@/db";
import { cohortOptions, cohortsDirectoryForImage } from "@/lib/cohorts";
import { IMPORT_STATUS_LABEL, TEMPLATE_SPEC } from "@/lib/csv-import";
import { formatVnDateTime } from "@/lib/datetime";
import { requirePagePermission } from "@/lib/session";
import { ImageTableEditor } from "./image-table";

export const metadata: Metadata = { title: "Bảng đọc từ ảnh" };

// The table the AI read from a schedule image, next to the image: fix it, then turn it into import drafts.
export default async function ImageDraftPage({ params }: PageProps<"/admin/import/anh/[id]">) {
  await requirePagePermission("csv:import");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const [draft] = await db.select().from(schema.imageDrafts).where(eq(schema.imageDrafts.id, id));
  if (!draft) notFound();

  const [{ cohorts }, courses, directory, made] = await Promise.all([
    cohortOptions(),
    db
      .select({ code: schema.courses.code, name: schema.courses.name })
      .from(schema.courses)
      .where(isNull(schema.courses.deletedAt))
      .orderBy(asc(schema.courses.code)),
    cohortsDirectoryForImage(),
    draft.importIds?.length
      ? db
          .select({
            id: schema.csvImports.id,
            template: schema.csvImports.template,
            status: schema.csvImports.status,
            total: schema.csvImports.totalRows,
          })
          .from(schema.csvImports)
          .where(inArray(schema.csvImports.id, draft.importIds))
      : Promise.resolve([]),
  ]);
  const title = `Ảnh ${formatVnDateTime(draft.createdAt)}`;

  return (
    <div className="space-y-4">
      <CrumbLabel segment={id} label={title} />
      <div>
        <h1 className="text-primary text-2xl font-semibold">Bảng đọc từ ảnh</h1>
        <p className="text-muted-foreground text-sm">
          AI đã chép ảnh thành {draft.rows.length} dòng{draft.model ? ` (${draft.model})` : ""}. So từng dòng với ảnh
          gốc, sửa ô sai, đổi loại nếu cần, rồi bấm “Tạo bản nháp nhập”. Mỗi loại (lớp học, office hour, workshop,
          mentor duty) thành một bản nháp riêng để xem trước và nhập.
        </p>
      </div>
      <ImageTableEditor
        draftId={draft.id}
        initialRows={draft.rows}
        columns={draft.columns ?? []}
        notes={draft.notes}
        imageUrl={draft.imageFileId ? `/api/files/${draft.imageFileId}` : null}
        cohortOptions={cohorts}
        courses={courses}
        directory={directory}
        made={made.map((m) => ({
          id: m.id,
          label: TEMPLATE_SPEC[m.template].label,
          status: IMPORT_STATUS_LABEL[m.status],
          count: m.total,
        }))}
      />
    </div>
  );
}
