// CSV import against the database. Used by the admin pages (preview, small files) and by the
// worker (large files). analyzeImport is read-only; runImport writes.
import "server-only";
import { and, eq, gt, inArray, isNull, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import {
  autoMap,
  buildErrorCsv,
  isUserTemplate,
  decodeCsv,
  findRowConflicts,
  missingRequired,
  parseCsv,
  validateAll,
  type CsvTemplate,
  type ExistingEvent,
  type ImportRow,
  type Lookups,
  type Mapping,
  type RowError,
} from "@/lib/csv-import";
import { notifyAssigned, syncAssignees } from "@/lib/assignments";
import { saveGeneratedCsv } from "@/lib/files";
import { getObject } from "@/lib/storage";
import { validateUserRows, type ValidatedRow } from "@/lib/user-import";
import { createImportedUsers, loadUserLookups, updateImportedUsers } from "@/lib/user-import-run";

export const INLINE_IMPORT_MAX_ROWS = 500; // bigger files go to the background worker

async function loadLookups(): Promise<Lookups> {
  const [courses, locations, users] = await Promise.all([
    db
      .select({ id: schema.courses.id, code: schema.courses.code })
      .from(schema.courses)
      .where(isNull(schema.courses.deletedAt)),
    db
      .select({ id: schema.locations.id, code: schema.locations.code })
      .from(schema.locations)
      .where(isNull(schema.locations.deletedAt)),
    db
      .select({ id: schema.users.id, email: schema.users.email })
      .from(schema.users)
      .where(isNull(schema.users.deletedAt)),
  ]);
  return {
    courses: new Map(courses.map((c) => [c.code.toUpperCase(), c.id])),
    locations: new Map(locations.map((l) => [l.code.toUpperCase(), l.id])),
    users: new Map(users.map((u) => [u.email.toLowerCase(), u.id])),
  };
}

// Existing events that overlap the file's time span, with their people, for conflict checks.
async function loadExisting(rows: ImportRow[]): Promise<ExistingEvent[]> {
  if (rows.length === 0) return [];
  const from = new Date(Math.min(...rows.map((r) => r.startsAt.getTime())));
  const to = new Date(Math.max(...rows.map((r) => r.endsAt.getTime())));
  const events = await db
    .select({
      id: schema.events.id,
      importKey: schema.events.importKey,
      title: schema.events.title,
      startsAt: schema.events.startsAt,
      endsAt: schema.events.endsAt,
      locationId: schema.events.locationId,
      assigneeIds: sql<string[]>`coalesce((select array_agg(a.user_id::text) from ${schema.eventAssignees} a
        where a.event_id = ${schema.events.id}), '{}')`,
    })
    .from(schema.events)
    .where(and(isNull(schema.events.deletedAt), lt(schema.events.startsAt, to), gt(schema.events.endsAt, from)));
  return events;
}

export async function loadImport(importId: string) {
  const [imp] = await db.select().from(schema.csvImports).where(eq(schema.csvImports.id, importId));
  if (!imp) return null;
  const [file] = await db.select().from(schema.files).where(eq(schema.files.id, imp.fileId));
  return { imp, file };
}

export type Analysis =
  | { ok: false; message: string }
  | {
      ok: true;
      template: CsvTemplate;
      headers: string[];
      rows: Record<string, string>[];
      mapping: Mapping;
      missing: string[];
      valid: ImportRow[]; // event templates
      users: ValidatedRow[]; // user_accounts: rows that will create an account (server only — has passwords)
      errors: RowError[];
    };

export async function analyzeImport(importId: string, mappingOverride?: Mapping): Promise<Analysis> {
  const loaded = await loadImport(importId);
  if (!loaded?.file) return { ok: false, message: "Không tìm thấy lượt import" };
  const decoded = decodeCsv(await getObject(loaded.file.storageKey));
  if (!decoded.ok) return decoded;
  const { headers, rows } = parseCsv(decoded.text);
  const template = loaded.imp.template;
  const mapping = mappingOverride ?? loaded.imp.columnMapping ?? autoMap(headers, template);
  const missing = missingRequired(mapping, template);
  if (missing.length) return { ok: true, template, headers, rows, mapping, missing, valid: [], users: [], errors: [] };

  if (isUserTemplate(template)) {
    const checked = validateUserRows(rows, mapping, await loadUserLookups(rows, mapping));
    const errors: RowError[] = checked.flatMap((r) => r.errors.map((e) => ({ rowNumber: r.rowNumber, ...e })));
    // New accounts and existing ones whose placement (khoá, level, lớp) is updated.
    const users = checked.filter((r) => r.status === "new" || r.status === "update");
    return { ok: true, template, headers, rows, mapping, missing, valid: [], users, errors };
  }

  const { valid, errors } = validateAll(rows, mapping, template, await loadLookups());
  const conflicts = findRowConflicts(valid, await loadExisting(valid));
  const conflictRows = new Set(conflicts.map((c) => c.rowNumber));
  return {
    ok: true,
    template,
    headers,
    rows,
    mapping,
    missing,
    valid: valid.filter((v) => !conflictRows.has(v.rowNumber)),
    users: [],
    errors: [...errors, ...conflicts].sort((a, b) => a.rowNumber - b.rowNumber),
  };
}

async function saveErrors(importId: string, errors: RowError[], rows: Record<string, string>[]) {
  await db.delete(schema.csvImportErrors).where(eq(schema.csvImportErrors.importId, importId));
  for (let i = 0; i < errors.length; i += 500) {
    await db.insert(schema.csvImportErrors).values(
      errors.slice(i, i + 500).map((e) => ({
        importId,
        rowNumber: e.rowNumber,
        column: e.column,
        message: e.message,
        rawRow: rows[e.rowNumber - 1] ?? null,
      })),
    );
  }
}

// Save mapping + errors + counts after the admin checks the preview.
export async function savePreview(importId: string, mapping: Mapping) {
  const a = await analyzeImport(importId, mapping);
  if (!a.ok) return a;
  await saveErrors(importId, a.errors, a.rows);
  const errorRows = new Set(a.errors.map((e) => e.rowNumber)).size;
  await db
    .update(schema.csvImports)
    .set({
      columnMapping: mapping,
      status: a.missing.length ? "uploaded" : "previewed",
      totalRows: a.rows.length,
      errorRows,
      successRows: 0,
    })
    .where(eq(schema.csvImports.id, importId));
  return a;
}

// The real import. Idempotent: rows are upserted on import_key, so a re-run updates instead of duplicating.
export async function runImport(importId: string, actorUserId: string | null): Promise<void> {
  await db
    .update(schema.csvImports)
    .set({ status: "importing", startedAt: new Date() })
    .where(eq(schema.csvImports.id, importId));
  try {
    const a = await analyzeImport(importId);
    if (!a.ok) throw new Error(a.message);
    if (a.missing.length) throw new Error(`Thiếu cột bắt buộc: ${a.missing.join(", ")}`);

    let success = a.valid.length;
    if (isUserTemplate(a.template)) {
      const created = await createImportedUsers(
        a.users.filter((u) => u.status === "new"),
        actorUserId,
      );
      const updated = await updateImportedUsers(
        a.users.filter((u) => u.status === "update"),
        actorUserId,
      );
      success = created.created + updated.updated;
      a.errors.push(...[...created.failed, ...updated.failed].map((f) => ({ ...f, column: null })));
      a.errors.sort((x, y) => x.rowNumber - y.rowNumber);
    }

    const types = Object.fromEntries(
      (await db.select({ key: schema.eventTypes.key, id: schema.eventTypes.id }).from(schema.eventTypes)).map((t) => [
        t.key,
        t.id,
      ]),
    );
    // Times before this import (re-import of a moved session asks assignees to confirm again).
    const previousTimes = new Map(
      a.valid.length
        ? (
            await db
              .select({ key: schema.events.importKey, startsAt: schema.events.startsAt, endsAt: schema.events.endsAt })
              .from(schema.events)
              .where(
                inArray(
                  schema.events.importKey,
                  a.valid.map((v) => v.importKey),
                ),
              )
          ).map((r) => [r.key!, r])
        : [],
    );
    const notifyLater: { eventId: string; added: string[]; reconfirm: string[] }[] = [];
    for (const row of a.valid) {
      // (empty for user_accounts)
      await db.transaction(async (tx) => {
        const values = {
          eventTypeId: types[row.typeKey],
          title: row.title,
          description: row.description,
          startsAt: row.startsAt,
          endsAt: row.endsAt,
          courseId: row.courseId,
          locationId: row.locationId,
          onlineUrl: row.onlineUrl,
          cohorts: row.cohorts,
          levels: row.levels,
          visibility: row.visibility,
          source: "csv" as const,
          importKey: row.importKey,
          deletedAt: null,
        };
        const [event] = await tx
          .insert(schema.events)
          .values({ ...values, createdBy: actorUserId })
          .onConflictDoUpdate({ target: schema.events.importKey, set: values })
          .returning({ id: schema.events.id });
        const role = row.typeKey === "mentor_duty" ? "mentor" : row.typeKey === "workshop" ? "owner" : "instructor";
        const before = previousTimes.get(row.importKey);
        const timeChanged =
          !!before &&
          (before.startsAt.getTime() !== row.startsAt.getTime() || before.endsAt.getTime() !== row.endsAt.getTime());
        const c = await syncAssignees(tx, event.id, row.assigneeIds, role, { timeChanged });
        notifyLater.push({ eventId: event.id, ...c });
        if (row.typeKey === "workshop") {
          await tx
            .insert(schema.workshops)
            .values({ eventId: event.id, capacity: row.capacity, summary: row.summary })
            .onConflictDoUpdate({
              target: schema.workshops.eventId,
              set: { capacity: row.capacity, summary: row.summary, deletedAt: null },
            });
        }
      });
    }

    for (const n of notifyLater) await notifyAssigned(n.eventId, n.added, n.reconfirm);

    await saveErrors(importId, a.errors, a.rows);
    const errorRows = new Set(a.errors.map((e) => e.rowNumber)).size;
    let errorFileId: string | null = null;
    if (a.errors.length) {
      const report = await saveGeneratedCsv(
        buildErrorCsv(a.errors, a.rows, a.headers),
        `loi-import-${importId.slice(0, 8)}.csv`,
        actorUserId,
      );
      errorFileId = report.id;
    }
    await db
      .update(schema.csvImports)
      .set({
        status: "completed",
        totalRows: a.rows.length,
        successRows: success,
        errorRows,
        errorFileId,
        finishedAt: new Date(),
      })
      .where(eq(schema.csvImports.id, importId));
    await writeAudit({
      actorUserId,
      action: "csv.import",
      entityType: "csv_import",
      entityId: importId,
      metadata: { template: a.template, success, errorRows },
    });
  } catch (error) {
    await db
      .update(schema.csvImports)
      .set({ status: "failed", finishedAt: new Date() })
      .where(eq(schema.csvImports.id, importId));
    await db.insert(schema.csvImportErrors).values({
      importId,
      rowNumber: 0,
      column: null,
      message: `Import thất bại: ${error instanceof Error ? error.message : String(error)}`,
    });
    throw error;
  }
}

export async function recentImports(limit = 20) {
  return db
    .select({
      id: schema.csvImports.id,
      template: schema.csvImports.template,
      status: schema.csvImports.status,
      totalRows: schema.csvImports.totalRows,
      successRows: schema.csvImports.successRows,
      errorRows: schema.csvImports.errorRows,
      createdAt: schema.csvImports.createdAt,
      fileName: schema.files.originalName,
    })
    .from(schema.csvImports)
    .innerJoin(schema.files, eq(schema.csvImports.fileId, schema.files.id))
    .orderBy(sql`${schema.csvImports.createdAt} desc`)
    .limit(limit);
}

export async function importErrors(importId: string, limit = 200) {
  return db
    .select()
    .from(schema.csvImportErrors)
    .where(eq(schema.csvImportErrors.importId, importId))
    .orderBy(schema.csvImportErrors.rowNumber)
    .limit(limit);
}
