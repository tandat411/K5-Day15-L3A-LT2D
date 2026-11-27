"use server";
// CSV import: upload → (mapping + preview) → commit. Admin only (csv:import).
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import Papa from "papaparse";
import { readSheet } from "read-excel-file/node";
import {
  autoMap,
  CSV_TEMPLATES,
  decodeCsv,
  FIELDS,
  isUserTemplate,
  parseCsv,
  type CsvTemplate,
  type Mapping,
} from "@/lib/csv-import";
import { INLINE_IMPORT_MAX_ROWS, loadImport, runImport, savePreview } from "@/lib/csv-import-run";
import { can } from "@/lib/permissions";
import { saveCsvUpload } from "@/lib/files";
import { enqueue, QUEUES } from "@/lib/queue";
import { ForbiddenError, requirePermission } from "@/lib/session";

export type ImportResult = { ok: boolean; message: string };

async function admin(): Promise<{ id: string; roles: string[] } | ImportResult> {
  try {
    return await requirePermission("csv:import");
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, message: error.message };
    throw error;
  }
}

// Creating accounts is more than importing a schedule: the account template also needs role:assign.
function templateAllowed(user: { roles: string[] }, template: CsvTemplate): ImportResult | null {
  if (isUserTemplate(template) && !can(user.roles as never, "role:assign"))
    return { ok: false, message: "Chỉ admin được nhập tài khoản" };
  return null;
}
async function importAllowed(user: { roles: string[] }, importId: string): Promise<ImportResult | null> {
  const loaded = await loadImport(importId);
  if (!loaded) return { ok: false, message: "Không tìm thấy lượt import" };
  return templateAllowed(user, loaded.imp.template);
}

// Excel (.xlsx) is converted to UTF-8 CSV on upload, so every later step (mapping, preview,
// background import, error report) is the same single CSV pipeline.
async function toCsvBytes(file: File): Promise<{ ok: true; bytes: Uint8Array } | ImportResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (/\.csv$/i.test(file.name)) return { ok: true, bytes };
  if (!/\.xlsx$/i.test(file.name) || bytes[0] !== 0x50 || bytes[1] !== 0x4b)
    return { ok: false, message: "Chỉ nhận file .csv hoặc .xlsx" };
  try {
    const sheet = await readSheet(Buffer.from(bytes));
    const table = sheet.map((r) =>
      r.map((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v == null ? "" : String(v))),
    );
    return { ok: true, bytes: new TextEncoder().encode(Papa.unparse(table)) };
  } catch {
    return { ok: false, message: "Không đọc được file Excel. Lưu lại dạng .xlsx rồi thử lại." };
  }
}

export async function uploadCsv(_prev: ImportResult | null, formData: FormData): Promise<ImportResult> {
  const user = await admin();
  if ("ok" in user) return user;
  const template = z.enum(CSV_TEMPLATES).safeParse(formData.get("template"));
  if (!template.success) return { ok: false, message: "Chọn loại dữ liệu (mẫu)" };
  const denied = templateAllowed(user, template.data);
  if (denied) return denied;
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Chưa chọn file" };

  const converted = await toCsvBytes(file);
  if (!("bytes" in converted)) return converted;
  const bytes = converted.bytes;
  const decoded = decodeCsv(bytes);
  if (!decoded.ok) return decoded;
  const { headers, rows } = parseCsv(decoded.text);
  if (headers.length === 0 || rows.length === 0) return { ok: false, message: "File không có dòng dữ liệu nào" };

  const saved = await saveCsvUpload(bytes, file.name, user.id);
  if (!saved.ok) return saved;
  const [imp] = await db
    .insert(schema.csvImports)
    .values({
      template: template.data,
      fileId: saved.file.id,
      uploadedBy: user.id,
      status: "uploaded",
      columnMapping: autoMap(headers, template.data),
      totalRows: rows.length,
    })
    .returning({ id: schema.csvImports.id });
  await writeAudit({
    actorUserId: user.id,
    action: "csv.upload",
    entityType: "csv_import",
    entityId: imp.id,
    metadata: { rows: rows.length },
  });
  revalidatePath("/admin/import");
  redirect(`/admin/import/${imp.id}`);
}

export async function previewCsv(_prev: ImportResult | null, formData: FormData): Promise<ImportResult> {
  const user = await admin();
  if ("ok" in user) return user;
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return { ok: false, message: "Lượt import không hợp lệ" };
  const denied = await importAllowed(user, id.data);
  if (denied) return denied;

  const mapping: Mapping = {};
  for (const f of FIELDS) {
    const header = formData.get(`map_${f}`);
    if (typeof header === "string" && header) mapping[f] = header;
  }
  const result = await savePreview(id.data, mapping);
  if (!result.ok) return result;
  revalidatePath(`/admin/import/${id.data}`);
  if (result.missing.length) return { ok: false, message: `Còn thiếu cột bắt buộc: ${result.missing.join(", ")}` };
  const good = isUserTemplate(result.template)
    ? `${result.users.length} tài khoản mới`
    : `${result.valid.length} dòng hợp lệ`;
  return { ok: true, message: `${good} · ${result.errors.length} lỗi` };
}

export async function commitCsv(_prev: ImportResult | null, formData: FormData): Promise<ImportResult> {
  const user = await admin();
  if ("ok" in user) return user;
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return { ok: false, message: "Lượt import không hợp lệ" };
  const denied = await importAllowed(user, id.data);
  if (denied) return denied;

  // Only a previewed import can be committed, and only once at a time.
  const [imp] = await db
    .update(schema.csvImports)
    .set({ status: "importing" })
    .where(
      and(eq(schema.csvImports.id, id.data), inArray(schema.csvImports.status, ["previewed", "completed", "failed"])),
    )
    .returning();
  if (!imp) return { ok: false, message: "Hãy xem trước (bước 3) trước khi nhập, hoặc lượt này đang chạy" };

  if (imp.totalRows <= INLINE_IMPORT_MAX_ROWS) {
    try {
      await runImport(id.data, user.id);
    } catch {
      revalidatePath(`/admin/import/${id.data}`);
      return { ok: false, message: "Import thất bại, xem lỗi bên dưới" };
    }
    revalidatePath(`/admin/import/${id.data}`);
    revalidatePath(isUserTemplate(imp.template) ? "/admin/users" : "/calendar");
    return { ok: true, message: "Đã nhập xong" };
  }
  await enqueue(QUEUES.csvImport, { importId: id.data, actorUserId: user.id });
  revalidatePath(`/admin/import/${id.data}`);
  return { ok: true, message: `File có ${imp.totalRows} dòng: đang nhập ở chế độ nền (worker)` };
}
