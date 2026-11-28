import "server-only";
import { asc, isNotNull, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { ROLE_KEYS } from "@/lib/permissions";
import { roleLabel } from "@/lib/role-labels";
import type { AudienceOptions } from "./notice-form";

// Choices for the audience picker: the khóa / level values that exist, classes, roles.
export async function audienceOptions(): Promise<AudienceOptions> {
  const u = schema.users;
  const [cohorts, levels, courses] = await Promise.all([
    db.selectDistinct({ v: u.cohort }).from(u).where(isNotNull(u.cohort)).orderBy(asc(u.cohort)),
    db.selectDistinct({ v: u.level }).from(u).where(isNotNull(u.level)).orderBy(asc(u.level)),
    db
      .select({ id: schema.courses.id, code: schema.courses.code })
      .from(schema.courses)
      .where(isNull(schema.courses.deletedAt))
      .orderBy(asc(schema.courses.code)),
  ]);
  return {
    cohorts: cohorts.map((c) => c.v!),
    levels: levels.map((l) => l.v!),
    courses,
    roles: ROLE_KEYS.filter((k) => k !== "guest").map((k) => ({ key: k, label: roleLabel(k) })),
  };
}
