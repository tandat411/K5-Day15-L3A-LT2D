# 05 · Milestone, kế hoạch kiểm thử, triển khai, rủi ro

## Milestone

| # | Nội dung | Bàn giao | Trạng thái |
|---|---|---|---|
| **M0** | Khung dự án: Next 16.4, TS strict, Tailwind 4, shadcn/ui, Drizzle + PostgreSQL 19, lưu file S3 / local, Docker Compose, `.env.example`, README, lint / typecheck / test, PWA (manifest, service worker, icon, trang offline) | Code ở `codebase/web` | ✅ xong (xem kết quả kiểm bên dưới) |
| **M1** | Better Auth (email + mật khẩu, tắt đăng ký công khai, giới hạn tần suất), RBAC, ma trận quyền, DAL, seed admin + user mẫu, trang người dùng & vai trò, audit log | | ✅ xong |
| M2 | CRUD sự kiện, FullCalendar ngày / tuần / tháng / danh sách, bộ lọc, chi tiết, duty, office hour, lịch dạy | `listEvents` lọc theo quyền trong SQL; test quyền | ⏳ tiếp theo |
| M3 | Workshop CRUD, tải ảnh (kiểm magic bytes, ≤ 5 MB), đăng ký có sức chứa và hàng chờ | | ⏳ |
| M4 | Import CSV: tải lên, ghép cột, xem trước, chạy nền, file lỗi, chống trùng | | ⏳ |
| M5 | OAuth Outlook / Google / Discord, đồng bộ, lịch sử đồng bộ, mã hoá token | | ⏳ |
| M6 | FCM, tuỳ chọn thông báo, job nhắc lịch (chống gửi trùng), đánh bóng accessibility | | ⏳ |

## Kết quả kiểm M0–M1 (chạy 27/11/2026)

| Kiểm | Kết quả |
|---|---|
| `npm run typecheck` | ✅ không lỗi |
| `npm run lint` | ✅ không lỗi |
| `npm run test` (Vitest) | ✅ 11/11 (`src/lib/permissions.test.ts`) |
| `npm run build` | ✅ 16 route |
| `docker compose up -d db` → `db:migrate` → `db:seed` ×2 | ✅ migration chạy; seed lần 2 không tạo trùng (6 user, 7 role, 5 sự kiện) |
| HTTP trên bản build production (15 bước) | ✅ health · chưa đăng nhập vào /dashboard → /login · sai mật khẩu 401 · đăng ký công khai 400 · admin vào được /admin/users · student → /forbidden ở /admin/users và /admin/import · chặn open-redirect · manifest, sw.js, /offline · header bảo mật · đăng xuất xong mất quyền vào · `audit_logs` có `auth.login` |
| `docker compose -f docker-compose.yml up -d --build` | ✅ web, db, storage `healthy` · worker sẵn sàng 3 hàng đợi · web và worker chạy uid 1000 (không phải root) · đăng nhập qua container 200 · RustFS `/health` 200, console 200 · image web 333 MB |

## Kế hoạch test các milestone sau

**Sự kiện và quyền (M2):**
- Unit test cho `canViewEvent`.
- Integration test cho `listEvents` với 4 vai trò trên database seed: student không thấy duty của người khác; mentor thấy duty được phân.
- Server Action gọi khi không có phiên → chuyển sang /login; role sai → `ok: false`.
- Kiểm dữ liệu: `ends_at ≤ starts_at` → lỗi; `onlineUrl` không phải https → lỗi.

**CSV (M4)** — mỗi file mẫu đặt trong `tests/fixtures/csv/`:

| File | Kỳ vọng |
|---|---|
| hợp lệ 100 dòng | 100 thành công |
| thiếu cột bắt buộc | Báo ngay ở bước ghép cột, không tạo job |
| 10 dòng sai giờ (`25:00`, `2026-13-01`) | 90 thành công, 10 lỗi kèm số dòng |
| `end < start` | Lỗi dòng "kết thúc phải sau bắt đầu" |
| email không tồn tại / phòng không tồn tại | Lỗi dòng tương ứng |
| chạy lại cùng file | 0 tạo mới (chống trùng bằng `import_key`) |
| dòng trùng nhau trong cùng file | Dòng sau bị báo trùng |
| UTF-8 có BOM, tiếng Việt có dấu; Windows-1258 | Đọc đúng; mã hoá khác UTF-8 → báo "hãy lưu lại dạng UTF-8" |
| 20.000 dòng | Chạy nền, request không bị treo; có tiến độ |

