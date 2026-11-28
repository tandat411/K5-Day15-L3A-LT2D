// Zod schemas for event input and calendar queries. Pure (no I/O) → unit-tested in event-schemas.test.ts.
import { z } from "zod";
import { cohortCode } from "@/lib/cohort-rules";
import { parseVnLocal } from "@/lib/datetime";

export const EVENT_TYPE_KEYS = ["class", "teaching", "mentor_duty", "workshop", "office_hour", "preclass"] as const;
export type EventTypeKey = (typeof EVENT_TYPE_KEYS)[number];
export const VISIBILITIES = ["public", "internal", "assigned"] as const;

// Role an assignee plays, derived from the event type (keeps the form short).
export const ASSIGNEE_ROLE_BY_TYPE = {
  class: "instructor",
  teaching: "instructor",
  mentor_duty: "mentor",
  workshop: "owner",
  office_hour: "instructor",
  preclass: "instructor",
} as const satisfies Record<EventTypeKey, "owner" | "instructor" | "mentor" | "lab_coach" | "attendee">;

const MAX_RANGE_DAYS = 62;
// Who it is for: khoá / level codes (empty = everyone). Duplicates removed.
const codes = z
  .array(cohortCode)
  .max(30)
  .default([])
  .transform((v) => [...new Set(v)]);
const optionalUuid = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : v))
  .pipe(z.string().uuid().optional());

// GET /api/events?from=…&to=…&types=class,workshop&courseId=…&locationId=…&mine=1
export const eventRangeQuery = z
  .object({
    from: z.coerce.date(),
    to: z.coerce.date(),
    types: z
      .string()
      .optional()
      .transform((v) => (v ? v.split(",").filter(Boolean) : []))
      .pipe(z.array(z.enum(EVENT_TYPE_KEYS))),
    courseId: optionalUuid.optional(),
    locationId: optionalUuid.optional(),
    userId: optionalUuid.optional(), // filter by person in charge (admin / staff only)
    mine: z
      .enum(["0", "1"])
      .optional()
      .transform((v) => v === "1"),
  })
  .refine((q) => q.to > q.from, { message: "Khoảng ngày không hợp lệ" })
  .refine((q) => q.to.getTime() - q.from.getTime() <= MAX_RANGE_DAYS * 86_400_000, {
    message: `Chỉ xem tối đa ${MAX_RANGE_DAYS} ngày một lần`,
  });
export type EventRangeQuery = z.infer<typeof eventRangeQuery>;

const vnDateTime = z.string().transform((v, ctx) => {
  const d = parseVnLocal(v);
  if (!d) {
    ctx.addIssue({ code: "custom", message: "Ngày giờ không hợp lệ" });
    return z.NEVER;
  }
  return d;
});

// Create / edit form (FormData → object). Times are Vietnam wall-clock from datetime-local inputs.
export const eventInput = z
  .object({
    typeKey: z.enum(EVENT_TYPE_KEYS, { message: "Chọn loại sự kiện" }),
    title: z.string().trim().min(3, "Tiêu đề quá ngắn").max(200),
    description: z.string().trim().max(2000).optional().default(""),
    startsAt: vnDateTime,
    endsAt: vnDateTime,
    courseId: optionalUuid.optional(),
    locationId: optionalUuid.optional(),
    onlineUrl: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(z.string().url("Link không hợp lệ").startsWith("https://", "Link phải bắt đầu bằng https://").optional()),
    visibility: z.enum(VISIBILITIES),
    assigneeIds: z.array(z.string().uuid()).max(50).default([]),
    cohorts: codes,
    levels: codes,
    // Empty = admin assigns; a number = that many coaches / mentors may sign up themselves.
    signupSlots: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? Number(v) : null))
      .pipe(z.number().int("Số người phải là số nguyên").min(1).max(50).nullable()),
    confirmConflicts: z
      .enum(["on"])
      .optional()
      .transform((v) => v === "on"),
  })
  .refine((e) => e.endsAt > e.startsAt, { message: "Giờ kết thúc phải sau giờ bắt đầu", path: ["endsAt"] })
  .refine((e) => e.endsAt.getTime() - e.startsAt.getTime() <= 7 * 86_400_000, {
    message: "Một sự kiện dài tối đa 7 ngày",
    path: ["endsAt"],
  });
export type EventInput = z.infer<typeof eventInput>;

// Workshop form = event fields (type fixed to "workshop") + capacity / registration settings.
export const workshopInput = z
  .object({
    title: z.string().trim().min(3, "Tiêu đề quá ngắn").max(200),
    summary: z.string().trim().max(300).optional().default(""),
    description: z.string().trim().max(4000).optional().default(""),
    startsAt: vnDateTime,
    endsAt: vnDateTime,
    locationId: optionalUuid.optional(),
    onlineUrl: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(z.string().url("Link không hợp lệ").startsWith("https://", "Link phải bắt đầu bằng https://").optional()),
    visibility: z.enum(VISIBILITIES),
    assigneeIds: z.array(z.string().uuid()).max(20).default([]),
    cohorts: codes,
    levels: codes,
    capacity: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? Number(v) : null))
      .pipe(z.number().int("Sức chứa phải là số nguyên").min(1, "Sức chứa ≥ 1").max(10000).nullable()),
    registrationOpen: z
      .enum(["on"])
      .optional()
      .transform((v) => v === "on"),
    registrationDeadline: z
      .string()
      .optional()
      .transform((v, ctx) => {
        if (!v) return null;
        const d = parseVnLocal(v);
        if (!d) {
          ctx.addIssue({ code: "custom", message: "Hạn đăng ký không hợp lệ" });
          return z.NEVER;
        }
        return d;
      }),
  })
  .refine((e) => e.endsAt > e.startsAt, { message: "Giờ kết thúc phải sau giờ bắt đầu", path: ["endsAt"] })
  .refine((e) => !e.registrationDeadline || e.registrationDeadline <= e.startsAt, {
    message: "Hạn đăng ký phải trước giờ bắt đầu",
    path: ["registrationDeadline"],
  });
export type WorkshopInput = z.infer<typeof workshopInput>;

const MULTI = new Set(["assigneeIds", "cohorts", "levels"]);

// FormData → plain object (keeps multi-value fields as arrays).
export function formDataToEventObject(form: FormData): Record<string, unknown> {
  const obj: Record<string, unknown> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value !== "string") continue;
    if (MULTI.has(key)) obj[key] = [...((obj[key] as string[]) ?? []), value];
    else obj[key] = value;
  }
  return obj;
}
