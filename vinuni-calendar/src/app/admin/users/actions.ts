"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

const inputSchema = z.object({ userId: z.string().min(1), role: z.enum(["student", "lecturer", "mentor", "lab_coach", "staff", "admin"]) });
export async function updateUserRole(formData: FormData) {
  const actor = await requireRole("admin");
  const parsed = inputSchema.safeParse({ userId: formData.get("userId"), role: formData.get("role") });
  if (!parsed.success || parsed.data.userId === actor.id) return;
  const role = await db.role.findUnique({ where: { key: parsed.data.role } });
  if (!role) return;
  await db.$transaction(async (tx) => {
    await tx.userRole.deleteMany({ where: { userId: parsed.data.userId, scopeType: "global", scopeId: "global" } });
    await tx.userRole.create({ data: { userId: parsed.data.userId, roleId: role.id, scopeType: "global", scopeId: "global" } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "user.role.update", entityType: "user", entityId: parsed.data.userId, metadata: { role: parsed.data.role } } });
  });
  revalidatePath("/admin/users");
}

export async function createUser(formData: FormData) {
  const actor = await requireRole("admin");
  const parsed = z.object({ name: z.string().trim().min(2).max(100), email: z.string().email().endsWith("@vinuni.edu.vn"), role: z.enum(["student", "lecturer", "mentor", "lab_coach", "staff", "admin"]) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Thông tin chưa hợp lệ." };
  const password = `${crypto.randomUUID()}-Aa9!`;
  try {
    const created = await auth.api.signUpEmail({ body: { name: parsed.data.name, email: parsed.data.email, password } });
    const role = await db.role.findUnique({ where: { key: parsed.data.role } });
    if (!role) return { ok: false, message: "Vai trò chưa được khởi tạo. Chạy seed dữ liệu trước." };
    await db.$transaction([
      db.userRole.deleteMany({ where: { userId: created.user.id, scopeType: "global", scopeId: "global" } }),
      db.userRole.create({ data: { userId: created.user.id, roleId: role.id, scopeType: "global", scopeId: "global" } }),
      db.auditLog.create({ data: { actorId: actor.id, action: "user.create", entityType: "user", entityId: created.user.id, metadata: { role: parsed.data.role } } }),
    ]);
    revalidatePath("/admin/users");
    return { ok: true, message: `Đã tạo ${parsed.data.email}. Mật khẩu tạm (hãy gửi riêng qua kênh an toàn): ${password}. Cần thay bằng luồng đặt lại mật khẩu qua email trước production.` };
  } catch {
    return { ok: false, message: "Không tạo được tài khoản. Email có thể đã tồn tại." };
  }
}
