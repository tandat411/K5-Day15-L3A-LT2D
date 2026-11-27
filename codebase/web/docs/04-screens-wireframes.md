# 04 · Màn hình, wireframe và checklist kiểm thử

**Ký hiệu trạng thái:** ✅ đã làm (M0–M1) · 🧩 placeholder "future work" (có kiểm quyền thật) · 📝 mới có thiết kế.

**Trạng thái chung cho mọi màn hình:**
- **Loading:** khung xám (skeleton) hoặc nút có vòng quay.
- **Lỗi:** khung `Alert` hoặc toast đỏ nhạt, kèm cách xử lý.
- **Danh sách rỗng:** khung viền đứt, kèm một câu hướng dẫn.
- **Thành công:** toast xanh nhạt.

## Wireframe chính

```
Điện thoại — Trang chính (sinh viên)       Máy tính — Lịch tuần
┌───────────────────────────┐        ┌──────────┬──────────────────────────────────────┐
│ VinUni Schedule  [Đăng xuất]│        │ Trang chính│ ‹ 24–30/11 ›  [Ngày|Tuần|Tháng|DS]    │
├───────────────────────────┤        │ Lịch  ●  │ Lọc: [Loại ▾][Khoá ▾][Phòng ▾][Người ▾]│
│ Xin chào, An               │        │ Workshop │ ┌───┬───┬───┬───┬───┬───┐              │
│ ┌───────────────────────┐ │        │ Cá nhân  │ │T2 │T3 │T4 │T5 │T6 │T7 │              │
│ │ Tiếp theo: LAB 14      │ │        │──────────│ │LEC│   │LAB│OH │   │WS │ ← màu nhạt    │
│ │ 14:00 · H207 · còn 2 giờ│ │        │ Quản trị │ │H209   │H207│onl│   │C401│  theo loại  │
│ └───────────────────────┘ │        │  Người dùng│ └───┴───┴───┴───┴───┴───┘              │
│ [Lịch của tôi]  [Workshop] │        │  Nhập CSV │                                        │
│ [Office hour]   [Duty]     │        │  Tích hợp │                                        │
├───────────────────────────┤        └──────────┴──────────────────────────────────────┘
│ Trang chính  Lịch  WS  Cá nhân│
└───────────────────────────┘

Chi tiết workshop                          Admin — Nhập CSV (4 bước)
┌───────────────────────────┐        ┌──────────────────────────────────────────────┐
│ [ảnh cover 16:9]            │        │ ① Tải file  ② Ghép cột  ③ Xem trước  ④ Kết quả │
│ Pitching cho demo           │        │ Mẫu: [class_schedule ▾]   file.csv (1.240 dòng)│
│ 28/11 · 09:30–11:00 · Online│        │ ┌ Cột CSV ─────┬ Trường hệ thống ┐          │
│ Phụ trách: Mentor B         │        │ │ ngay_hoc      │ starts_at (ngày) │          │
│ Còn 12/40 chỗ               │        │ │ phong         │ location.code    │          │
│ [ Đăng ký ]                 │        │ └───────────────┴──────────────────┘          │
│ Mô tả …                     │        │ ✅ 1.198 hợp lệ · ⚠ 42 lỗi [Tải CSV lỗi]       │
└───────────────────────────┘        │ [Nhập 1.198 dòng hợp lệ]                       │
                                       └──────────────────────────────────────────────┘
```

## 15 màn hình

