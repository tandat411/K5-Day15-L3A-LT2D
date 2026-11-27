"use server";
// Admin: users & roles. Every action re-checks the session and the permission on the
// server, validates input with Zod, then writes an audit log entry.
import { revalidatePath } from "next/cache";
import { and, count, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { writeAudit } from "@/lib/audit";
import { canRemoveRole, ROLE_KEYS } from "@/lib/permissions";
import { ForbiddenError, requirePermission } from "@/lib/session";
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
  const updated = await db
    .update(schema.users)
    .set({ ...fields, updatedAt: new Date() })
    .where(and(eq(schema.users.id, userId), isNull(schema.users.deletedAt)))
    .returning({ id: schema.users.id });
  if (updated.length === 0) return { ok: false, message: "Người dùng không tồn tại" };
  await writeAudit({
    actorUserId: g.actorId,
    action: "user.update",
    entityType: "user",
    entityId: userId,
    metadata: fields,
  });
  revalidatePath("/admin/users");
  return { ok: true, message: "Đã lưu thông tin tài khoản" };
}
