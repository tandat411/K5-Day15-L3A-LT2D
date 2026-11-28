"use server";
// Admin: users & roles. Every action re-checks the session and the permission on the
// server, validates input with Zod, then writes an audit log entry.
import { revalidatePath } from "next/cache";
import { and, count, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { cohortCode } from "@/lib/cohort-rules";
import { canRemoveRole, ROLE_KEYS } from "@/lib/permissions";
import { ForbiddenError, requirePermission } from "@/lib/session";
import { hashPassword } from "better-auth/crypto";
import { createCredentialUser } from "@/lib/users";

export type ActionResult = { ok: boolean; message: string };

const roleChange = z.object({
  userId: z.string().uuid(),
  roleKey: z.enum(ROLE_KEYS),
});

// Placement fields shared by the create / edit forms (same rules as the Excel import).
const optionalTag = (label: string) =>
  z
    .string()
    .trim()
    .toUpperCase()
    .max(20, `${label} tối đa 20 ký tự`)
    .transform((v) => v || null);
const placement = {
  studentCode: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || /^[A-Z0-9._-]{3,30}$/.test(v), "MSSV chỉ gồm chữ, số, . _ - (3–30 ký tự)")
    .transform((v) => v || null),
  cohort: optionalTag("Khóa"),
  level: optionalTag("Level"),
};

const newUser = z
  .object({
    name: z.string().trim().min(2, "Tên quá ngắn").max(120),
    email: z.string().trim().toLowerCase().pipe(z.email("Email không hợp lệ")),
    // Empty → the student code becomes the password (the program's chosen policy).
    password: z
      .string()
      .max(128)
      .refine((v) => v === "" || v.length >= 8, "Mật khẩu tự đặt cần ≥ 8 ký tự"),
    roleKey: z.enum(ROLE_KEYS),
    ...placement,
  })
  .refine((u) => u.password || u.studentCode, { message: "Nhập mật khẩu hoặc MSSV (MSSV sẽ là mật khẩu)" });

const editUser = z.object({ userId: z.string().uuid(), name: z.string().trim().min(2).max(120), ...placement });

async function guard(): Promise<{ actorId: string } | ActionResult> {
  try {
    const actor = await requirePermission("role:assign");
    return { actorId: actor.id };
  } catch (error) {
    if (error instanceof ForbiddenError) return { ok: false, message: error.message };
    throw error; // redirect() to /login when signed out
  }
}

export async function grantRole(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const g = await guard();
  if ("ok" in g) return g;
  const parsed = roleChange.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Dữ liệu không hợp lệ" };

  const [role] = await db.select().from(schema.roles).where(eq(schema.roles.key, parsed.data.roleKey));
  if (!role) return { ok: false, message: "Vai trò không tồn tại" };
  const [target] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.id, parsed.data.userId));
  if (!target) return { ok: false, message: "Người dùng không tồn tại" };
  const inserted = await db
    .insert(schema.userRoles)
    .values({ userId: parsed.data.userId, roleId: role.id, grantedBy: g.actorId })
    .onConflictDoNothing()
    .returning({ id: schema.userRoles.id });
  if (inserted.length === 0) return { ok: true, message: "Người này đã có vai trò đó" };

  await writeAudit({
    actorUserId: g.actorId,
    action: "role.grant",
    entityType: "user",
    entityId: parsed.data.userId,
    metadata: { role: role.key },
  });
  revalidatePath("/admin/users");
  return { ok: true, message: `Đã cấp vai trò ${role.name}` };
}

export async function revokeRole(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const g = await guard();
  if ("ok" in g) return g;
  const parsed = roleChange.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Dữ liệu không hợp lệ" };

  const [role] = await db.select().from(schema.roles).where(eq(schema.roles.key, parsed.data.roleKey));
  if (!role) return { ok: false, message: "Vai trò không tồn tại" };

  const [{ value: adminCount }] = await db
    .select({ value: count() })
    .from(schema.userRoles)
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .where(eq(schema.roles.key, "admin"));
  if (!canRemoveRole({ roleKey: parsed.data.roleKey, adminCount })) {
    return { ok: false, message: "Không thể thu hồi quyền admin cuối cùng" };
  }

  await db
    .delete(schema.userRoles)
    .where(and(eq(schema.userRoles.userId, parsed.data.userId), eq(schema.userRoles.roleId, role.id)));
  await writeAudit({
    actorUserId: g.actorId,
    action: "role.revoke",
    entityType: "user",
    entityId: parsed.data.userId,
    metadata: { role: role.key },
  });
  revalidatePath("/admin/users");
  return { ok: true, message: `Đã thu hồi vai trò ${role.name}` };
}

