// Database schema (PostgreSQL, Drizzle ORM). One file on purpose: easy to read top to bottom.
// Conventions: UUID primary keys, created_at/updated_at on every table, deleted_at (soft delete)
// on tables an admin can "delete" from the UI. Times are timestamptz (stored UTC).
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};
const deletedAt = () => timestamp("deleted_at", { withTimezone: true });

// ---------------------------------------------------------------------------
// Auth tables (shape required by Better Auth; plural names via `usePlural: true`)
// ---------------------------------------------------------------------------
export const users = pgTable(
  "users",
  {
    id: id(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    // Program placement, set by admin (form or Excel import). Free text, normalised to upper case.
    studentCode: text("student_code").unique(), // mã số sinh viên / học viên (MSSV)
    cohort: text("cohort"), // khoá, e.g. "K5"
    level: text("level"), // level, e.g. "L3"
    ...timestamps,
    deletedAt: deletedAt(),
  },
  (t) => [index("users_cohort_level_idx").on(t.cohort, t.level)],
);

// Which khoá a coach / lab coach / mentor works with (a student's own khoá is users.cohort).
// Staff see and get assigned the events of these khoá; one person can be in several.
export const staffCohorts = pgTable(
  "staff_cohorts",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cohort: text("cohort").notNull(), // "K5" (upper case, same as users.cohort)
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("staff_cohorts_uq").on(t.userId, t.cohort), index("staff_cohorts_cohort_idx").on(t.cohort)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    ...timestamps,
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"), // hash only (Better Auth), never plain text
    ...timestamps,
  },
  (t) => [index("accounts_user_idx").on(t.userId)],
);

