"use server";
// The table read from a schedule image → import drafts, one per event type (lớp học, office hour,
// workshop, mentor duty). The drafts then go through the normal preview → import flow.
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { cohortCode } from "@/lib/cohort-rules";
import { cohortsDirectoryForImage } from "@/lib/cohorts";
import { autoMap, parseCsv, TEMPLATE_SPEC } from "@/lib/csv-import";
import { saveCsvUpload } from "@/lib/files";
import { draftToCsvs, IMAGE_MAX_ROWS, ROW_TYPE_LABEL, ROW_TYPES } from "@/lib/image-import";
import { ForbiddenError, requirePermission } from "@/lib/session";

export type DraftImports = { ok: true; message: string; imports: { id: string; label: string; count: number }[] };
export type DraftResult = DraftImports | { ok: false; message: string };

const text = (max: number) => z.string().trim().max(max);
const rowSchema = z.object({
  id: text(20),
  type: z.enum(ROW_TYPES),
  title: text(200),
  date: text(10),
  start: text(5),
  end: text(5),
  people: z.array(text(80)).max(6),
  room: text(20).transform((v) => v.toUpperCase()),
  link: text(300),
  course: text(20).transform((v) => v.toUpperCase()),
  note: text(300),
});
const input = z.object({
  draftId: z.string().uuid(),
  rows: z.array(rowSchema).min(1, "Bảng trống").max(IMAGE_MAX_ROWS),
  cohorts: z.array(cohortCode).max(30),
  defaultCourse: text(20).transform((v) => v.toUpperCase()),
});

export async function createImportsFromImage(payload: z.input<typeof input>): Promise<DraftResult> {
  let user: { id: string };
  try {
    user = await requirePermission("csv:import");
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, message: error.message };
    throw error;
  }
  const parsed = input.safeParse(payload);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  const { draftId, rows, cohorts, defaultCourse } = parsed.data;
  const [draft] = await db.select().from(schema.imageDrafts).where(eq(schema.imageDrafts.id, draftId));
  if (!draft) return { ok: false, message: "Không tìm thấy bảng đọc từ ảnh" };

  const directory = await cohortsDirectoryForImage();
  const csvs = draftToCsvs(rows, { cohorts, defaultCourse, directory });
  const base = `Ảnh ${draft.createdAt.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}`;
  const imports: DraftImports["imports"] = [];
  for (const c of csvs) {
    const saved = await saveCsvUpload(
      new TextEncoder().encode(c.csv),
      `${base} — ${ROW_TYPE_LABEL[c.type]} (đọc từ ảnh).csv`,
      user.id,
    );
    if (!saved.ok) return saved;
    const { headers } = parseCsv(c.csv);
    const [imp] = await db
      .insert(schema.csvImports)
      .values({
        template: c.template,
        fileId: saved.file.id,
        uploadedBy: user.id,
        status: "uploaded",
        columnMapping: autoMap(headers, c.template),
        totalRows: c.count,
      })
      .returning({ id: schema.csvImports.id });
    imports.push({ id: imp.id, label: TEMPLATE_SPEC[c.template].label, count: c.count });
  }
  await db
    .update(schema.imageDrafts)
    .set({ rows, importIds: [...(draft.importIds ?? []), ...imports.map((i) => i.id)], updatedAt: new Date() })
    .where(eq(schema.imageDrafts.id, draftId));
  await writeAudit({
    actorUserId: user.id,
    action: "image.to_imports",
    entityType: "image_draft",
    entityId: draftId,
    metadata: { rows: rows.length, imports: imports.map((i) => `${i.label}:${i.count}`) },
  });
  revalidatePath("/admin/import");
  revalidatePath(`/admin/import/anh/${draftId}`);
  return {
    ok: true,
    message: `Đã tạo ${imports.length} bản nháp nhập — mở từng bản để xem trước và bấm Nhập`,
    imports,
  };
}
