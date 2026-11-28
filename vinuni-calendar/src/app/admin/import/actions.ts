"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { eventCsvRow, parseEventCsv } from "@/lib/csv";
import { storeUpload, readStoredText } from "@/lib/storage";
import { z } from "zod";

export type PreviewResult = { importId?: string; total: number; valid: number; invalid: number; errors: { rowNumber: number; message: string }[]; message?: string };

export async function previewCsv(formData: FormData): Promise<PreviewResult> {
  const user = await requireRole("staff");
  const file = formData.get("file");
  if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".csv") || file.size > 5_000_000) return { total: 0, valid: 0, invalid: 0, errors: [], message: "Chọn một file CSV tối đa 5 MB." };
  const raw = await file.text();
  if (raw.includes("\u0000")) return { total: 0, valid: 0, invalid: 0, errors: [], message: "File không phải CSV văn bản UTF-8 hợp lệ." };
  const parsed = parseEventCsv(raw);
  if (parsed.rows.length > 1000) return { total: parsed.rows.length, valid: 0, invalid: parsed.rows.length, errors: [], message: "Tối đa 1.000 dòng mỗi lần nhập." };
  const saved = await storeUpload(file, "imports");
  const importRun = await db.csvImport.create({ data: { uploadedById: user.id, template: "events", originalName: file.name, storageKey: saved.key, totalRows: parsed.rows.length, status: "preview" } });
  const errors = parsed.rows.filter((row) => row.error).map((row) => ({ rowNumber: row.rowNumber, message: row.error! }));
  if (parsed.fields.length === 0) errors.push({ rowNumber: 1, message: "Không tìm thấy dòng tiêu đề." });
  await db.csvImportError.createMany({ data: errors.map((error) => ({ importId: importRun.id, rowNumber: error.rowNumber, message: error.message, rowData: {} })) });
  await db.auditLog.create({ data: { actorId: user.id, action: "csv.preview", entityType: "csv_import", entityId: importRun.id, metadata: { rows: parsed.rows.length, errors: errors.length } } });
  return { importId: importRun.id, total: parsed.rows.length, valid: parsed.rows.length - errors.length, invalid: errors.length, errors: errors.slice(0, 12) };
}

export async function commitCsv(importId: string) {
  const user = await requireRole("staff");
  const id = z.string().uuid().safeParse(importId);
  if (!id.success) return { ok: false, message: "Lượt nhập không hợp lệ." };
  const run = await db.csvImport.findUnique({ where: { id: importId } });
  if (!run || run.uploadedById !== user.id && !user.roles.includes("admin") || !run.storageKey) return { ok: false, message: "Không tìm thấy lượt nhập hoặc bạn không có quyền." };
  if (run.status !== "preview") return { ok: false, message: "Lượt nhập này đã được xử lý." };
  if (run.totalRows > 200) {
    await db.$transaction([
      db.csvImport.update({ where: { id: importId }, data: { status: "queued" } }),
      db.syncJob.create({ data: { kind: "csv_import", status: "queued", payload: { importId } } }),
    ]);
    revalidatePath("/admin/import");
    return { ok: true, message: `Đã đưa ${run.totalRows} dòng vào hàng đợi. Tiến độ sẽ hiển thị trong lịch sử nhập.` };
  }
  const parsed = parseEventCsv(await readStoredText(run.storageKey));
  const colors: Record<string, string> = { class: "#35426e", teaching: "#695185", mentor_duty: "#58708a", workshop: "#94641b", office_hour: "#27614a" };
  let imported = 0;
  const rowErrors: { rowNumber: number; message: string }[] = [];
  for (const row of parsed.rows) {
    const result = eventCsvRow.safeParse(row.data);
    if (!result.success || row.error) { rowErrors.push({ rowNumber: row.rowNumber, message: row.error ?? "Dữ liệu dòng không hợp lệ." }); continue; }
    const item = result.data;
    if (new Date(item.ends_at) <= new Date(item.starts_at)) { rowErrors.push({ rowNumber: row.rowNumber, message: "ends_at phải sau starts_at." }); continue; }
    try {
      const assignee = item.assignee_email ? await db.user.findUnique({ where: { email: item.assignee_email } }) : null;
      if (item.assignee_email && !assignee) throw new Error(`Không tìm thấy người dùng ${item.assignee_email}.`);
      const type = await db.eventType.upsert({ where: { key: item.type }, create: { key: item.type, name: item.type.replace("_", " "), color: colors[item.type] }, update: {} });
      const location = item.location ? await db.location.upsert({ where: { name_building: { name: item.location, building: "" } }, create: { name: item.location, building: "" }, update: {} }) : null;
      const course = item.course_code ? await db.course.findUnique({ where: { code: item.course_code } }) : null;
      if (item.course_code && !course) throw new Error(`Không tìm thấy khóa học ${item.course_code}.`);
      const externalId = `${run.id}:${row.rowNumber}`;
      await db.event.upsert({ where: { source_externalId: { source: "csv", externalId } }, create: { title: item.title, typeId: type.id, startsAt: new Date(item.starts_at), endsAt: new Date(item.ends_at), timezone: item.timezone, locationId: location?.id, courseId: course?.id, visibility: item.visibility, source: "csv", externalId, assignees: assignee ? { create: [{ userId: assignee.id }] } : undefined }, update: {} });
      imported++;
    } catch (error) { rowErrors.push({ rowNumber: row.rowNumber, message: error instanceof Error ? error.message : "Không thể nhập dòng này." }); }
  }
  await db.$transaction([
    db.csvImportError.deleteMany({ where: { importId } }),
    db.csvImportError.createMany({ data: rowErrors.map((error) => ({ importId, rowNumber: error.rowNumber, message: error.message, rowData: {} })) }),
    db.csvImport.update({ where: { id: importId }, data: { status: rowErrors.length ? "completed_with_errors" : "completed", successRows: imported, errorRows: rowErrors.length } }),
    db.auditLog.create({ data: { actorId: user.id, action: "csv.import", entityType: "csv_import", entityId: importId, metadata: { imported, errors: rowErrors.length } } }),
  ]);
  revalidatePath("/dashboard"); revalidatePath("/admin/import");
  return { ok: true, message: `Đã nhập ${imported} dòng${rowErrors.length ? `, ${rowErrors.length} dòng lỗi được giữ trong báo cáo.` : "."}` };
}
