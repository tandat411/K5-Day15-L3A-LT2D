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
