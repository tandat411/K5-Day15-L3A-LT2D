# VinUni Campus

PWA quản lý lịch học, lịch dạy, duty/ca trực, workshop và office hour của VinUniversity. MVP ưu tiên lịch theo vai trò, phân quyền phía server, đăng ký workshop và nhập lịch CSV có xem trước.

## Product decisions

- **Next.js 16 App Router + React Server Components + Server Actions:** một ứng dụng full-stack, ít lớp trung gian.
- **Prisma ORM 7 + PostgreSQL 18:** schema/migration rõ ràng, phù hợp dữ liệu quan hệ về người dùng, vai trò, lịch và phân công.
- **Better Auth:** email/password và session trong database, tích hợp trực tiếp với Next.js.
- **RBAC:** role được tải từ database trong server component/action; client không quyết định quyền truy cập.
- **React Big Calendar:** hỗ trợ ngày/tuần/tháng/danh sách, với điều khiển và nhãn tiếng Việt.
- **MinIO + lưu local:** S3-compatible trong Docker; development ngoài Docker có thể ghi vào `./uploads`.
- **Hàng đợi PostgreSQL:** `SyncJob` và worker dùng `FOR UPDATE SKIP LOCKED`; Redis chưa cần cho quy mô MVP.
- **Triển khai:** Docker image multi-stage hoặc Vercel. Vercel phù hợp web app; PostgreSQL, MinIO/R2/S3 và worker triển khai thành dịch vụ riêng.

## Chạy local bằng Docker

Cần Docker Desktop và Node.js 24+ nếu muốn chạy script từ máy host.

```bash
cp .env.example .env
# Tạo secret local riêng cho BETTER_AUTH_SECRET trước khi chia sẻ môi trường.
docker compose up -d
```

Compose sẽ khởi động PostgreSQL, MinIO, Mailpit, web và worker; container web cài package, tạo migration đầu, seed dữ liệu demo rồi bật hot reload.

Service `storage` dùng [PGSTY Silo](https://github.com/pgsty/silo), bản fork tương thích S3 của MinIO, được ghim ở image `pgsty/silo:RELEASE.2026-11-12T00-00-00Z`. Image `minio/minio` cũ không còn tải được. Silo dùng cùng các biến `MINIO_*`, cổng và volume dữ liệu hiện tại.

| Dịch vụ | Địa chỉ |
|---|---|
| Web app | http://localhost:3100 |
| PostgreSQL | localhost:5434 |
| MinIO API | http://localhost:9002 |
| MinIO console | http://localhost:9003 |
| Mailpit | http://localhost:8026 |

Tài khoản demo local dùng mật khẩu `Vinuni-demo-2026`:

| Vai trò | Email |
|---|---|
| Sinh viên | `student@vinuni.edu.vn` |
| Giảng viên | `lecturer@vinuni.edu.vn` |
| Mentor | `mentor@vinuni.edu.vn` |
| Lab coach | `labcoach@vinuni.edu.vn` |
| Điều phối | `staff@vinuni.edu.vn` |
| Admin | `admin@vinuni.edu.vn` |

Chỉ dùng các tài khoản demo trong môi trường local. Đổi `BETTER_AUTH_SECRET`, MinIO credentials và mật khẩu demo trước khi đưa lên mạng.

Lệnh thường dùng:

```bash
docker compose logs -f web
docker compose logs -f worker
docker compose exec web npm run db:migrate
docker compose exec web npm run db:seed
docker compose down
```

Reset toàn bộ dữ liệu local (xóa database và file MinIO):

```bash
docker compose down -v
```

## Nếu bạn không muốn cài Docker

1. Cài Node.js 24 LTS/current từ nodejs.org.
2. Cài PostgreSQL 17 trở lên, hoặc tạo database PostgreSQL managed ở Neon/Supabase.
3. Tạo database/user và sửa `DATABASE_URL` trong `.env`.
4. Trong PowerShell, sao chép `.env.example` thành `.env`; thay `BETTER_AUTH_SECRET` bằng chuỗi ngẫu nhiên tối thiểu 32 ký tự.
5. Chạy lần lượt:

```bash
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

6. Mở http://localhost:3000. Ảnh được lưu vào `./uploads` nếu `MINIO_ENDPOINT` để trống.

| Vấn đề | Cách xử lý |
|---|---|
| `P1001` không kết nối được database | Kiểm tra PostgreSQL đang chạy, port, database và `DATABASE_URL`. |
| `BETTER_AUTH_SECRET` báo thiếu/ngắn | Đặt chuỗi riêng dài tối thiểu 32 ký tự trong `.env`. |
| Prisma client chưa sinh | Chạy `npm run db:generate`, sau đó chạy lại dev server. |
| Port 3000 bị chiếm | Đổi port khi chạy `npm run dev -- --port 3001`. |
| MinIO không có | Xóa `MINIO_ENDPOINT` để dùng thư mục local `uploads/`. |
| Npm không chạy trong PowerShell | Thử `npm.cmd` hoặc mở terminal Command Prompt. |

## Chức năng đã dựng

- Đăng nhập email/mật khẩu, session lưu trong PostgreSQL.
- Vai trò: admin, staff, lecturer, mentor, lab coach, student, guest; guard ở server action/page.
- Dashboard lịch theo người dùng; lịch ngày/tuần/tháng/danh sách, lọc loại hoạt động.
- Tạo và hủy hoạt động; chi tiết sự kiện; lịch class, teaching, mentor duty, workshop, office hour.
- Workshop công khai/được phân công, cover lưu trên MinIO/local, giới hạn chỗ và đăng ký.
- CSV preview, kiểm schema/dòng, nhập một phần, chống trùng khi retry, lưu lỗi và tải CSV lỗi. File >200 dòng dùng worker.
- Quản trị người dùng/vai trò; audit log các thao tác quan trọng.
- Cài PWA, offline fallback; không cache lịch cá nhân.
- Cấu hình sở thích nhắc lịch và đăng ký thiết bị FCM nếu cấu hình Firebase có sẵn.

## Tính năng chờ cấu hình / future work

- OAuth và đồng bộ thực tế Microsoft Graph, Google Calendar/Gmail và Discord; trang tích hợp hiện chưa lưu/đọc token OAuth.
- Worker cho calendar sync, lịch nhắc và gửi FCM; worker hiện xử lý CSV import và sẽ đánh dấu lỗi với loại job chưa có handler.
- Gửi email mời/đặt lại mật khẩu; tài khoản admin tạo hiện được cấp mật khẩu tạm để trao riêng qua kênh an toàn.
- Mapping cột CSV tương tác; MVP hiện nhận header đã quy ước trong tài liệu.
- Tạo, sửa, xóa workshop và ảnh đại diện hồ sơ/khóa học; hiện tạo workshop qua form hoạt động, xem/đăng ký, cover upload và hủy hoạt động.
- Lọc lịch nâng cao theo người dùng/khóa học/địa điểm trong giao diện; quyền truy cập dữ liệu vẫn giới hạn ở server.
- Conflict detection, recurrence editor, attendance và offline sync.

## Kiểm tra mã nguồn

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Checklist kiểm thử theo vai trò: [docs/architecture.md](docs/architecture.md#manual-qa-checklist). Lint, typecheck, unit tests và production build đã chạy thành công. OAuth/FCM cần credential bên thứ ba nên các tích hợp đó vẫn ở trạng thái future work.

## Tài liệu

- [PRD](docs/PRD.md)
- [Kiến trúc, quyền và QA checklist](docs/architecture.md)
- [Mẫu CSV lịch](sample-events.csv)
