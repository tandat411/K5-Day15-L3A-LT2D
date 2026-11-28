// Creating an email+password account the same way Better Auth stores it
// (user row + "credential" account row holding the password hash).
// Used by the admin "create user" action and by the seed script, so no "server-only" import here.
import { eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import type { RoleKey } from "@/lib/permissions";

type Db = NodePgDatabase<typeof schema>;

export async function createCredentialUser(
  db: Db,
  input: {
    name: string;
    email: string;
    password: string;
    roles: RoleKey[];
    grantedBy?: string | null;
    // Optional program placement (admin form / Excel import).
    studentCode?: string | null;
    cohort?: string | null;
    level?: string | null;
    course?: { id: string; memberRole: "student" | "lecturer" | "mentor" | "lab_coach" } | null;
  },
): Promise<{ id: string; created: boolean }> {
  const email = input.email.trim().toLowerCase();
  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
  if (existing) return { id: existing.id, created: false };

  const passwordHash = await hashPassword(input.password);
  return db.transaction(async (tx) => {
    const [user] = await tx
      .insert(schema.users)
      .values({
        name: input.name.trim(),
        email,
        emailVerified: true,
        studentCode: input.studentCode ?? null,
        cohort: input.cohort ?? null,
        level: input.level ?? null,
      })
      .returning({ id: schema.users.id });
    await tx.insert(schema.accounts).values({
      userId: user.id,
      accountId: user.id,
      providerId: "credential",
      password: passwordHash,
    });
    for (const key of input.roles) {
      const [role] = await tx.select({ id: schema.roles.id }).from(schema.roles).where(eq(schema.roles.key, key));
      if (!role) throw new Error(`Role chưa có trong bảng roles: ${key} (chạy seed trước)`);
      await tx
        .insert(schema.userRoles)
        .values({ userId: user.id, roleId: role.id, grantedBy: input.grantedBy ?? null })
        .onConflictDoNothing();
    }
    if (input.course) {
      await tx
        .insert(schema.courseMembers)
        .values({ courseId: input.course.id, userId: user.id, memberRole: input.course.memberRole })
        .onConflictDoNothing();
    }
    return { id: user.id, created: true };
  });
}
