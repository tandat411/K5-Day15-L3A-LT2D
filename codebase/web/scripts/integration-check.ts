// Integration checks against a real PostgreSQL (local dev DB after `db:migrate` + `db:seed`).
// Run: npm run test:integration    Everything it creates is removed at the end.
import { readFileSync } from "node:fs";
import { and, eq, inArray, like } from "drizzle-orm";
import { db, schema } from "@/db";
import { analyzeImport, runImport, savePreview } from "@/lib/csv-import-run";
import { saveCsvUpload } from "@/lib/files";
import { runReminders } from "@/lib/notifications";
import { cancelWorkshopRegistration, registerForWorkshop } from "@/lib/registration-db";
import { getObject } from "@/lib/storage";

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed++;
}

async function userId(email: string) {
  const [u] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
  if (!u) throw new Error(`Thiếu user seed ${email} — chạy npm run db:seed`);
  return u.id;
}

async function csvImport(path: string, template: "class_schedule", admin: string) {
  const bytes = new Uint8Array(readFileSync(path));
  const saved = await saveCsvUpload(bytes, path.split("/").pop()!, admin);
  if (!saved.ok) throw new Error(saved.message);
  const [imp] = await db
    .insert(schema.csvImports)
    .values({ template, fileId: saved.file.id, uploadedBy: admin, totalRows: 0 })
    .returning();
  const a = await analyzeImport(imp.id);
  if (!a.ok) throw new Error(a.message);
  await savePreview(imp.id, a.mapping);
  await runImport(imp.id, admin);
  const [done] = await db.select().from(schema.csvImports).where(eq(schema.csvImports.id, imp.id));
  return { imp: done, fileIds: [saved.file.id, done.errorFileId].filter(Boolean) as string[] };
}

