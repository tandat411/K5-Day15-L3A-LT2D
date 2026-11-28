import { db } from "@/lib/db";
import { eventCsvRow, parseEventCsv } from "@/lib/csv";
import { readStoredText } from "@/lib/storage";

const typeNames: Record<string, string> = { class: "Lớp học", teaching: "Lịch dạy", mentor_duty: "Duty / ca trực", workshop: "Workshop", office_hour: "Office hour" };
const colors: Record<string, string> = { class: "#35426e", teaching: "#695185", mentor_duty: "#58708a", workshop: "#94641b", office_hour: "#27614a" };

export async function runCsvImport(importId: string) {
  const run = await db.csvImport.findUnique({ where: { id: importId } });
  if (!run?.storageKey) throw new Error("Không tìm thấy file gốc của lượt nhập.");
  if (!["queued", "processing"].includes(run.status)) throw new Error("Lượt nhập không ở trạng thái chờ xử lý.");
  await db.csvImport.update({ where: { id: importId }, data: { status: "processing" } });
  const parsed = parseEventCsv(await readStoredText(run.storageKey));
  let imported = 0;
  const errors: { rowNumber: number; field: string; message: string }[] = [];
  for (const row of parsed.rows) {
    const result = eventCsvRow.safeParse(row.data);
    if (!result.success || row.error) { errors.push({ rowNumber: row.rowNumber, field: "", message: row.error ?? "Dữ liệu dòng không hợp lệ." }); continue; }
    const item = result.data;
    if (new Date(item.ends_at) <= new Date(item.starts_at)) { errors.push({ rowNumber: row.rowNumber, field: "ends_at", message: "ends_at phải sau starts_at." }); continue; }
    try {
      const assignee = item.assignee_email ? await db.user.findUnique({ where: { email: item.assignee_email } }) : null;
      if (item.assignee_email && !assignee) throw new Error(`Không tìm thấy người dùng ${item.assignee_email}.`);
      const type = await db.eventType.upsert({ where: { key: item.type }, create: { key: item.type, name: typeNames[item.type], color: colors[item.type] }, update: {} });
      const location = item.location ? await db.location.upsert({ where: { name_building: { name: item.location, building: "" } }, create: { name: item.location, building: "" }, update: {} }) : null;
      const course = item.course_code ? await db.course.findUnique({ where: { code: item.course_code } }) : null;
      if (item.course_code && !course) throw new Error(`Không tìm thấy khóa học ${item.course_code}.`);
      const externalId = `${run.id}:${row.rowNumber}`;
      await db.event.upsert({ where: { source_externalId: { source: "csv", externalId } }, create: { title: item.title, typeId: type.id, startsAt: new Date(item.starts_at), endsAt: new Date(item.ends_at), timezone: item.timezone, locationId: location?.id, courseId: course?.id, visibility: item.visibility, source: "csv", externalId, assignees: assignee ? { create: [{ userId: assignee.id }] } : undefined }, update: {} });
      imported++;
    } catch (error) { errors.push({ rowNumber: row.rowNumber, field: "", message: error instanceof Error ? error.message : "Không thể nhập dòng này." }); }
  }
  await db.$transaction([
    db.csvImportError.deleteMany({ where: { importId } }),
    db.csvImportError.createMany({ data: errors.map((error) => ({ importId, rowNumber: error.rowNumber, field: error.field, message: error.message, rowData: {} })) }),
    db.csvImport.update({ where: { id: importId }, data: { status: errors.length ? "completed_with_errors" : "completed", successRows: imported, errorRows: errors.length } }),
    db.auditLog.create({ data: { actorId: run.uploadedById, action: "csv.import", entityType: "csv_import", entityId: importId, metadata: { imported, errors: errors.length } } }),
  ]);
  return { imported, errors: errors.length };
}