export const verifications = pgTable("verifications", {
  id: id(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ...timestamps,
});

// ---------------------------------------------------------------------------
// Roles (RBAC). Role keys are fixed in code: src/lib/permissions.ts
// ---------------------------------------------------------------------------
export const roles = pgTable("roles", {
  id: id(),
  key: text("key").notNull().unique(), // admin | staff | lecturer | mentor | lab_coach | student | guest
  name: text("name").notNull(),
  ...timestamps,
});

export const userRoles = pgTable(
  "user_roles",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    grantedBy: uuid("granted_by").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [uniqueIndex("user_roles_user_role_uq").on(t.userId, t.roleId)],
);

// ---------------------------------------------------------------------------
// Academic structure
// ---------------------------------------------------------------------------
export const semesters = pgTable("semesters", {
  id: id(),
  code: text("code").notNull().unique(), // e.g. "AI20K-K5-P1"
  name: text("name").notNull(),
  startsOn: timestamp("starts_on", { withTimezone: true }).notNull(),
  endsOn: timestamp("ends_on", { withTimezone: true }).notNull(),
  ...timestamps,
});

export const courses = pgTable("courses", {
  id: id(),
  code: text("code").notNull().unique(), // e.g. "L3A"
  name: text("name").notNull(),
  semesterId: uuid("semester_id").references(() => semesters.id, { onDelete: "set null" }),
  imageFileId: uuid("image_file_id"), // -> files.id (no FK to avoid a cycle; checked in code)
  ...timestamps,
  deletedAt: deletedAt(),
});

export const courseMemberRole = pgEnum("course_member_role", ["student", "lecturer", "mentor", "lab_coach"]);

// Who belongs to which course. Students see class events of their courses through this table.
export const courseMembers = pgTable(
  "course_members",
  {
    id: id(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    memberRole: courseMemberRole("member_role").notNull().default("student"),
    ...timestamps,
  },
  (t) => [uniqueIndex("course_members_uq").on(t.courseId, t.userId, t.memberRole)],
);

export const locations = pgTable("locations", {
  id: id(),
  code: text("code").notNull().unique(), // e.g. "H209"
  name: text("name").notNull(),
  building: text("building"),
  capacity: integer("capacity"),
  ...timestamps,
  deletedAt: deletedAt(),
});

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
export const eventTypes = pgTable("event_types", {
  id: id(),
  key: text("key").notNull().unique(), // class | teaching | mentor_duty | workshop | office_hour
  label: text("label").notNull(),
  color: text("color").notNull(), // soft colour used in the calendar
  ...timestamps,
});

export const eventVisibility = pgEnum("event_visibility", ["public", "internal", "assigned"]);
export const eventSource = pgEnum("event_source", ["manual", "csv", "outlook", "google", "discord"]);

export const events = pgTable(
  "events",
  {
    id: id(),
    eventTypeId: uuid("event_type_id")
      .notNull()
      .references(() => eventTypes.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description"),
    courseId: uuid("course_id").references(() => courses.id, { onDelete: "set null" }),
    locationId: uuid("location_id").references(() => locations.id, { onDelete: "set null" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    timezone: text("timezone").notNull().default("Asia/Ho_Chi_Minh"),
    recurrenceRule: text("recurrence_rule"), // RFC 5545 RRULE; expansion is future work
    onlineUrl: text("online_url"),
    visibility: eventVisibility("visibility").notNull().default("assigned"),
    source: eventSource("source").notNull().default("manual"),
    externalId: text("external_id"), // id in Outlook / Google / Discord, for idempotent sync
    importKey: text("import_key"), // stable key from CSV rows, for idempotent re-import
    // Shift sign-up: null = admin assigns people; N = up to N coaches / mentors may sign up themselves.
    signupSlots: integer("signup_slots"),
    // Who it is for (workshops, mentor duty, office hours are per khoá, not per class). Empty = everyone.
    cohorts: text("cohorts")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`), // khoá, e.g. {K5,K6}
    levels: text("levels")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`), // students only, e.g. {L3}
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
    deletedAt: deletedAt(),
  },
  (t) => [
    check("events_time_order", sql`${t.endsAt} > ${t.startsAt}`),
    uniqueIndex("events_external_uq").on(t.source, t.externalId),
    uniqueIndex("events_import_key_uq").on(t.importKey),
    index("events_starts_idx").on(t.startsAt),
    index("events_course_idx").on(t.courseId),
  ],
);

export const assigneeRole = pgEnum("assignee_role", ["owner", "instructor", "mentor", "lab_coach", "attendee"]);

// Admin assigns (pending) → the person accepts or declines with a reason. Self sign-ups start accepted.
export const assignmentStatus = pgEnum("assignment_status", ["pending", "accepted", "declined"]);

export const eventAssignees = pgTable(
  "event_assignees",
  {
    id: id(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleInEvent: assigneeRole("role_in_event").notNull(),
    status: assignmentStatus("status").notNull().default("pending"),
    selfSignup: boolean("self_signup").notNull().default(false),
    note: text("note"), // reason when declining
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("event_assignees_uq").on(t.eventId, t.userId, t.roleInEvent),
    index("event_assignees_user_idx").on(t.userId),
  ],
);

// ---------------------------------------------------------------------------
// Workshops (a workshop IS an event of type "workshop" + extra fields)
// ---------------------------------------------------------------------------
export const workshops = pgTable("workshops", {
  id: id(),
  eventId: uuid("event_id")
    .notNull()
    .unique()
    .references(() => events.id, { onDelete: "cascade" }),
  summary: text("summary"),
  coverFileId: uuid("cover_file_id"), // -> files.id
  capacity: integer("capacity"), // null = unlimited
  registrationOpen: boolean("registration_open").notNull().default(true),
  registrationDeadline: timestamp("registration_deadline", { withTimezone: true }),
  ...timestamps,
  deletedAt: deletedAt(),
});

export const registrationStatus = pgEnum("registration_status", ["registered", "waitlisted", "cancelled"]);

export const workshopRegistrations = pgTable(
  "workshop_registrations",
  {
    id: id(),
    workshopId: uuid("workshop_id")
      .notNull()
      .references(() => workshops.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: registrationStatus("status").notNull().default("registered"),
    ...timestamps,
  },
  (t) => [uniqueIndex("workshop_registrations_uq").on(t.workshopId, t.userId)],
);

// ---------------------------------------------------------------------------
// Files (bytes live in S3-compatible storage or ./uploads — never base64 in the DB)
// ---------------------------------------------------------------------------
export const filePurpose = pgEnum("file_purpose", [
  "workshop_cover",
  "mentor_avatar",
  "course_image",
  "csv_import",
  "csv_error_report",
  "schedule_image", // photo / screenshot of a schedule read by AI (admins only, like CSV uploads)
]);

export const files = pgTable("files", {
  id: id(),
  storageDriver: text("storage_driver").notNull(), // "s3" | "local"
  storageKey: text("storage_key").notNull().unique(),
  originalName: text("original_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  purpose: filePurpose("purpose").notNull(),
  uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
  ...timestamps,
  deletedAt: deletedAt(),
});

// ---------------------------------------------------------------------------
// CSV import
// ---------------------------------------------------------------------------
export const csvTemplate = pgEnum("csv_template", [
  "class_schedule",
  "teaching_schedule",
  "mentor_duty",
  "workshop",
  "office_hour",
  "user_accounts",
]);
export const csvImportStatus = pgEnum("csv_import_status", [
  "uploaded",
  "validating",
  "previewed",
  "importing",
  "completed",
  "failed",
]);

export const csvImports = pgTable("csv_imports", {
  id: id(),
  template: csvTemplate("template").notNull(),
  fileId: uuid("file_id")
    .notNull()
    .references(() => files.id, { onDelete: "restrict" }),
  errorFileId: uuid("error_file_id").references(() => files.id, { onDelete: "set null" }),
  uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
  status: csvImportStatus("status").notNull().default("uploaded"),
  columnMapping: jsonb("column_mapping").$type<Record<string, string>>(),
  totalRows: integer("total_rows").notNull().default(0),
  successRows: integer("success_rows").notNull().default(0),
  errorRows: integer("error_rows").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  ...timestamps,
});

export const csvImportErrors = pgTable(
  "csv_import_errors",
  {
    id: id(),
    importId: uuid("import_id")
      .notNull()
      .references(() => csvImports.id, { onDelete: "cascade" }),
    rowNumber: integer("row_number").notNull(),
    column: text("column"),
    message: text("message").notNull(),
    rawRow: jsonb("raw_row").$type<Record<string, string>>(),
    ...timestamps,
  },
  (t) => [index("csv_import_errors_import_idx").on(t.importId)],
);

// ---------------------------------------------------------------------------
// Integrations (tokens are encrypted at rest, never sent to the client)
// ---------------------------------------------------------------------------
export const integrationProvider = pgEnum("integration_provider", ["microsoft", "google", "discord"]);
export const integrationStatus = pgEnum("integration_status", ["active", "expired", "revoked", "error"]);

export const integrationAccounts = pgTable(
  "integration_accounts",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: integrationProvider("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    accessTokenEnc: text("access_token_enc"), // AES-256-GCM, key = INTEGRATION_TOKEN_KEY
    refreshTokenEnc: text("refresh_token_enc"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    scopes: text("scopes"),
    status: integrationStatus("status").notNull().default("active"),
    // How synced events appear. "assigned" (default) = only the connecting admin + admin/staff,
    // so a personal calendar is never published by accident.
    defaultEventType: text("default_event_type").notNull().default("class"),
    defaultVisibility: eventVisibility("default_visibility").notNull().default("assigned"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex("integration_accounts_uq").on(t.provider, t.providerAccountId)],
);

export const syncTrigger = pgEnum("sync_trigger", ["schedule", "manual"]);
export const syncStatus = pgEnum("sync_status", ["queued", "running", "completed", "failed"]);

export const syncJobs = pgTable("sync_jobs", {
  id: id(),
  integrationAccountId: uuid("integration_account_id").references(() => integrationAccounts.id, {
    onDelete: "set null",
  }),
  provider: integrationProvider("provider").notNull(),
  trigger: syncTrigger("trigger").notNull(),
  status: syncStatus("status").notNull().default("queued"),
  createdCount: integer("created_count").notNull().default(0),
  updatedCount: integer("updated_count").notNull().default(0),
  skippedCount: integer("skipped_count").notNull().default(0),
  errorMessage: text("error_message"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  ...timestamps,
});

// ---------------------------------------------------------------------------
// Notifications (Firebase Cloud Messaging web push)
// ---------------------------------------------------------------------------
export const notificationSubscriptions = pgTable(
  "notification_subscriptions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    fcmToken: text("fcm_token").notNull().unique(),
    userAgent: text("user_agent"),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("notification_subscriptions_user_idx").on(t.userId)],
);

export const notificationPreferences = pgTable("notification_preferences", {
  id: id(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  classReminder: boolean("class_reminder").notNull().default(true),
  mentorDuty: boolean("mentor_duty").notNull().default(true),
  workshop: boolean("workshop").notNull().default(true),
  officeHour: boolean("office_hour").notNull().default(true),
  remindBeforeMinutes: integer("remind_before_minutes")
    .array()
    .notNull()
    .default(sql`'{30}'::integer[]`), // 15 | 30 | 60 | 1440
  ...timestamps,
});

// One row per (user, event, reminder offset) actually sent → dedupe + rate limiting.
export const notificationDeliveries = pgTable(
  "notification_deliveries",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    offsetMinutes: integer("offset_minutes").notNull(), // 15 | 30 | 60 | 1440, 0 = test message
    devicesSent: integer("devices_sent").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("notification_deliveries_uq").on(t.userId, t.eventId, t.offsetMinutes),
    index("notification_deliveries_user_time_idx").on(t.userId, t.createdAt),
  ],
);

// ---------------------------------------------------------------------------
// Schedule assistant ("Hỏi lịch"): class announcements the AI reads, one row per question
// (cost / rate limit, no question text), and drafts for admin when official sources disagree.
// ---------------------------------------------------------------------------
export const announcementChannel = pgEnum("announcement_channel", ["discord", "phoenix", "email", "zalo", "other"]);

export const announcements = pgTable(
  "announcements",
  {
    id: id(),
    channel: announcementChannel("channel").notNull(),
    official: boolean("official").notNull().default(true), // false = a student's message, never a source
    author: text("author").notNull(),
    postedAt: timestamp("posted_at", { withTimezone: true }).notNull(),
    courseId: uuid("course_id").references(() => courses.id, { onDelete: "cascade" }), // null = every class
    cohorts: text("cohorts")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`), // khoá; empty = every khoá
    content: text("content").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
    deletedAt: deletedAt(),
  },
  (t) => [index("announcements_posted_idx").on(t.postedAt), index("announcements_course_idx").on(t.courseId)],
);

export const assistantRequests = pgTable(
  "assistant_requests",
  {
    id: id(),
    // who asked / pressed the button; null = the system (e.g. AI notes for a lesson from the gateway)
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    targetUserId: uuid("target_user_id").references(() => users.id, { onDelete: "set null" }), // whose schedule
    provider: text("provider").notNull(), // gemini | openai | anthropic | fake
    model: text("model"),
    tokensIn: integer("tokens_in").notNull().default(0), // from the API usage block, never estimated
    tokensOut: integer("tokens_out").notNull().default(0),
    latencyMs: integer("latency_ms").notNull().default(0),
    feature: text("feature").notNull().default("ask"), // ask (Hỏi lịch) | image (đọc ảnh lịch khi nhập)
    outcome: text("outcome").notNull(), // ai | fallback_* | off | budget | fake (image: ai | no_rows | error)
    violations: jsonb("violations").$type<string[]>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("assistant_requests_user_time_idx").on(t.userId, t.createdAt)],
);

// System settings an admin changes in the app (one row per area, e.g. "ai"). Secrets never go here:
// API keys stay in .env.
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const escalationStatus = pgEnum("escalation_status", ["pending", "resolved", "dismissed"]);

export const assistantEscalations = pgTable(
  "assistant_escalations",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }), // the student who asked
    eventId: uuid("event_id").references(() => events.id, { onDelete: "set null" }),
    reason: text("reason").notNull(),
    draft: text("draft").notNull(), // AI/code-written draft, NOT sent anywhere until an admin acts
    status: escalationStatus("status").notNull().default("pending"),
    resolution: text("resolution"),
    resolvedBy: uuid("resolved_by").references(() => users.id, { onDelete: "set null" }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("assistant_escalations_status_idx").on(t.status, t.createdAt)],
);

// ---------------------------------------------------------------------------
// Notices: admin → users (info, "please register" with an external form link, schedule change).
// Shown only to the audience, only between startsAt and endsAt. Forms themselves live elsewhere;
// users mark "đã đăng ký xong" themselves, which stops their reminders.
// ---------------------------------------------------------------------------
export const noticeKind = pgEnum("notice_kind", ["info", "registration", "schedule_change"]);
export const noticeImportance = pgEnum("notice_importance", ["normal", "important", "urgent"]);
export type Audience = { cohorts: string[]; levels: string[]; courseIds: string[]; roles: string[] }; // empty = everyone

export const notices = pgTable(
  "notices",
  {
    id: id(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    kind: noticeKind("kind").notNull().default("info"),
    importance: noticeImportance("importance").notNull().default("normal"),
    linkUrl: text("link_url"), // external form (https only)
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    audience: jsonb("audience").$type<Audience>().notNull(),
    pinned: boolean("pinned").notNull().default(false),
    push: boolean("push").notNull().default(true),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
    deletedAt: deletedAt(),
  },
  (t) => [index("notices_window_idx").on(t.startsAt, t.endsAt)],
);

export const noticeReceipts = pgTable(
  "notice_receipts",
  {
    id: id(),
    noticeId: uuid("notice_id")
      .notNull()
      .references(() => notices.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    seenAt: timestamp("seen_at", { withTimezone: true }),
    doneAt: timestamp("done_at", { withTimezone: true }), // "Tôi đã đăng ký xong"
    ...timestamps,
  },
  (t) => [uniqueIndex("notice_receipts_uq").on(t.noticeId, t.userId)],
);

// Every push goes through this outbox: quiet hours (23:00–07:00) shift sendAfter, the dedupe key
// stops repeats, and the worker merges several due messages for one person into a digest.
export const notificationOutbox = pgTable(
  "notification_outbox",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    url: text("url").notNull(),
    dedupeKey: text("dedupe_key").notNull().unique(),
    sendAfter: timestamp("send_after", { withTimezone: true }).notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notification_outbox_due_idx").on(t.sentAt, t.sendAfter)],
);

// ---------------------------------------------------------------------------
// Audit log (append-only from the app's point of view)
// ---------------------------------------------------------------------------
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(), // e.g. "auth.login", "role.grant", "event.update"
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ipAddress: text("ip_address"),
    ...timestamps,
  },
  (t) => [index("audit_logs_created_idx").on(t.createdAt), index("audit_logs_actor_idx").on(t.actorUserId)],
);

// ---------------------------------------------------------------------------
// Pre-class lessons ("Học trước"): pushed in through the gateway (/api/integrations/preclass/webhook,
// e.g. from preclass-online.com via Make / Zapier / Apps Script) or pasted by an admin / coach.
// Each lesson becomes a "preclass" calendar event for its khoá and gets AI key points + YouTube searches.
// ---------------------------------------------------------------------------
export const lessonSource = pgEnum("lesson_source", ["preclass", "manual"]);
export const lessonAiStatus = pgEnum("lesson_ai_status", ["pending", "done", "failed", "off"]);

export type LessonSearch = { query: string; why: string };

export const lessons = pgTable(
  "lessons",
  {
    id: id(),
    source: lessonSource("source").notNull(),
    externalId: text("external_id").notNull(), // id in the source system (manual: generated)
    title: text("title").notNull(),
    url: text("url"), // https link to the lesson in the source system
    content: text("content"), // plain text from the source / pasted (AI input), ≤ 20k chars
    contentHash: text("content_hash").notNull(), // title + url + content + dates → "updated" detection
    cohorts: text("cohorts")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`), // khoá; empty = every khoá
    levels: text("levels")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    availableAt: timestamp("available_at", { withTimezone: true }).notNull(),
    // When the pre-class study is scheduled (shown on the calendar). Not a deadline. Null = only the notice
    // date (availableAt) is known.
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    eventId: uuid("event_id").references(() => events.id, { onDelete: "set null" }),
    version: integer("version").notNull().default(1), // +1 each time the source changes the lesson
    // AI part (shown to students labelled "AI gợi ý"; admins can hide it or run it again)
    aiStatus: lessonAiStatus("ai_status").notNull().default("pending"),
    aiSummary: text("ai_summary"),
    aiKeywords: jsonb("ai_keywords").$type<string[]>(),
    aiSearches: jsonb("ai_searches").$type<LessonSearch[]>(),
    aiModel: text("ai_model"),
    aiAt: timestamp("ai_at", { withTimezone: true }),
    aiHidden: boolean("ai_hidden").notNull().default(false),
    aiReports: integer("ai_reports").notNull().default(0), // "báo nội dung AI sai" clicks
    hidden: boolean("hidden").notNull().default(false),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("lessons_source_external_uq").on(t.source, t.externalId),
    index("lessons_available_idx").on(t.availableAt),
  ],
);

// "Đọc ảnh lịch": the table the AI read from a schedule image, kept so an admin can check and fix it
// next to the original image before it becomes import drafts (one per event type).
export type ImageDraftRow = {
  id: string;
  type: "class" | "office_hour" | "workshop" | "mentor_duty";
  title: string;
  date: string; // DD/MM/YYYY
  start: string; // HH:MM
  end: string;
  people: string[]; // names as written in the image
  room: string;
  link: string;
  course: string; // lớp code, class rows
  note: string;
};

export const imageDrafts = pgTable("image_drafts", {
  id: id(),
  imageFileId: uuid("image_file_id").references(() => files.id, { onDelete: "set null" }),
  rows: jsonb("rows").$type<ImageDraftRow[]>().notNull(),
  columns: jsonb("columns").$type<string[]>(), // column titles seen in the image
  notes: text("notes"), // what the AI found unclear
  model: text("model"),
  importIds: jsonb("import_ids").$type<string[]>(), // drafts created from it
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  ...timestamps,
});
