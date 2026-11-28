// Khoá / level lists and the staff directory, read from the database. Pure rules: cohort-rules.ts.
import "server-only";
import { and, asc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { StaffPerson } from "@/lib/cohort-rules";

// Every khoá / level that exists: from students (import) and from staff assignments.
export async function cohortOptions(): Promise<{ cohorts: string[]; levels: string[] }> {
  const u = schema.users;
  const [own, staff, levels] = await Promise.all([
    db
      .selectDistinct({ c: u.cohort })
      .from(u)
      .where(and(isNotNull(u.cohort), isNull(u.deletedAt))),
    db.selectDistinct({ c: schema.staffCohorts.cohort }).from(schema.staffCohorts),
    db
      .selectDistinct({ l: u.level })
      .from(u)
      .where(and(isNotNull(u.level), isNull(u.deletedAt))),
  ]);
  const sort = (a: string, b: string) => a.localeCompare(b, "vi", { numeric: true });
  return {
    cohorts: [...new Set([...own, ...staff].map((r) => r.c!).filter(Boolean))].sort(sort),
    levels: levels
      .map((r) => r.l!)
      .filter(Boolean)
      .sort(sort),
  };
}

// Admins, staff, coaches, lab coaches, mentors — with their roles and the khoá they work with.
export async function staffDirectory(): Promise<StaffPerson[]> {
  const STAFF = ["admin", "staff", "lecturer", "mentor", "lab_coach"];
  const rows = await db
    .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, role: schema.roles.key })
    .from(schema.users)
    .innerJoin(schema.userRoles, eq(schema.userRoles.userId, schema.users.id))
    .innerJoin(schema.roles, eq(schema.userRoles.roleId, schema.roles.id))
    .where(and(isNull(schema.users.deletedAt), inArray(schema.roles.key, STAFF)))
    .orderBy(asc(schema.users.name));
  const people = new Map<string, StaffPerson>();
  for (const r of rows) {
    const p = people.get(r.id) ?? { id: r.id, name: r.name, email: r.email, roles: [], cohorts: [] };
    p.roles.push(r.role);
    people.set(r.id, p);
  }
  if (people.size) {
    const links = await db
      .select({ userId: schema.staffCohorts.userId, cohort: schema.staffCohorts.cohort })
      .from(schema.staffCohorts)
      .where(inArray(schema.staffCohorts.userId, [...people.keys()]));
    for (const l of links) people.get(l.userId)?.cohorts.push(l.cohort);
  }
  return [...people.values()];
}

// Names + emails of everyone who can run a session (for matching names read from a schedule image).
export async function cohortsDirectoryForImage(): Promise<{ name: string; email: string }[]> {
  return (await staffDirectory()).map((p) => ({ name: p.name, email: p.email }));
}