async function main() {
  const admin = await userId("admin@demo.local");
  const people = await Promise.all(
    ["student", "lecturer", "mentor", "lab_coach", "staff"].map((r) => userId(`${r}@demo.local`)),
  );
  const cleanupFiles: string[] = [];
  const cleanupImports: string[] = [];

  // ---------------------------------------------------------------- CSV import
  const valid = await csvImport("docs/csv-samples/lich-hoc-hop-le.csv", "class_schedule", admin);
  cleanupFiles.push(...valid.fileIds);
  cleanupImports.push(valid.imp.id);
  check(
    "CSV hợp lệ: 3/3 dòng nhập, 0 lỗi",
    valid.imp.status === "completed" && valid.imp.successRows === 3 && valid.imp.errorRows === 0,
    `${valid.imp.successRows} ok · ${valid.imp.errorRows} lỗi`,
  );
  const keys = (
    await db.select({ k: schema.events.importKey }).from(schema.events).where(eq(schema.events.source, "csv"))
  ).length;

  const again = await csvImport("docs/csv-samples/lich-hoc-hop-le.csv", "class_schedule", admin);
  cleanupFiles.push(...again.fileIds);
  cleanupImports.push(again.imp.id);
  const keysAfter = (
    await db.select({ k: schema.events.importKey }).from(schema.events).where(eq(schema.events.source, "csv"))
  ).length;
  check("Nhập lại cùng file không tạo trùng (idempotent)", keysAfter === keys, `${keys} → ${keysAfter} sự kiện csv`);

  const bad = await csvImport("docs/csv-samples/lich-hoc-co-loi.csv", "class_schedule", admin);
  cleanupFiles.push(...bad.fileIds);
  cleanupImports.push(bad.imp.id);
  check(
    "CSV có lỗi: nhập một phần (1 dòng tốt), 5 dòng lỗi",
    bad.imp.successRows === 1 && bad.imp.errorRows === 5,
    `${bad.imp.successRows} ok · ${bad.imp.errorRows} lỗi`,
  );
  const errors = await db.select().from(schema.csvImportErrors).where(eq(schema.csvImportErrors.importId, bad.imp.id));
  const messages = errors.map((e) => e.message).join(" | ");
  check(
    "Báo lỗi đúng từng loại",
    /Ngày không hợp lệ/.test(messages) &&
      /kết thúc phải sau/.test(messages) &&
      /Khoá học không tồn tại/.test(messages) &&
      /Trùng với dòng 1/.test(messages),
  );
  if (bad.imp.errorFileId) {
    const report = new TextDecoder().decode(
      await getObject(
        (await db.select().from(schema.files).where(eq(schema.files.id, bad.imp.errorFileId)))[0].storageKey,
      ),
    );
    check(
      "File CSV lỗi có lý do và đã chặn công thức (CSV injection)",
      report.includes("'=HYPERLINK") && report.includes("loi"),
    );
  } else check("File CSV lỗi được tạo", false);

  // ---------------------------------------------------------------- workshop registration under concurrency
  const [type] = await db.select().from(schema.eventTypes).where(eq(schema.eventTypes.key, "workshop"));
  const [ev] = await db
    .insert(schema.events)
    .values({
      eventTypeId: type.id,
      title: "[TEST] Workshop 2 chỗ",
      startsAt: new Date(Date.now() + 3 * 86_400_000),
      endsAt: new Date(Date.now() + 3 * 86_400_000 + 3_600_000),
      visibility: "public",
    })
    .returning();
  const [wk] = await db.insert(schema.workshops).values({ eventId: ev.id, capacity: 2 }).returning();
  const results = await Promise.all(people.map((p) => registerForWorkshop(p, wk.id)));
  const registered = results.filter((r) => r.status === "registered").length;
  const waitlisted = results.filter((r) => r.status === "waitlisted").length;
  check(
    "5 người đăng ký cùng lúc, 2 chỗ → đúng 2 registered, 3 hàng chờ",
    registered === 2 && waitlisted === 3,
    `${registered} / ${waitlisted}`,
  );
  const again2 = await registerForWorkshop(people[0], wk.id);
  check("Bấm đăng ký lần 2 không tạo bản ghi mới", again2.ok);

  const regRows = await db
    .select()
    .from(schema.workshopRegistrations)
    .where(eq(schema.workshopRegistrations.workshopId, wk.id));
  const someoneRegistered = regRows.find((r) => r.status === "registered")!;
  await cancelWorkshopRegistration(someoneRegistered.userId, wk.id);
  const after = await db
    .select()
    .from(schema.workshopRegistrations)
    .where(eq(schema.workshopRegistrations.workshopId, wk.id));
  check(
    "Huỷ 1 chỗ → người đầu hàng chờ được lên registered",
    after.filter((r) => r.status === "registered").length === 2 &&
      after.filter((r) => r.status === "waitlisted").length === 2,
  );
  // the person who just cancelled tries again after the workshop has started
  const past = await registerForWorkshop(someoneRegistered.userId, wk.id, new Date(Date.now() + 4 * 86_400_000));
  check("Không cho đăng ký khi workshop đã bắt đầu", !past.ok);

  // ---------------------------------------------------------------- reminders: dedupe
  const [course] = await db.select().from(schema.courses).where(eq(schema.courses.code, "DEMO-L3A"));
  const [cls] = await db.select().from(schema.eventTypes).where(eq(schema.eventTypes.key, "class"));
  const now = new Date();
  const [soon] = await db
    .insert(schema.events)
    .values({
      eventTypeId: cls.id,
      title: "[TEST] Lớp sắp bắt đầu",
      startsAt: new Date(now.getTime() + 28 * 60_000),
      endsAt: new Date(now.getTime() + 88 * 60_000),
      courseId: course.id,
      visibility: "assigned",
    })
    .returning();
  const [sub] = await db
    .insert(schema.notificationSubscriptions)
    .values({ userId: people[0], fcmToken: `test-token-${Date.now()}-xxxxxxxxxxxxxxxx` })
    .returning();
  const first = await runReminders(now);
  const deliveries = await db
    .select()
    .from(schema.notificationDeliveries)
    .where(eq(schema.notificationDeliveries.eventId, soon.id));
  check(
    "Nhắc 30 phút được lên lịch cho sinh viên của khoá",
    deliveries.length === 1 && deliveries[0].offsetMinutes === 30,
    `planned ${first.planned}`,
  );
  await runReminders(now);
  const deliveries2 = await db
    .select()
    .from(schema.notificationDeliveries)
    .where(eq(schema.notificationDeliveries.eventId, soon.id));
  check("Chạy lại job nhắc không gửi trùng", deliveries2.length === 1);

  // ---------------------------------------------------------------- cleanup
  await db.delete(schema.notificationSubscriptions).where(eq(schema.notificationSubscriptions.id, sub.id));
  await db.delete(schema.events).where(inArray(schema.events.id, [ev.id, soon.id])); // cascades registrations / deliveries
  await db.delete(schema.events).where(and(eq(schema.events.source, "csv"), like(schema.events.title, "LEC 2%")));
  await db.delete(schema.events).where(and(eq(schema.events.source, "csv"), like(schema.events.title, "LAB 20%")));
  await db.delete(schema.csvImports).where(inArray(schema.csvImports.id, cleanupImports));
  await db.delete(schema.files).where(inArray(schema.files.id, cleanupFiles));

  console.log(failed === 0 ? "\nTất cả kiểm tra tích hợp đều qua." : `\n${failed} kiểm tra thất bại.`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