| # | Màn hình | Mục đích · ai xem | Thành phần chính · hành động | Trạng thái rỗng / đang tải / lỗi | Luồng dữ liệu · quyền | Checklist kiểm thử |
|---|---|---|---|---|---|---|
| 1 ✅ | Landing / Đăng nhập | Vào hệ thống · mọi người | Giới thiệu, nút Đăng nhập, nút Cài app; form email + mật khẩu | Nút có vòng quay khi đang gửi; lỗi chung "Email hoặc mật khẩu không đúng"; báo riêng khi bị giới hạn 429 | Better Auth `/api/auth/sign-in/email`; `?next=` chỉ nhận đường dẫn nội bộ | Sai mật khẩu → 401 · đăng ký công khai → 400 · `next=//evil` → về /dashboard · đã đăng nhập vào /login → chuyển đi |
| 2 ✅ | Trang chính theo vai trò | Việc hôm nay · đã đăng nhập | Ô lối tắt theo vai trò; thông báo khi tài khoản chưa có vai trò | Chưa có vai trò → khung vàng nhạt | `requireUser()`; role đọc từ database | Mỗi role thấy đúng ô; student không thấy ô admin |
| 3 🧩 | Lịch ngày / tuần / tháng | Xem lịch · đã đăng nhập | FullCalendar; bộ lọc loại, người, khoá, phòng; chế độ danh sách trên điện thoại | Không có sự kiện → "Tuần này trống"; lỗi tải → nút thử lại | `listEvents` lọc theo quyền trong SQL | Student không thấy duty của mentor; khoảng ngày > 62 → lỗi kiểm dữ liệu |
| 4 📝 | Chi tiết sự kiện | Xem một buổi | Giờ, phòng hoặc link, người phụ trách, nguồn; nút sửa (admin) | Không có quyền → 404 | `getEvent` + `canViewEvent` | Đổi id trên URL sang sự kiện không được xem → 404 |
| 5 📝 | Tạo / sửa sự kiện | Admin | Form ngắn: loại, tiêu đề, giờ, phòng hoặc link, hiển thị, người phụ trách | Báo lỗi từng trường; cảnh báo trùng phòng | Server Action + Zod; audit | Kết thúc ≤ bắt đầu → lỗi; non-admin gọi action → bị từ chối |
| 6 🧩 | Danh sách / chi tiết workshop | Đã đăng nhập (workshop công khai thì guest cũng xem được) | Thẻ có ảnh, chỗ còn lại, lọc sắp tới / đã qua | Chưa có workshop → khung rỗng | `listWorkshops` | Ảnh không tải được → khung thay thế |
| 7 📝 | Đăng ký workshop | Người có `workshop:register` | Nút đăng ký / huỷ; trạng thái hàng chờ | Hết chỗ → "Vào hàng chờ" | Transaction + khoá dòng | 2 người bấm cùng lúc khi còn 1 chỗ → 1 được, 1 vào hàng chờ |
| 8 🧩 | Mentor duty | Mentor, lab coach | Danh sách ca theo tuần | Chưa có ca → rỗng | `listEvents(type = mentor_duty, userId = tôi)` | Mentor A không thấy ca của mentor B nếu không được phân |
| 9 🧩 | Office hour | Đã đăng nhập | Danh sách, link online | — | `type = office_hour` | Link chỉ là https |
| 10 ✅ | Admin: người dùng & vai trò | Admin | Tạo tài khoản, tìm kiếm, phân trang 20 dòng, cấp vai trò, thu hồi vai trò (2 bước xác nhận) | Không có kết quả → "Không có người dùng nào khớp…" | `createUser/grantRole/revokeRole`; audit | Không thu hồi được admin cuối cùng; student vào → /forbidden; email trùng → lỗi |
| 11 🧩 | Admin: Nhập CSV | Admin | 4 bước như wireframe | File sai định dạng hoặc thiếu cột → báo ngay | Job nền pg-boss | Xem bộ test CSV ở `05-milestones-test-plan.md` |
| 12 🧩 | Admin: Tích hợp | Admin | Kết nối / ngắt; chạy đồng bộ ngay; lịch sử `sync_jobs` | Token hết hạn → "Kết nối lại" | OAuth ở server; token mã hoá | Chạy đồng bộ 2 lần → không tạo trùng |
| 13 🧩 | Admin: Thông báo hệ thống | Admin | Trạng thái FCM, số thiết bị, giới hạn tần suất | — | — | — |
| 14 🧩 | Cá nhân & tuỳ chọn thông báo | Đã đăng nhập | Bật / tắt theo loại; nhắc trước 15 phút / 30 phút / 1 giờ / 1 ngày; trạng thái quyền thông báo của trình duyệt | Trình duyệt chặn thông báo → hướng dẫn bật lại | `saveSubscription/savePreferences` | Tắt loại "workshop" → không nhận nhắc workshop |
| 15 ✅ | Cài PWA / offline | Mọi người | Nút "Cài đặt ứng dụng" (Chrome, Android) hoặc gợi ý thao tác trên iOS; trang /offline | Mất mạng khi chuyển trang → /offline | Service worker chỉ lưu cache tài nguyên tĩnh | Lighthouse PWA: cài được; offline thì hiện trang /offline; **không** cache HTML có dữ liệu cá nhân |

## Checklist QA thủ công theo vai trò (đã đăng nhập bằng tài khoản seed)

| Vai trò | Kiểm |
|---|---|
| admin@demo.local | Thấy nhóm "Quản trị"; tạo người dùng mới; cấp rồi thu hồi một vai trò; thử thu hồi admin của chính mình khi là admin duy nhất → bị chặn; bảng `audit_logs` có dòng tương ứng |
| student@demo.local | Không thấy nhóm Quản trị; gõ thẳng /admin/users → /forbidden; trang chính có ô "Workshop & office hour" |
| lecturer / mentor / lab_coach | Trang chính có đúng ô vai trò; /admin/* → /forbidden |
| Chưa đăng nhập | /dashboard → /login?next=/dashboard; sau khi đăng nhập quay về đúng trang |
| Điện thoại (Chrome Android, Safari iOS) | Thanh điều hướng dưới không bị che bởi vùng an toàn của màn hình; cài lên màn hình chính; mở lên ở chế độ standalone |