**Đồng bộ lịch (M5):**
- Token hết hạn → làm mới token; làm mới thất bại → trạng thái `expired`, báo admin.
- API trả 429 hoặc 5xx → thử lại với khoảng chờ tăng dần (pg-boss `retryLimit`, `retryBackoff`).
- Chạy đồng bộ 2 lần → `updated` hoặc `skipped`, không `created` trùng.
- Sự kiện bị sửa ở cả hai phía → database nội bộ thắng; ghi lại xung đột.

**Thông báo (M6):**
- Không cho phép thông báo → không gửi, hiện hướng dẫn.
- Token FCM không còn hợp lệ → `revoked_at`.
- Chống gửi trùng: khoá (event, user, mốc nhắc) duy nhất.
- Giới hạn: tối đa N tin / người / giờ.

## Triển khai production (đề xuất)

1. **PostgreSQL managed** (Neon, Supabase, RDS…) và **Cloudflare R2** (hoặc S3) làm nơi lưu file.
2. **Build image:**
   - `docker build --target runner -t vinuni-schedule-web .`
   - `docker build --target worker -t vinuni-schedule-worker .`
3. **Đặt biến môi trường** theo `.env.production.example` trong secret manager của nơi chạy.
4. **Migration (chạy một lần cho mỗi bản phát hành):** `docker run --rm --env-file prod.env vinuni-schedule-worker npm run db:migrate`.
5. **Chạy** `web` (2 bản trở lên đặt sau reverse proxy có HTTPS) và `worker` (1 bản).
6. **Không chạy seed trên production.** Script seed sẽ từ chối khi `NODE_ENV=production`.

Vercel dùng được cho phần `web`. Khi đó `worker` vẫn phải chạy ở một máy khác (Render, Fly, VM), vì Vercel không chạy tiến trình dài hạn.

## Future work

- **Bật `cacheComponents`** khi Next.js lên bản lớn tiếp theo (theo hướng dẫn "Authentication with Cache Components" trong `node_modules/next/dist/docs`).
- **Sự kiện lặp:** sinh các buổi lặp từ RRULE.
- **Staff** được sửa lịch theo phạm vi khoá hoặc phòng được giao.
- **Quên mật khẩu** qua email (Mailpit đã có cho local), và đăng nhập bằng Microsoft hoặc Google.
- **Dark mode.**
- **Giới hạn tần suất dùng chung nhiều instance** (lúc đó mới cân nhắc Redis).
- **Xuất `.ics`** cho từng người.

## Rủi ro bảo mật và cách giảm

| Rủi ro | Giảm bằng |
|---|---|
| Lộ lịch của người khác | `canViewEvent` ở server, trả 404 thay vì 403, test theo từng vai trò |
| Tự nâng quyền | Role chỉ đọc từ database; action cấp role cần `role:assign`; audit |
| Mất quyền quản trị | Chặn thu hồi admin cuối cùng |
| Dò mật khẩu | Giới hạn tần suất của Better Auth; mật khẩu ≥ 10 ký tự; thông báo lỗi chung |
| Open redirect qua `?next=` | Chỉ nhận đường dẫn bắt đầu bằng `/` và không bắt đầu bằng `//` |
| Lộ token tích hợp | Mã hoá AES-256-GCM, bảng riêng, không bao giờ trả về client, scope tối thiểu |
| File độc hại | Giới hạn MIME và kích thước, kiểm magic bytes, key ngẫu nhiên, chặn `../` (`localPath`) |
| CSV injection (`=CMD()` khi mở file lỗi bằng Excel) | Thêm tiền tố `'` cho ô bắt đầu bằng `= + - @` khi xuất file lỗi |
| Cache dữ liệu cá nhân trên thiết bị | Service worker chỉ cache `/_next/static`, icon và trang /offline |
| Clickjacking, MIME sniffing | `X-Frame-Options: DENY`, `nosniff` |
| Secret lọt vào repo | `.env*` bị git bỏ qua (trừ file mẫu); secret lúc build chỉ là giá trị giả |
| Container chạy root | Image runner, worker, dev đều chạy bằng user `node`; RustFS chạy UID 10001 |
