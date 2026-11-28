# Product requirements · VinUni Campus

## Mục tiêu

Một PWA theo vai trò giúp cộng đồng VinUniversity biết đúng lịch và địa điểm của hoạt động học tập, giảng dạy và vận hành. Lịch nội bộ là nguồn dữ liệu chính; thông tin cá nhân chỉ hiện theo quyền và phân công.

## Người dùng và việc cần hoàn thành

| Vai trò | Việc chính | Quyền MVP |
|---|---|---|
| Student | Xem lớp học, workshop public, office hour public và hoạt động được phân công | Chỉ đọc; đăng ký workshop |
| Lecturer | Xem lịch dạy, workshop và office hour public/được phân công | Chỉ đọc |
| Mentor | Xem mentor duty, workshop và office hour được phân công | Chỉ đọc; workshop public có thể đăng ký |
| Lab coach | Xem duty/ca trực, workshop và office hour được phân công | Chỉ đọc |
| Staff | Điều phối sự kiện trong phạm vi MVP | Tạo/hủy hoạt động, import lịch; thao tác có audit |
| Admin | Quản trị người dùng, vai trò, lịch, import và cấu hình | Toàn quyền; role change không qua client trust |
| Guest | Truy cập nội dung public khi được mở | Chưa bật đăng nhập guest trong MVP |

## MVP

1. Email/password authentication và database session.
2. RBAC server-side, quản trị người dùng/vai trò, audit log.
3. Lịch event gồm class, teaching, mentor duty, workshop và office hour.
4. Calendar ngày/tuần/tháng/list bằng React Big Calendar.
5. Workshop details, cover upload, registration và capacity.
6. CSV preview/validate/partial import/error export/idempotency.
7. Tích hợp được mô hình dữ liệu và màn hình trạng thái; OAuth provider connectors cần credentials trước khi triển khai.
8. User notification preferences, token subscription cho FCM khi cấu hình.
9. PWA manifest/service worker, install prompt và offline fallback không lưu dữ liệu riêng tư.

## Chỉ số thành công

- Sinh viên tìm được hoạt động kế tiếp và biết rõ thời gian/địa điểm.
- Admin nhập được CSV, xem lỗi theo dòng, nhập lại không tạo trùng.
- Không role nào truy cập event riêng tư không được phân công qua URL hoặc server action.
- App hoạt động ở mobile viewport và desktop; mọi trạng thái rỗng/lỗi/đang xử lý có nội dung rõ.

## Giới hạn

Prototype chưa có tenant/scope delegation chi tiết, recurrence, tự phát hiện conflict, OAuth đồng bộ thật, gửi email hoặc lịch push job production. Những tích hợp bên ngoài không được giả lập trạng thái thành công.
