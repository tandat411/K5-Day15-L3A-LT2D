# 03 · API, Server Actions và luật phân quyền

**Mỗi mutation đi theo đúng một đường:**

**UI (form) → Server Action → `requirePermission()` → Zod `safeParse` → ghi database → `writeAudit()` → `revalidatePath()` → trả `{ ok, message }`**

Không có lớp service, repository hay factory ở giữa. Logic thuần (có thể test) tách ra `src/lib/*.ts`.

**Kết quả trả về** là `{ ok: boolean; message: string }` bằng tiếng Việt, hiện lên bằng toast. Riêng lỗi đăng nhập được giữ chung chung, để không lộ email nào đã có tài khoản.

## Đã làm (Milestone 0–1)

| Đường dẫn / Action | Vào | Quyền | Ghi chú |
|---|---|---|---|
| `GET/POST /api/auth/*` | Better Auth | công khai | Đăng nhập bằng email; **đăng ký công khai bị tắt**; giới hạn 30 lần / 60 giây |
| `GET /api/health` | — | công khai | `{status, db}`; không lộ thông tin nhạy cảm |
| `createUser` (`admin/users/actions.ts`) | `name, email, password ≥ 10, roleKey` | `role:assign` | Hash mật khẩu bằng Better Auth; trùng email thì báo lỗi; audit `user.create` |
| `grantRole` | `userId (uuid), roleKey (enum)` | `role:assign` | Kiểm người dùng tồn tại; không tạo trùng; audit `role.grant` |
| `revokeRole` | `userId, roleKey` | `role:assign` | Chặn thu hồi admin cuối cùng; audit `role.revoke` |

## Milestone 2–6 (đã làm, 28/11)

Các dòng dưới đây đã có code. Tên thực tế:
- `calendar/actions.ts`: `saveEvent`, `deleteEvent`.
- `workshops/actions.ts`: `saveWorkshop`, `deleteWorkshop`, `registerWorkshop`, `cancelRegistration`.
- `admin/media/actions.ts`: `uploadMedia`, `deleteMedia`.
- `admin/import/actions.ts`: `uploadCsv`, `previewCsv`, `commitCsv`.
- `admin/integrations/actions.ts`: `connectDiscordAction`, `syncNow`, `disconnect`, `updateSettings`.
- `profile/actions.ts`: `saveSubscription`, `removeSubscription`, `savePreferences`, `sendTestToMe`.
- Route: `/api/events`, `/api/files/[id]`, `/api/integrations/[provider]/{connect,callback}`.

| Action / Route | Vào (Zod) | Quyền | Xử lý quan trọng |
|---|---|---|---|
| `listEvents(range, filters)` | `from, to (≤ 62 ngày), types[], courseId?, locationId?, userId?` | `event:read` | Lọc theo `canViewEvent` **trong câu SQL** (join `event_assignees`, `course_members`); không lọc ở client |
| `getEvent(id)` | uuid | `event:read` + `canViewEvent` | 404 nếu không có quyền (không trả 403, để không lộ sự kiện có tồn tại) |
| `createEvent / updateEvent` | type, title, startsAt < endsAt, timezone, locationId? \| onlineUrl (https), visibility, assignees[] | `event:create/update` | Cảnh báo trùng phòng hoặc trùng người phụ trách trong cùng khung giờ |
| `deleteEvent` | id | `event:delete` | Xoá mềm; UI có bước xác nhận |
| `upsertWorkshop` | event fields + summary, capacity ≥ 1, deadline, coverFileId | `workshop:manage` | — |
| `registerWorkshop / cancelRegistration` | workshopId | `workshop:register` | Transaction + khoá dòng (`SELECT … FOR UPDATE`); hết chỗ thì vào hàng chờ; một người một lượt đăng ký |
| `POST /api/files` (multipart) | file ≤ 5 MB, `image/jpeg/png/webp` | `file:upload` | Kiểm magic bytes, không chỉ đuôi file; key ngẫu nhiên; audit `file.upload` |
| `GET /api/files/[id]` | id | theo đối tượng sở hữu file | Ảnh workshop công khai thì ai cũng xem được; file CSV chỉ admin tải |
| `uploadCsv` | file `.csv` ≤ 10 MB, template | `csv:import` | Lưu file gốc, tạo `csv_imports`, đưa job `csv-import` vào hàng đợi (pg-boss) |
| `previewCsv(importId, mapping)` | mapping cột | `csv:import` | Papa Parse + Zod theo từng dòng; trả 50 dòng đầu và lỗi |
| `commitCsv(importId)` | id | `csv:import` | Job nền nhập các dòng hợp lệ; `import_key` = băm (template + các cột khoá) nên chạy lại không tạo trùng |
| `GET /api/integrations/[provider]/callback` | OAuth code + state | `integration:manage` | Kiểm `state`; mã hoá token; chỉ xin scope tối thiểu |
| `runSync(provider)` | provider | `integration:manage` | Tạo `sync_jobs`; job nền; upsert theo `(source, external_id)` |
| `saveSubscription(fcmToken)` | token | `notification:self` | Upsert; cập nhật `last_seen_at` |
| `savePreferences(prefs)` | 4 cờ bật / tắt + `remind[]` ⊆ {15, 30, 60, 1440} | `notification:self` | — |

## Scope tối thiểu cho tích hợp (Milestone 5)

| Nhà cung cấp | Scope | Lấy gì |
|---|---|---|
| Microsoft Graph | `Calendars.Read`, `offline_access` | Sự kiện lịch của tài khoản chương trình được admin kết nối |
| Google Calendar | `https://www.googleapis.com/auth/calendar.readonly` | Sự kiện lịch (không đọc Gmail trừ khi có yêu cầu riêng) |
| Discord | Bot, quyền đọc **scheduled events** của server | Không đọc lịch sử tin nhắn |

Mọi lệnh gọi API bên ngoài chỉ chạy ở server hoặc worker. Token không bao giờ gửi xuống client.