export async function createUser(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const g = await guard();
  if ("ok" in g) return g;
  const parsed = newUser.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };

  const u = parsed.data;
  if (u.studentCode && (await studentCodeTaken(u.studentCode)))
    return { ok: false, message: "MSSV này đã thuộc tài khoản khác" };
  const result = await createCredentialUser(db, {
    name: u.name,
    email: u.email,
    password: u.password || u.studentCode!,
    roles: [u.roleKey],
    grantedBy: g.actorId,
    studentCode: u.studentCode,
    cohort: u.cohort,
    level: u.level,
  });
  if (!result.created) return { ok: false, message: "Email này đã có tài khoản" };

  await writeAudit({
    actorUserId: g.actorId,
    action: "user.create",
    entityType: "user",
    entityId: result.id,
    metadata: { role: parsed.data.roleKey },
  });
  revalidatePath("/admin/users");
  return {
    ok: true,
    message: u.password ? "Đã tạo tài khoản. Gửi mật khẩu tạm qua kênh riêng." : "Đã tạo tài khoản, mật khẩu là MSSV.",
  };
}

async function studentCodeTaken(code: string, exceptUserId?: string) {
  const [row] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.studentCode, code));
  return !!row && row.id !== exceptUserId;
}

// Edit name / MSSV / khoá / level of one account (email and password are not changed here).
export async function updateUserProfile(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const g = await guard();
  if ("ok" in g) return g;
  const parsed = editUser.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  const { userId, ...fields } = parsed.data;
  if (fields.studentCode && (await studentCodeTaken(fields.studentCode, userId)))
    return { ok: false, message: "MSSV này đã thuộc tài khoản khác" };
  // Lớp (student membership) — only when the form shows it ("courseField" marker).
  const course = formData.has("courseField")
    ? z
        .string()
        .uuid()
        .or(z.literal(""))
        .safeParse(formData.get("courseId") ?? "")
    : null;
  if (course && !course.success) return { ok: false, message: "Lớp không hợp lệ" };
  if (course?.data) {
    const [c] = await db
      .select({ id: schema.courses.id })
      .from(schema.courses)
      .where(and(eq(schema.courses.id, course.data), isNull(schema.courses.deletedAt)));
    if (!c) return { ok: false, message: "Lớp không tồn tại" };
  }
  // Khoá tham gia (coach, lab coach, mentor, staff) — only when the form shows it ("staffCohortsField").
  const staffCohorts = formData.has("staffCohortsField")
    ? z.array(cohortCode).max(30).safeParse(formData.getAll("staffCohorts").map(String))
    : null;
  if (staffCohorts && !staffCohorts.success) return { ok: false, message: "Mã khoá không hợp lệ" };
  const updated = await db
    .update(schema.users)
    .set({ ...fields, updatedAt: new Date() })
    .where(and(eq(schema.users.id, userId), isNull(schema.users.deletedAt)))
    .returning({ id: schema.users.id });
  if (updated.length === 0) return { ok: false, message: "Người dùng không tồn tại" };
  if (course) {
    await db
      .delete(schema.courseMembers)
      .where(and(eq(schema.courseMembers.userId, userId), eq(schema.courseMembers.memberRole, "student")));
    if (course.data)
      await db
        .insert(schema.courseMembers)
        .values({ courseId: course.data, userId, memberRole: "student" })
        .onConflictDoNothing();
  }
  if (staffCohorts?.data) {
    const wanted = [...new Set(staffCohorts.data)];
    await db.delete(schema.staffCohorts).where(eq(schema.staffCohorts.userId, userId));
    if (wanted.length)
      await db
        .insert(schema.staffCohorts)
        .values(wanted.map((cohort) => ({ userId, cohort })))
        .onConflictDoNothing();
  }
  await writeAudit({
    actorUserId: g.actorId,
    action: "user.update",
    entityType: "user",
    entityId: userId,
    metadata: { ...fields, courseId: course?.data ?? undefined, staffCohorts: staffCohorts?.data },
  });
  revalidatePath("/admin/users");
  return { ok: true, message: "Đã lưu thông tin tài khoản" };
}

