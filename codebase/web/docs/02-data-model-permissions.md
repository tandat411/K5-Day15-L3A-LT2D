# 02 · Data model và ma trận quyền

**Nguồn sự thật:**
- Schema: `src/db/schema.ts`
- Migration SQL: `drizzle/0000_init.sql`
- Ma trận quyền: `src/lib/permissions.ts`, đã có test

## 1. Quy ước

- **Khoá chính** là UUID (`gen_random_uuid()`).
- **Mọi bảng** có `created_at` và `updated_at`. `updated_at` tự cập nhật qua Drizzle `$onUpdate`.
- **Xoá mềm** (`deleted_at`) ở các bảng admin có thể "xoá" từ giao diện: `users`, `courses`, `locations`, `events`, `workshops`, `files`.
- **Thời gian** lưu dạng `timestamptz`. Riêng `events.timezone` giữ múi giờ để hiển thị.
- **Ảnh và file:** chỉ lưu `storage_key`; bytes nằm ở S3 hoặc `./uploads`. Không lưu base64 trong database.
- **Token tích hợp:** mã hoá AES-256-GCM (`*_enc`), nằm ở bảng `integration_accounts`, tách khỏi `users`.

## 2. Các bảng

| Nhóm | Bảng | Ghi chú chính |
|---|---|---|
| Auth (Better Auth) | `users`, `sessions`, `accounts`, `verifications` | Mật khẩu là hash trong `accounts.password` (provider `credential`) |
| RBAC | `roles`, `user_roles` | 7 role cố định. `user_roles` duy nhất theo (user, role), có `granted_by` |
| Học vụ | `semesters`, `courses`, `course_members`, `locations` | `course_members.member_role`: student / lecturer / mentor / lab_coach |
| Sự kiện | `event_types`, `events`, `event_assignees` | 5 loại: class, teaching, mentor_duty, workshop, office_hour. Ràng buộc `ends_at > starts_at`. Chống trùng: `(source, external_id)` khi đồng bộ, `import_key` khi import CSV |
| Workshop | `workshops`, `workshop_registrations` | Mỗi workshop gắn 1 sự kiện. Đăng ký duy nhất theo (workshop, user); trạng thái registered / waitlisted / cancelled |
| File | `files` | `storage_driver`, `storage_key`, `mime_type`, `size_bytes`, `purpose` |
| CSV | `csv_imports`, `csv_import_errors` | Lưu file gốc, file lỗi, trạng thái, số dòng tổng / thành công / lỗi, cách ghép cột (`column_mapping`) |
| Tích hợp | `integration_accounts`, `sync_jobs` | `sync_jobs` lưu số bản ghi tạo / cập nhật / bỏ qua, lỗi, thời gian |
| Thông báo | `notification_subscriptions`, `notification_preferences`, `notification_deliveries` (chống trùng + giới hạn tần suất) | FCM token duy nhất, có `revoked_at`. Tuỳ chọn theo loại và thời điểm nhắc |
| Audit | `audit_logs` | `actor_user_id`, `action`, `entity_type/id`, `metadata` (jsonb), `ip_address` |

```mermaid
erDiagram
  users ||--o{ user_roles : has
  roles ||--o{ user_roles : grants
  users ||--o{ course_members : joins
  courses ||--o{ course_members : has
  semesters ||--o{ courses : contains
  event_types ||--o{ events : types
  courses ||--o{ events : schedules
  locations ||--o{ events : hosts
  events ||--o{ event_assignees : assigns
  users ||--o{ event_assignees : assigned
  events ||--o| workshops : extends
  workshops ||--o{ workshop_registrations : receives
  users ||--o{ workshop_registrations : registers
  files ||--o{ csv_imports : source
  csv_imports ||--o{ csv_import_errors : reports
  users ||--o{ integration_accounts : connects
  integration_accounts ||--o{ sync_jobs : runs
  users ||--o{ notification_subscriptions : devices
  users ||--o| notification_preferences : prefers
  users ||--o{ audit_logs : acts
```

## 3. Ma trận quyền (MVP)

**Quy tắc:**
- **Admin** làm được mọi việc.
- **Các role khác** chỉ xem.
- **Ngoại lệ tự phục vụ** trên dữ liệu của chính mình: đăng ký workshop, cài thông báo của mình.

| Hành động | admin | staff | lecturer | mentor | lab_coach | student | guest |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| `event:read` (theo luật hiển thị bên dưới) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | chỉ công khai |
| `event:create/update/delete` | ✅ | — | — | — | — | — | — |
| `workshop:manage` | ✅ | — | — | — | — | — | — |
| `workshop:register` (cho chính mình) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| `notification:self` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| `user:read` | ✅ | ✅ | — | — | — | — | — |
| `user:manage`, `role:assign` | ✅ | — | — | — | — | — | — |
| `csv:import`, `file:upload` | ✅ | — | — | — | — | — | — |
| `integration:manage`, `notification:manage_system`, `audit:read` | ✅ | — | — | — | — | — | — |

**Luật hiển thị sự kiện** (`canViewEvent`, chạy ở server trước khi trả bất kỳ sự kiện nào):

| `visibility` | Ai thấy |
|---|---|
| `public` | Mọi người có `event:read`, kể cả guest |
| `internal` | Mọi người đã đăng nhập và không phải guest |
| `assigned` | Admin, staff, hoặc người có tên trong `event_assignees`, hoặc thành viên khoá học của sự kiện |

**Luật bổ sung:**
- **Không thu hồi được quyền admin cuối cùng** (`canRemoveRole`).
- **Role luôn đọc từ database** qua `src/lib/session.ts`, không tin role gửi từ client.
- **Không ai tự nâng role cho mình:** chỉ người có `role:assign` mới gọi được action cấp role.

## 4. Kiểm quyền ở đâu

| Lớp | Làm gì | Có đủ để bảo vệ dữ liệu không? |
|---|---|---|
| `src/proxy.ts` | Không có cookie phiên thì chuyển sang `/login` | **Không**. Đây chỉ là kiểm tra nhanh để trải nghiệm mượt hơn |
| Trang (Server Component) | `requireUser()` hoặc `requirePagePermission()`; thiếu quyền thì chuyển `/forbidden` | Có, cho việc đọc trang |
| Server Action / Route Handler | `requirePermission(action)`, rồi Zod, rồi ghi database, rồi `writeAudit` | **Có. Đây là lớp bắt buộc** |
| Database | Khoá ngoại, ràng buộc duy nhất, `CHECK ends_at > starts_at` | Bảo vệ tính toàn vẹn dữ liệu |

## 5. Audit log

| `action` | Khi nào | Trạng thái |
|---|---|---|
| `auth.login` | Tạo phiên đăng nhập (hook của Better Auth) | ✅ có |
| `user.create` · `role.grant` · `role.revoke` | Admin thay đổi | ✅ có |
| `event.create/update/delete` | Admin sửa lịch | ✅ có |
| `workshop.create/update/delete/register/cancel` · `file.upload/delete` | Workshop, ảnh | ✅ có |
| `csv.upload` · `csv.import` | Import CSV | ✅ có |
| `integration.connect/disconnect/settings` · `sync.run` · `notification.test` | Tích hợp, thông báo | ✅ có |
