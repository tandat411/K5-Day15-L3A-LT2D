// Account import — database side, called by the shared import runner (csv-import-run.ts).
import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Mapping } from "@/lib/csv-import";
import { MEMBER_ROLE, type ImportLookups, type ValidatedRow } from "@/lib/user-import";
import { createCredentialUser } from "@/lib/users";

// Existing emails / MSSV that appear in the file, and all class codes.
export async function loadUserLookups(rows: Record<string, string>[], mapping: Mapping): Promise<ImportLookups> {
  const col = (f: keyof Mapping) => mapping[f];
  const emails = col("email") ? rows.map((r) => (r[col("email")!] ?? "").trim().toLowerCase()).filter(Boolean) : [];
  const codes = col("student_code")
    ? rows.map((r) => (r[col("student_code")!] ?? "").trim().toUpperCase()).filter(Boolean)
    : [];
  const [existing, codeRows, courses] = await Promise.all([
    emails.length
      ? db.select({ email: schema.users.email }).from(schema.users).where(inArray(schema.users.email, emails))
      : [],
    codes.length
      ? db
          .select({ code: schema.users.studentCode, email: schema.users.email })
          .from(schema.users)
          .where(inArray(schema.users.studentCode, codes))
      : [],
    db
      .select({ id: schema.courses.id, code: schema.courses.code })
      .from(schema.courses)
      .where(isNull(schema.courses.deletedAt)),
  ]);
  return {
    existingEmails: new Set(existing.map((e) => e.email.toLowerCase())),
    codeOwner: new Map(codeRows.map((c) => [c.code!, c.email])),
    courses: new Map(courses.map((c) => [c.code.toUpperCase(), c.id])),
  };
}

export type CreateResult = { created: number; failed: { rowNumber: number; message: string }[] };

// Creates the given (already validated, status "new") rows. Password hashing is CPU-heavy,
// so accounts are created a few at a time. Re-running never duplicates: existing emails are skipped.
export async function createImportedUsers(rows: ValidatedRow[], actorId: string | null): Promise<CreateResult> {
  const result: CreateResult = { created: 0, failed: [] };
  for (let i = 0; i < rows.length; i += 8) {
    await Promise.all(
      rows.slice(i, i + 8).map(async (r) => {
        try {
          const res = await createCredentialUser(db, {
            name: r.name,
            email: r.email,
            password: r.password!,
            roles: r.roles,
            grantedBy: actorId,
            studentCode: r.studentCode,
            cohort: r.cohort,
            level: r.level,
            course: r.courseId ? { id: r.courseId, memberRole: MEMBER_ROLE[r.roles[0]] ?? "student" } : null,
          });
          if (res.created) {
            result.created++;
            if (r.staffCohorts.length)
              await db
                .insert(schema.staffCohorts)
                .values(r.staffCohorts.map((cohort) => ({ userId: res.id, cohort })))
                .onConflictDoNothing();
          } else result.failed.push({ rowNumber: r.rowNumber, message: "Email vừa được tạo bởi người khác — bỏ qua" });
        } catch (error) {
          const unique = error instanceof Error && /student_code/.test(error.message);
          result.failed.push({
            rowNumber: r.rowNumber,
            message: unique ? "MSSV vừa bị dùng" : "Lỗi khi tạo tài khoản",
          });
        }
      }),
    );
  }
  return result;
}

export type UpdateResult = { updated: number; failed: { rowNumber: number; message: string }[] };

// Rows whose email already has an account: update the placement only. Khoá / level when given, the lớp
// (replaces the student's previous lớp), roles from the file added (never admin, never removed), MSSV
// only when the account has none, khoá tham gia added for team members. Password and name untouched.
export async function updateImportedUsers(rows: ValidatedRow[], actorId: string | null): Promise<UpdateResult> {
  const result: UpdateResult = { updated: 0, failed: [] };
  for (const r of rows) {
    try {
      const [u] = await db
        .select({ id: schema.users.id, studentCode: schema.users.studentCode })
        .from(schema.users)
        .where(and(eq(schema.users.email, r.email), isNull(schema.users.deletedAt)));
      if (!u) {
        result.failed.push({ rowNumber: r.rowNumber, message: "Tài khoản đã bị xoá — bỏ qua" });
        continue;
      }
      await db.transaction(async (tx) => {
        await tx
          .update(schema.users)
          .set({
            ...(r.cohort ? { cohort: r.cohort } : {}),
            ...(r.level ? { level: r.level } : {}),
            ...(r.studentCode && !u.studentCode ? { studentCode: r.studentCode } : {}),
            updatedAt: new Date(),
          })
          .where(eq(schema.users.id, u.id));
        if (r.rolesGiven)
          for (const key of r.roles) {
            const [role] = await tx.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, key));
            if (role)
              await tx
                .insert(schema.userRoles)
                .values({ userId: u.id, roleId: role.id, grantedBy: actorId })
                .onConflictDoNothing();
          }
        if (r.courseId) {
          const memberRole = MEMBER_ROLE[r.roles[0]] ?? "student";
          if (memberRole === "student")
            await tx
              .delete(schema.courseMembers)
              .where(and(eq(schema.courseMembers.userId, u.id), eq(schema.courseMembers.memberRole, "student")));
          await tx
            .insert(schema.courseMembers)
            .values({ courseId: r.courseId, userId: u.id, memberRole })
            .onConflictDoNothing();
        }
        if (r.staffCohorts.length)
          await tx
            .insert(schema.staffCohorts)
            .values(r.staffCohorts.map((cohort) => ({ userId: u.id, cohort })))
            .onConflictDoNothing();
      });
      result.updated++;
    } catch (error) {
      const unique = error instanceof Error && /student_code/.test(error.message);
      result.failed.push({
        rowNumber: r.rowNumber,
        message: unique ? "MSSV đã thuộc tài khoản khác" : "Lỗi khi cập nhật",
      });
    }
  }
  return result;
}
