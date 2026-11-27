// Local development seed. Idempotent: safe to run many times.
// Creates roles, event types, sample course/rooms, one admin + one demo user per role,
// and a few sample events around "today". NEVER run against production.
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { env } from "@/lib/env";
import type { RoleKey } from "@/lib/permissions";
import { createCredentialUser } from "@/lib/users";

const ROLES: { key: RoleKey; name: string }[] = [
  { key: "admin", name: "Admin" },
  { key: "staff", name: "Staff" },
  { key: "lecturer", name: "Giảng viên" },
  { key: "mentor", name: "Mentor" },
  { key: "lab_coach", name: "Lab coach" },
  { key: "student", name: "Sinh viên" },
  { key: "guest", name: "Khách" },
];

const EVENT_TYPES = [
  { key: "class", label: "Lớp học", color: "#E6EAF4" },
  { key: "teaching", label: "Lịch dạy", color: "#E8F2EC" },
  { key: "mentor_duty", label: "Mentor duty", color: "#F3ECF7" },
  { key: "workshop", label: "Workshop", color: "#FBEEEE" },
  { key: "office_hour", label: "Office hour", color: "#FDF5E1" },
];

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Thiếu ${name} trong .env (xem .env.example)`);
  return value;
}

// Today at hh:mm Vietnam time (UTC+7), shifted by `dayOffset` days.
function at(dayOffset: number, hh: number, mm = 0): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + dayOffset);
  d.setUTCHours(hh - 7, mm, 0, 0);
  return d;
}

async function main() {
  if (env().NODE_ENV === "production") throw new Error("Không chạy seed trên production.");

  await db.insert(schema.roles).values(ROLES).onConflictDoNothing();
  await db.insert(schema.eventTypes).values(EVENT_TYPES).onConflictDoNothing();

  const [semester] = await db
    .insert(schema.semesters)
    .values({ code: "DEMO-2026-T3", name: "Học kỳ demo", startsOn: at(-30, 0), endsOn: at(60, 0) })
    .onConflictDoUpdate({ target: schema.semesters.code, set: { name: "Học kỳ demo" } })
    .returning();
  const [course] = await db
    .insert(schema.courses)
    .values({ code: "DEMO-L3A", name: "Lớp demo L3A", semesterId: semester.id })
    .onConflictDoUpdate({ target: schema.courses.code, set: { name: "Lớp demo L3A" } })
    .returning();
  await db
    .insert(schema.locations)
    .values([
      { code: "H209", name: "Phòng H2-209", building: "H2" },
      { code: "H201", name: "Phòng H2-201", building: "H2" },
      { code: "C401", name: "Phòng C401", building: "C" },
    ])
    .onConflictDoNothing();
  const [room] = await db.select().from(schema.locations).where(eq(schema.locations.code, "H209"));

  const admin = await createCredentialUser(db, {
    name: "Quản trị viên",
    email: required("SEED_ADMIN_EMAIL"),
    password: required("SEED_ADMIN_PASSWORD"),
    roles: ["admin"],
  });

  const demoPassword = required("SEED_DEMO_PASSWORD");
  const demo: Record<string, string> = {};
  for (const key of ["staff", "lecturer", "mentor", "lab_coach", "student"] as RoleKey[]) {
    const u = await createCredentialUser(db, {
      name: `Demo ${key}`,
      email: `${key}@demo.local`,
      password: demoPassword,
      roles: [key],
    });
    demo[key] = u.id;
  }

  await db
    .insert(schema.courseMembers)
    .values([
      { courseId: course.id, userId: demo.student, memberRole: "student" },
      { courseId: course.id, userId: demo.lecturer, memberRole: "lecturer" },
    ])
    .onConflictDoNothing();

  const types = Object.fromEntries((await db.select().from(schema.eventTypes)).map((t) => [t.key, t.id]));
  const sample = [
    {
      importKey: "seed:class-1",
      eventTypeId: types.class,
      title: "LEC — Nhập môn AI",
      startsAt: at(1, 9),
      endsAt: at(1, 13),
      visibility: "assigned" as const,
      courseId: course.id,
    },
    {
      importKey: "seed:class-2",
      eventTypeId: types.class,
      title: "LAB — Thực hành agent",
      startsAt: at(1, 14),
      endsAt: at(1, 18),
      visibility: "assigned" as const,
      courseId: course.id,
    },
    {
      importKey: "seed:duty-1",
      eventTypeId: types.mentor_duty,
      title: "Mentor duty — phòng lab",
      startsAt: at(2, 14),
      endsAt: at(2, 18),
      visibility: "assigned" as const,
      courseId: null,
    },
    {
      importKey: "seed:oh-1",
      eventTypeId: types.office_hour,
      title: "Office hour Track A",
      startsAt: at(2, 20),
      endsAt: at(2, 21),
      visibility: "internal" as const,
      courseId: null,
      onlineUrl: "https://meet.example/office-hour",
    },
    {
      importKey: "seed:ws-1",
      eventTypeId: types.workshop,
      title: "Workshop: Pitching cho demo",
      startsAt: at(3, 9, 30),
      endsAt: at(3, 11),
      visibility: "public" as const,
      courseId: null,
    },
  ];
  for (const e of sample) {
    await db
      .insert(schema.events)
      .values({ ...e, locationId: e.onlineUrl ? null : room.id, source: "manual", createdBy: admin.id })
      .onConflictDoNothing();
  }
  const [duty] = await db.select().from(schema.events).where(eq(schema.events.importKey, "seed:duty-1"));
  await db
    .insert(schema.eventAssignees)
    .values({ eventId: duty.id, userId: demo.mentor, roleInEvent: "mentor" })
    .onConflictDoNothing();
  const [ws] = await db.select().from(schema.events).where(eq(schema.events.importKey, "seed:ws-1"));
  await db
    .insert(schema.workshops)
    .values({ eventId: ws.id, summary: "Luyện pitch 2 phút cho demo.", capacity: 40 })
    .onConflictDoNothing();

  console.log(
    "Seed xong. Admin:",
    process.env.SEED_ADMIN_EMAIL,
    "· demo: <role>@demo.local (mật khẩu = SEED_DEMO_PASSWORD)",
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
