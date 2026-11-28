"use server";
// CSV import: upload → (mapping + preview) → commit. Admin only (csv:import).
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { callModel } from "@/lib/ai";
import { aiGate, alertBudget } from "@/lib/ai-config";
import { modelFor } from "@/lib/ai-settings";
import { writeAudit } from "@/lib/audit";
import Papa from "papaparse";
import { readSheet } from "read-excel-file/node";
import {
  autoMap,
  CSV_TEMPLATES,
  decodeCsv,
  detectTemplate,
  FIELDS,
  isUserTemplate,
  parseCsv,
  type CsvTemplate,
  type Mapping,
} from "@/lib/csv-import";
import { INLINE_IMPORT_MAX_ROWS, loadImport, runImport, savePreview } from "@/lib/csv-import-run";
import { vnNow } from "@/lib/datetime";
import { env } from "@/lib/env";
import { IMAGE_MAX_BYTES, imagePrompt, readImageTable } from "@/lib/image-import";
import { detectImageType } from "@/lib/image-type";
import { can } from "@/lib/permissions";
import { saveCsvUpload, saveImageUpload } from "@/lib/files";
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
  const choice = z.enum([...CSV_TEMPLATES, "auto"]).safeParse(formData.get("template") || "auto");
  if (!choice.success) return { ok: false, message: "Chọn loại dữ liệu (mẫu)" };
  if (choice.data !== "auto") {
    const denied = templateAllowed(user, choice.data);
    if (denied) return denied;
  }
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Chưa chọn file" };

  const converted = await toCsvBytes(file);
  if (!("bytes" in converted)) return converted;
  const bytes = converted.bytes;
  const decoded = decodeCsv(bytes);
  if (!decoded.ok) return decoded;
  const { headers, rows } = parseCsv(decoded.text);
  if (headers.length === 0 || rows.length === 0) return { ok: false, message: "File không có dòng dữ liệu nào" };

  // "Tự nhận diện": pick the template whose columns the file has (accounts only for admins).
  const allowed = CSV_TEMPLATES.filter((t) => !templateAllowed(user, t));
  const template = choice.data === "auto" ? detectTemplate(headers, allowed)[0] : (choice.data as CsvTemplate);
  if (!template)
    return {
      ok: false,
      message:
        "Không nhận ra loại file từ tên cột. Chọn loại dữ liệu ở ô bên cạnh, hoặc tải file mẫu để xem cột cần có.",
    };

  const saved = await saveCsvUpload(bytes, file.name, user.id);
  if (!saved.ok) return saved;
  const [imp] = await db
    .insert(schema.csvImports)
    .values({
      template,
      fileId: saved.file.id,
      uploadedBy: user.id,
      status: "uploaded",
      columnMapping: autoMap(headers, template),
      totalRows: rows.length,
    })
    .returning({ id: schema.csvImports.id });
  await writeAudit({
    actorUserId: user.id,
    action: "csv.upload",
    entityType: "csv_import",
    entityId: imp.id,
    metadata: { rows: rows.length, template, detected: choice.data === "auto" },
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
    ? `${result.users.filter((u) => u.status === "new").length} tài khoản mới · ${result.users.filter((u) => u.status === "update").length} cập nhật`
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

// Wrong guess or wrong pick? Switch the import to another template; columns are matched again.
export async function changeImportTemplate(_prev: ImportResult | null, formData: FormData): Promise<ImportResult> {
  const user = await admin();
  if ("ok" in user) return user;
  const id = z.string().uuid().safeParse(formData.get("id"));
  const template = z.enum(CSV_TEMPLATES).safeParse(formData.get("template"));
  if (!id.success || !template.success) return { ok: false, message: "Dữ liệu không hợp lệ" };
  const denied = (await importAllowed(user, id.data)) ?? templateAllowed(user, template.data);
  if (denied) return denied;
  const done = await db
    .update(schema.csvImports)
    .set({ template: template.data, columnMapping: null, status: "uploaded", errorRows: 0, successRows: 0 })
    .where(and(eq(schema.csvImports.id, id.data), inArray(schema.csvImports.status, ["uploaded", "previewed"])))
    .returning({ id: schema.csvImports.id });
  if (!done.length) return { ok: false, message: "Lượt này đã nhập xong hoặc đang chạy" };
  revalidatePath(`/admin/import/${id.data}`);
  return { ok: true, message: "Đã đổi loại dữ liệu — kiểm tra lại cách ghép cột" };
}

// "Đọc ảnh lịch": photo / poster / screenshot → AI reads it as a table (any mix of lớp học, office hour,
// workshop, mentor duty) → saved as an image draft → the admin checks / fixes it next to the image
// (/admin/import/anh/[id]) and only then turns it into import drafts. Nothing reaches the calendar here.
export async function uploadImage(_prev: ImportResult | null, formData: FormData): Promise<ImportResult> {
  const user = await admin();
  if ("ok" in user) return user;
  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Chưa chọn ảnh" };
  if (file.size > IMAGE_MAX_BYTES) return { ok: false, message: "Ảnh lớn hơn 5 MB — chụp gọn lại hoặc giảm cỡ ảnh" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = detectImageType(bytes);
  if (!mime) return { ok: false, message: "Chỉ nhận ảnh JPG, PNG hoặc WebP" };

  const gate = await aiGate("image");
  if (!gate.ok)
    return {
      ok: false,
      message:
        gate.reason === "off"
          ? "Đọc ảnh bằng AI đang tắt (Cài đặt AI)"
          : gate.reason === "budget"
            ? "AI đã dùng hết ngân sách token tháng này (Cài đặt AI)"
            : "Chưa cấu hình AI (MODEL_API_KEY trong .env)",
    };

  const today = vnNow().dayKey;
  const { system, user: prompt } = imagePrompt(today);
  const started = Date.now();
  let reply: Awaited<ReturnType<typeof callModel>> = null;
  let table: ReturnType<typeof readImageTable> | null = null;
  let problem: string | null = null;
  // Two tries: Gemini sometimes answers 429 / 5xx for a moment, or returns text that is not the JSON asked for.
  for (let attempt = 1; attempt <= 2 && !table?.ok; attempt++) {
    try {
      reply = await callModel(system, prompt, {
        model: modelFor("image", gate.settings),
        image: { mime, base64: Buffer.from(bytes).toString("base64") },
      });
      table = reply ? readImageTable(reply.text, today) : null;
      problem = table && !table.ok ? table.message : null;
    } catch (error) {
      problem = error instanceof Error ? error.message.slice(0, 200) : "Lỗi gọi AI";
      if (!/Model API (429|5\d\d)|timeout|aborted|fetch failed/i.test(problem)) break;
    }
  }
  await db.insert(schema.assistantRequests).values({
    userId: user.id,
    feature: "image",
    provider: env().MODEL_PROVIDER,
    model: reply?.model ?? modelFor("image", gate.settings) ?? env().MODEL_NAME ?? null,
    tokensIn: reply?.tokensIn ?? 0,
    tokensOut: reply?.tokensOut ?? 0,
    latencyMs: Date.now() - started,
    outcome: table?.ok ? "ai" : reply ? "no_rows" : "error",
    violations: problem ? [problem] : null,
  });
  if (reply) await alertBudget(gate.settings).catch(() => undefined);
  if (!table?.ok) return { ok: false, message: table && !table.ok ? table.message : "Không gọi được AI, thử lại sau" };

  // Keep the original image (admins only) so the table can be checked against it.
  const saved = await saveImageUpload(file, "schedule_image", user.id);
  const [draft] = await db
    .insert(schema.imageDrafts)
    .values({
      imageFileId: saved.ok ? saved.file.id : null,
      rows: table.rows,
      columns: table.columns,
      notes: table.notes || null,
      model: reply?.model ?? null,
      createdBy: user.id,
    })
    .returning({ id: schema.imageDrafts.id });
  await writeAudit({
    actorUserId: user.id,
    action: "image.read",
    entityType: "image_draft",
    entityId: draft.id,
    metadata: { rows: table.rows.length, tokensIn: reply?.tokensIn, tokensOut: reply?.tokensOut },
  });
  redirect(`/admin/import/anh/${draft.id}`);
}
