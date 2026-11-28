// Load a user + roles from the database. No Next.js request APIs here, so it also works in scripts
// and in the worker (session.ts adds the cookie/session part on top).
import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { isRoleKey } from "@/lib/permissions";
import type { CurrentUser } from "@/lib/session";

// A user with their roles from the database (also used to look at someone else's schedule
// with THEIR permissions, e.g. an admin asking the assistant on a student's behalf).
export async function loadUser(userId: string): Promise<CurrentUser | null> {
  const [user] = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      image: schema.users.image,
      cohort: schema.users.cohort,
      level: schema.users.level,
    })
    .from(schema.users)
    .where(and(eq(schema.users.id, userId), isNull(schema.users.deletedAt)))
    .limit(1);
  if (!user) return null;

  const [rows, staff] = await Promise.all([
    db
      .select({ key: schema.roles.key })
      .from(schema.userRoles)
      .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
      .where(eq(schema.userRoles.userId, user.id)),
    db
      .select({ cohort: schema.staffCohorts.cohort })
      .from(schema.staffCohorts)
      .where(eq(schema.staffCohorts.userId, user.id)),
  ]);

  const roles = rows.map((r) => r.key).filter(isRoleKey);
  const cohorts = [...new Set([...(user.cohort ? [user.cohort] : []), ...staff.map((s) => s.cohort)])];
  return { ...user, roles: roles.length > 0 ? roles : ["guest"], cohorts };
}