// Coach / lab coach / mentor ↔ khoá. "on" adds the person to that khoá (they then see its events and
// show up first when an admin assigns people for it); "off" removes them. Students use users.cohort.
const TEAM_ROLES = ["lecturer", "lab_coach", "mentor", "staff"];
const staffCohort = z.object({ userId: z.string().uuid(), cohort: cohortCode, on: z.enum(["1", "0"]) });

export async function setStaffCohort(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const g = await guard();
  if ("ok" in g) return g;
  const parsed = staffCohort.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  const { userId, cohort, on } = parsed.data;
  const [staff] = await db
    .select({ n: count() })
    .from(schema.userRoles)
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .where(and(eq(schema.userRoles.userId, userId), inArray(schema.roles.key, TEAM_ROLES)));
  if (!staff.n) return { ok: false, message: "Chỉ đội ngũ (coach, lab coach, mentor, staff) mới gán theo khoá" };
  if (on === "1") await db.insert(schema.staffCohorts).values({ userId, cohort }).onConflictDoNothing();
  else
    await db
      .delete(schema.staffCohorts)
      .where(and(eq(schema.staffCohorts.userId, userId), eq(schema.staffCohorts.cohort, cohort)));
  await writeAudit({
    actorUserId: g.actorId,
    action: on === "1" ? "staff_cohort.add" : "staff_cohort.remove",
    entityType: "user",
    entityId: userId,
    metadata: { cohort },
  });
  revalidatePath("/admin/users");
  return { ok: true, message: on === "1" ? `Đã thêm vào khoá ${cohort}` : `Đã bỏ khỏi khoá ${cohort}` };
}

// Admin sets a new password for someone (forgotten password, first login…). Either a typed password
// (≥ 8 chars) or "use the MSSV" (the program's default). The person is signed out everywhere.
// The password itself is never logged.
const passwordReset = z
  .object({
    userId: z.string().uuid(),
    password: z.string().max(128).optional().default(""),
    useStudentCode: z
      .enum(["on"])
      .optional()
      .transform((v) => v === "on"),
  })
  .refine((v) => v.useStudentCode || v.password.length >= 8, {
    message: "Mật khẩu mới cần ≥ 8 ký tự (hoặc chọn dùng MSSV)",
  });

export async function resetPassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const g = await guard();
  if ("ok" in g) return g;
  const parsed = passwordReset.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  const { userId, useStudentCode } = parsed.data;
  const [user] = await db
    .select({ id: schema.users.id, studentCode: schema.users.studentCode })
    .from(schema.users)
    .where(and(eq(schema.users.id, userId), isNull(schema.users.deletedAt)));
  if (!user) return { ok: false, message: "Người dùng không tồn tại" };
  const password = useStudentCode ? (user.studentCode ?? "") : parsed.data.password;
  if (useStudentCode && password.length < 3) return { ok: false, message: "Tài khoản này chưa có MSSV" };

  const hash = await hashPassword(password);
  const updated = await db
    .update(schema.accounts)
    .set({ password: hash, updatedAt: new Date() })
    .where(and(eq(schema.accounts.userId, userId), eq(schema.accounts.providerId, "credential")))
    .returning({ id: schema.accounts.id });
  if (!updated.length)
    await db.insert(schema.accounts).values({ userId, accountId: userId, providerId: "credential", password: hash });
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId)); // sign out everywhere
  await writeAudit({
    actorUserId: g.actorId,
    action: "user.password_reset",
    entityType: "user",
    entityId: userId,
    metadata: { method: useStudentCode ? "student_code" : "typed" },
  });
  return {
    ok: true,
    message: useStudentCode
      ? "Đã đặt mật khẩu = MSSV, người dùng cần đăng nhập lại"
      : "Đã đặt mật khẩu mới, người dùng cần đăng nhập lại",
  };
}
