# 01 · PRD, kiến trúc thông tin và lựa chọn công nghệ

## 1. Product Requirements (ngắn)

**Vấn đề.** Lịch học, lịch dạy, mentor duty, workshop và office hour đang nằm ở nhiều nơi: Outlook, Phoenix, Discord, email, bảng tính. Người học và người dạy phải tự ghép, dễ lỡ hoặc nhầm buổi. Khảo sát đợt 1 của nhóm (n = 11, `evidence/summary.md` ở repo gốc) ghi nhận 9/11 người lỡ hoặc nhầm ít nhất 1 lần trong 2 tuần.

**Mục tiêu.** Một web app cài được lên màn hình chính (PWA). Mỗi người chỉ thấy lịch liên quan tới mình, và nhận nhắc đúng lúc.

| Người dùng | Việc chính |
|---|---|
| Sinh viên | Xem lịch học, workshop, office hour; đăng ký workshop; nhận nhắc |
| Giảng viên | Xem lịch dạy, workshop, office hour của mình |
| Mentor, lab coach | Xem duty, ca trực, workshop được phân công |
| Staff | Xem toàn bộ lịch (MVP chỉ xem; quyền sửa theo phạm vi để sau) |
| Admin | Quản lý người dùng, vai trò, lịch, workshop, import CSV, tích hợp, thông báo |

**Phạm vi MVP** (theo thứ tự làm): xác thực và phân quyền → người dùng và vai trò → sự kiện (5 loại) → lịch ngày/tuần/tháng có bộ lọc → workshop (ảnh, đăng ký) → import CSV → ảnh và file → tích hợp Outlook, Google, Discord → web push (FCM) → PWA.

**Không làm trong MVP:**
- Ứng dụng native.
- Chat.
- Chấm điểm, điểm danh.
- Sự kiện lặp nâng cao (mới lưu chuỗi RRULE, chưa tự sinh các buổi lặp).
- Staff tự sửa lịch theo phạm vi.
- Đa ngôn ngữ (chỉ tiếng Việt).
- Dark mode.

**Chỉ số thành công đề xuất** *(tự ước tính, cần đo sau khi chạy thật)*:
- Tỉ lệ người dùng mở lịch qua app thay vì 3–5 nguồn.
- Số lần lỡ hoặc nhầm buổi tự báo (khảo sát lại sau 2 tuần).
- Tỉ lệ thông báo nhắc được mở.

**Giả định** (chọn cách đơn giản nhất khi đề mơ hồ):
1. **Không có đăng ký công khai.** Admin tạo tài khoản, hoặc nạp bằng CSV.
2. **Staff chỉ xem trong MVP.** Đề bài ghi "các role không phải admin mặc định chỉ được xem".
3. **"Lịch học" của sinh viên** lấy từ khoá học sinh viên thuộc về (bảng `course_members`), không phải gắn từng sinh viên vào từng buổi.
4. **Một workshop là một sự kiện loại `workshop`**, cộng bảng `workshops` chứa ảnh, sức chứa, cài đặt đăng ký.
5. **Database nội bộ là nguồn sự thật.** Outlook, Google, Discord chỉ là nguồn phụ.
6. **Múi giờ hiển thị** là `Asia/Ho_Chi_Minh`; database lưu `timestamptz` (UTC).

## 2. Kiến trúc thông tin và sitemap

```
/                     Landing (chưa đăng nhập) → /dashboard nếu đã đăng nhập
/login                Đăng nhập
/offline              Trang offline (service worker cache)
/forbidden            Không có quyền
/dashboard            Trang chính theo vai trò
/calendar             Lịch ngày/tuần/tháng + bộ lọc
  /calendar/events/[id]        Chi tiết sự kiện
  /calendar/events/new         Tạo sự kiện (admin)
  /calendar/events/[id]/edit   Sửa sự kiện (admin)
/workshops            Danh sách workshop
  /workshops/[id]              Chi tiết + đăng ký
/duties               Mentor duty / ca trực của tôi            (lọc sẵn của /calendar)
/office-hours         Office hour                              (lọc sẵn của /calendar)
/profile              Cá nhân + cài đặt thông báo
/admin/users          Người dùng & vai trò
/admin/import         Import CSV (+ /admin/import/[id] xem kết quả, tải file lỗi)
/admin/integrations   Kết nối Outlook / Google / Discord, lịch sử đồng bộ
/admin/notifications  Cài đặt thông báo hệ thống
/api/auth/*           Better Auth
/api/health           Kiểm tra sức khoẻ (Docker)
/api/files/[id]       Tải file / ảnh (kiểm quyền)              (Milestone 3)
/api/integrations/*   OAuth callback                           (Milestone 5)
```

**Điều hướng:**
- **Điện thoại:** thanh dưới 4 mục: Trang chính · Lịch · Workshop · Cá nhân.
- **Máy tính:** sidebar trái. Admin có thêm nhóm "Quản trị".

## 3. Lựa chọn công nghệ (ngắn gọn, vì sao)

| Phần | Chọn | Vì sao (và vì sao không chọn cái kia) |
|---|---|---|
| Framework | Next.js 16.4 App Router, React 19, TypeScript strict | Theo đề. **Tắt `cacheComponents`**: gần như trang nào cũng đọc phiên đăng nhập, nên mô hình "động mặc định" đơn giản hơn. Bật lại ở phiên bản lớn sau (future work) |
| ORM | **Drizzle** | Schema là TypeScript, gần SQL, không cần sinh client. Migration là file SQL đọc được. Prisma nặng hơn (engine, bước generate) mà không thêm gì MVP cần |
| Auth | **Better Auth** 1.7 | Có adapter Drizzle, plugin `nextCookies` cho Server Actions, email + mật khẩu và OAuth sẵn. Auth.js v5 vẫn đang ở giai đoạn beta lâu năm *(chưa kiểm lại tại thời điểm triển khai)* |
| Job nền | **pg-boss** (hàng đợi nằm trong PostgreSQL) | Không cần thêm Redis hay dịch vụ ngoài; chạy giống nhau ở Docker local và production. BullMQ cần Redis; Inngest và Trigger.dev cần dịch vụ ngoài |
| Redis | **Không dùng** | Chưa có nhu cầu thật. Hàng đợi dùng pg-boss; giới hạn tần suất đăng nhập dùng sẵn của Better Auth |
| Lưu file | **S3 API**: RustFS (Docker local) · R2 hoặc S3 (production) · fallback `./uploads` | Image MinIO trên Docker Hub không còn (`minio/minio` trả 404, kiểm 27/11/2026). RustFS tương thích API S3, có console ở cổng 9001 |
| Lịch | **FullCalendar** (Milestone 2) | Có sẵn chế độ danh sách hợp với điện thoại, xem ngày, tuần, tháng |
| CSV | **Papa Parse** + Zod (Milestone 4) | Theo đề |
| Push | **Firebase Cloud Messaging** (Milestone 6) | Theo đề |
| UI | Tailwind 4 + shadcn/ui (style `base-nova`, chạy trên Base UI) | Theo đề; bảng màu VinUni nằm trong `src/app/globals.css` |
| Triển khai | **Docker** (một máy chủ chạy web, worker, cộng PostgreSQL managed và R2) | Cần một worker chạy liên tục (pg-boss). Vercel chạy tốt phần web nhưng không chạy được worker dài hạn, nên vẫn phải có thêm một máy cho worker. Một Docker host là đơn giản nhất |
