// Khoá (cohort) and level — pure helpers shared by forms, import and pages. Unit-tested in cohort-rules.test.ts.
// A student belongs to one khoá (users.cohort, loaded by import). Coaches, lab coaches and mentors work with
// one or more khoá (staff_cohorts). Workshops, mentor duty and office hours are planned per khoá (events.cohorts),
// usually online, and assigned to named people — not tied to a class (lớp).
import { z } from "zod";

export const normalizeCode = (v: string) => v.trim().toUpperCase().replace(/\s+/g, "");
const CODE = /^[A-Z0-9][A-Z0-9_.-]{0,19}$/;

export const cohortCode = z
  .string()
  .transform(normalizeCode)
  .pipe(z.string().regex(CODE, "Mã khoá / level chỉ gồm chữ, số, - _ . (VD K5, L3)"));

// "K5, k6;K7" → ["K5","K6","K7"] (import cells, query strings)
export function splitCodes(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return [
    ...new Set(
      raw
        .split(/[,;|/]+/)
        .map(normalizeCode)
        .filter((c) => CODE.test(c)),
    ),
  ];
}

// Event types planned per khoá (audience = khoá / level, people = named staff). Class / teaching stay per lớp.
export const PER_COHORT_TYPES = ["workshop", "mentor_duty", "office_hour", "preclass"] as const;
export const isPerCohortType = (key: string) => (PER_COHORT_TYPES as readonly string[]).includes(key);

// Team groups on the users page and in people pickers. "lecturer" is the coach role.
export const TEAM_GROUPS = [
  { key: "lecturer", label: "Coach" },
  { key: "lab_coach", label: "Lab coach" },
  { key: "mentor", label: "Mentor" },
  { key: "admin", label: "Admin" },
  { key: "staff", label: "Staff" },
] as const;

export type StaffPerson = { id: string; name: string; email: string; roles: string[]; cohorts: string[] };

// Picker order: people who work with one of the chosen khoá first (none chosen = everyone is a match).
export function matchesCohorts(person: Pick<StaffPerson, "cohorts" | "roles">, chosen: readonly string[]): boolean {
  if (!chosen.length) return true;
  if (person.roles.includes("admin") || person.roles.includes("staff")) return true;
  return person.cohorts.some((c) => chosen.includes(c));
}

export function describeCohorts(cohorts: readonly string[], levels: readonly string[] = []): string {
  const who = cohorts.length ? `Khoá ${cohorts.join(", ")}` : "Mọi khoá";
  return levels.length ? `${who} · Level ${levels.join(", ")}` : who;
}
