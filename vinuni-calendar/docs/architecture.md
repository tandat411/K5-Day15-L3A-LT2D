# Architecture, permissions and QA

## Information architecture

```text
/login
/dashboard                 role-scoped calendar, next activities
/events/new                staff/admin event form
/events/[id]                authorized event detail and cancel
/workshops                  public/assigned workshop list and registration
/settings/notifications    reminder preferences and FCM device enrollment
/admin/users                admin account and role management
/admin/import               CSV preview, import history, error export
/admin/integrations         provider connection readiness
```

## Data flow

```text
Browser → Server Component / Server Action → requireRole() → Zod → Prisma → PostgreSQL
                                             ↓
                                         AuditLog
CSV upload → validate/preview → private MinIO or ./uploads → commit or SyncJob
SyncJob → PostgreSQL worker (SKIP LOCKED) → idempotent import → import results/errors
```

The browser never receives OAuth secrets, database credentials or private integration tokens. Calendar events are queried on the server using `visibility` and explicit assignees. Public events can be listed; assigned events require a matching user ID; staff/admin are currently global operators in this prototype.

## Permission matrix

| Action | Guest | Student | Lecturer | Mentor / lab coach | Staff | Admin |
|---|---:|---:|---:|---:|---:|---:|
| View public events/workshops | Later | Yes | Yes | Yes | Yes | Yes |
| View assigned/private event | No | Own assignment | Own assignment | Own assignment | All in MVP | All |
| Register public workshop | No | Yes | Yes | Yes | Yes | Yes |
| Create/cancel event, import CSV | No | No | No | No | Yes | Yes |
| Manage users and roles | No | No | No | No | No | Yes |
| Configure integrations | No | No | No | No | No | Yes |

Every action that writes data validates the current server session and role; hidden UI is not an authorization boundary. Users cannot self-assign or change their role.

## Schema overview

`User`, `Session`, `Account`, `Verification` support Better Auth. `Role` and `UserRole` define application authorization. `Course`, `Semester`, `Location`, `EventType`, `Event`, `EventAssignee`, `Workshop`, and `WorkshopRegistration` hold scheduling data. `StoredFile` stores references to MinIO/local objects. `CsvImport` and `CsvImportError` preserve import outcomes. `IntegrationAccount`, `SyncJob`, `NotificationSubscription`, `NotificationPreference`, and `AuditLog` prepare integration and operations.

Primary keys are UUIDs except opaque Better Auth IDs. Events use soft cancellation plus `deletedAt`; external source IDs are unique when supplied. Store timestamps as UTC instants and retain an IANA timezone on each event.

## Server actions / routes

| Operation | Entry point | Validation / authorization |
|---|---|---|
| Login/session | Better Auth `/api/auth/*` | Better Auth session cookies |
| Create event | `createEvent` | Staff/admin, Zod, event time and assignee lookup |
| Cancel event | `cancelEvent` | Staff/admin, UUID and audit record |
| Change role/create user | `updateUserRole`, `createUser` | Admin only; cannot remove own admin role through this form |
| Preview/import CSV | `previewCsv`, `commitCsv` | Staff/admin; Papa Parse + Zod; import owner check; duplicate-safe external ID |
| Export row errors | `GET /api/admin/imports/:id/errors` | Staff/admin, formula-safe CSV output, no-store response |
| Serve workshop cover | `GET /api/files/:id` | Authenticated; public/assigned/admin visibility check |
| Register workshop | `registerWorkshop` | Authenticated, open registration, date/capacity check, unique registration |
| Save push token/preferences | notification server actions | Current user only; Zod token bounds |

## Text wireframes

```text
Login:       VinUni Campus story panel | email + password form | local demo users
Dashboard:   role rail | date heading | 4 compact metrics | month/week/day/list calendar + upcoming agenda
Event form:  title, type, start/end, timezone, location/link, assignee, course, visibility, description, cover
Workshop:    cover + title + time/location + capacity + register state
CSV import:  file picker → row-count preview → errors table → import valid rows → CSV error export
Admin:       people/roles table | import history | provider readiness cards
```

## Background work

PostgreSQL is adequate for this MVP queue. The worker claims one queued row with `FOR UPDATE SKIP LOCKED`; CSV imports above 200 lines run in the worker. Sync and notification handlers remain disabled until OAuth/FCM configuration and retry/conflict behavior are implemented. Redis is deliberately omitted.

## Manual QA checklist

### Student

- [ ] Sign in and see only public and assigned events.
- [ ] Switch calendar month/week/day/list and filter event type.
- [ ] Open an event and see time/location/source information; unrelated private event returns not found.
- [ ] Register for an open workshop; full/closed/expired workshop cannot register twice.
- [ ] Save reminder preferences; browser push shows permission/configuration state.

### Lecturer / mentor / lab coach

- [ ] Sign in and see assigned duties/workshops/teaching only plus public activity.
- [ ] Direct URL to another user's private duty does not reveal its details.
- [ ] No write controls are available; server actions still reject a crafted request.

### Staff

- [ ] Create event with valid times, location and assignee; reject end-before-start and unknown assignee.
- [ ] Cancel event and confirm audit entry; canceled activity disappears from calendar.
- [ ] Preview CSV with valid/invalid rows; do not import until confirmation.
- [ ] Import partial valid rows; download row-error CSV; retry does not duplicate events.
- [ ] More than 200 rows moves to worker and status progresses to completed/failed.

### Admin

- [ ] Create accounts and assign roles; attempts to change own role are rejected.
- [ ] All role changes/imports/event changes write audit records.
- [ ] Integrations remain clearly unconfigured until credentials are present.
- [ ] Credentials and tokens never appear in rendered HTML or API responses.

### Files and PWA

- [ ] Reject non-CSV, oversized CSV and invalid encodings.
- [ ] Reject unsupported/oversized cover image; private cover route checks event access.
- [ ] Manifest loads and install prompt appears when browser supports it.
- [ ] Offline fallback appears without caching private calendar/API responses.
- [ ] Test mobile Safari/Chrome Android plus keyboard focus, labels and error announcements.

## Test matrix

Business validation: Vitest for CSV rows, event time validation and role predicates. Database/API tests should run against PostgreSQL, including unauthorized reads/mutations, user/assignee boundaries, capacity race, duplicate imports and audit writes. This repository currently includes the CSV parser unit tests; a live database integration suite is a remaining QA task.
