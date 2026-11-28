// Store an uploaded file: validate → bytes to storage (S3 or ./uploads) → row in `files` → audit.
import "server-only";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { detectImageType, IMAGE_EXT } from "@/lib/image-type";
import { MAX_IMAGE_BYTES, newStorageKey, putObject } from "@/lib/storage";

export const MAX_CSV_BYTES = 10 * 1024 * 1024;

type ImagePurpose = "workshop_cover" | "mentor_avatar" | "course_image" | "schedule_image";
type FileRow = typeof schema.files.$inferSelect;

export type UploadResult = { ok: true; file: FileRow } | { ok: false; message: string };

export async function saveImageUpload(file: File, purpose: ImagePurpose, userId: string): Promise<UploadResult> {
  if (file.size === 0) return { ok: false, message: "Chưa chọn ảnh" };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, message: "Ảnh lớn hơn 5 MB" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = detectImageType(bytes);
  if (!mime) return { ok: false, message: "Chỉ nhận ảnh JPG, PNG hoặc WebP" };
  return store(bytes, `${purpose}${IMAGE_EXT[mime]}`, mime, purpose, userId, file.name);
}

// CSV bytes are kept exactly as uploaded (the import keeps the original file).
export async function saveCsvUpload(bytes: Uint8Array, originalName: string, userId: string): Promise<UploadResult> {
  if (bytes.length === 0) return { ok: false, message: "File rỗng" };
  if (bytes.length > MAX_CSV_BYTES) return { ok: false, message: "File lớn hơn 10 MB" };
  return store(bytes, "import.csv", "text/csv", "csv_import", userId, originalName);
}

export async function saveGeneratedCsv(text: string, name: string, userId: string | null): Promise<FileRow> {
  const bytes = new TextEncoder().encode(text);
  const key = newStorageKey("csv_error_report", "report.csv");
  await putObject(key, bytes, "text/csv");
  const [row] = await db
    .insert(schema.files)
    .values({
      storageDriver: process.env.STORAGE_DRIVER === "s3" ? "s3" : "local",
      storageKey: key,
      originalName: name,
      mimeType: "text/csv",
      sizeBytes: bytes.length,
      purpose: "csv_error_report",
      uploadedBy: userId,
    })
    .returning();
  return row;
}

async function store(
  bytes: Uint8Array,
  keyName: string,
  mime: string,
  purpose: FileRow["purpose"],
  userId: string,
  originalName: string,
): Promise<UploadResult> {
  const key = newStorageKey(purpose, keyName);
  await putObject(key, bytes, mime);
  const [row] = await db
    .insert(schema.files)
    .values({
      storageDriver: process.env.STORAGE_DRIVER === "s3" ? "s3" : "local",
      storageKey: key,
      originalName: originalName.slice(0, 200),
      mimeType: mime,
      sizeBytes: bytes.length,
      purpose,
      uploadedBy: userId,
    })
    .returning();
  await writeAudit({
    actorUserId: userId,
    action: "file.upload",
    entityType: "file",
    entityId: row.id,
    metadata: { purpose },
  });
  return { ok: true, file: row };
}

export function fileUrl(fileId: string | null | undefined): string | null {
  return fileId ? `/api/files/${fileId}` : null;
}

// Inverse of fileUrl: "/api/files/<uuid>" → "<uuid>", anything else → null.
export function fileIdFromUrl(url: string | null | undefined): string | null {
  const m = /^\/api\/files\/([0-9a-f-]{36})$/i.exec(url ?? "");
  return m ? m[1] : null;
}
