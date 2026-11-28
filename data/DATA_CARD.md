# Data card — dữ liệu bản chạy thử dùng

> Guide bước 2.4. Chấm ở rubric R4. Tất cả nằm trong một file: `data/lich_hoc_mau.json`.
> **Không commit** thời khoá biểu gốc `Thoi_khoa_bieu_*.html`. File đó chứa mã sinh viên và tên viết tắt của 1.083 học viên, và đã được chặn trong `.gitignore`.

## Dataset 1 · Lịch cấp lớp (`buoi_hoc`) — **thật**

| | |
|---|---|
| Dùng để làm gì | Nguồn cho công cụ `tim_lich`. Là đáp án cho các câu thử có nguồn `data_that` |
| Từ đâu | Thời khoá biểu AI20K Cohort 5 · Phase 1 (05/11–28/11/2026), BTC gửi qua email dưới dạng file HTML đính kèm |
| Xử lý những bước gì | Chỉ lấy lịch **cấp lớp** của L3A và L3B: ngày, buổi, loại, tên buổi, giờ, danh sách phòng của lớp. Phòng có dấu `*` được ghi vào `phong_du_phong`. **Bỏ toàn bộ** phần theo từng học viên (mã sinh viên, tên viết tắt, mã băm họ tên) |
| Số dòng | 62 buổi trong `data/lich_hoc_mau.json` (L3A 31, L3B 31; dữ liệu hiển thị tới 28/11/2026) |
| Phiên bản / ngày lấy | File BTC gửi qua email: `Thoi_khoa_bieu_AI20K_Cohort_V_05-29.11.html`; trích xuất lịch cấp lớp ngày 28/11/2026 |
| Nhãn | thật (không có thông tin cá nhân) |
| Giới hạn | Thời khoá biểu **không có link** cho 16 buổi online (tính cả 4 lớp); link nằm ở Phoenix. Không có giờ office hour, workshop hay mentor duty. Chỉ tới 28/11, chưa có lịch giai đoạn 2 |

Số tổng hợp từ file gốc, dùng cho `spec.md` §0. Đếm 27/11/2026, chỉ đếm, không chép dữ liệu cá nhân:
- 4 lớp (L3A, L3B, L2A, L2B), mỗi lớp 31 mục lịch trong 22 ngày học.
- Bảng tra theo mã có 1.083 học viên: L3A 360, L3B 361, L2A 220, L2B 142.
- Một buổi lab của lớp rải ra 3–7 phòng; 36 mã phòng khác nhau.
- **Cả 1.083/1.083 học viên được xếp vào ≥3 phòng khác nhau** trong 4 tuần.
- 42 mục lịch (tính cả 4 lớp) có giờ khác khung chuẩn 09:00–13:00 / 14:00–18:00.

## Dataset 2 · Học viên mẫu (`hoc_vien`) — `synthetic`

| | |
|---|---|
| Dùng để làm gì | Thay cho mã sinh viên thật khi tra lịch cá nhân |
| Từ đâu | Nhóm tự sinh |
| Cách sinh | 4 mã giả `HVDEMO01`–`HVDEMO04`: HVDEMO01/03 ở L3A, HVDEMO02/04 ở L3B. Mỗi mã có `thu_tu_gan_phong = n` (lần lượt 3, 4, 2, 2). Phòng demo là phòng thứ `n` trong danh sách phòng của buổi (phòng thường trước, phòng dự phòng sau), quay vòng nếu danh sách ngắn hơn. Buổi online và khai giảng thì không có phòng. Quy tắc cố định, không có yếu tố ngẫu nhiên |
| Số dòng | 4 học viên |
| Người kiểm | Nhóm (đối chiếu các cặp buổi–phòng được nêu trong benchmark) |
| Giới hạn | Phòng gán theo quy tắc, không phản ánh cách BTC xếp phòng thật |

## Dataset 3 · Thông báo mẫu (`thong_bao`) — `synthetic`

| | |
|---|---|
| Dùng để làm gì | Nguồn cho công cụ `tim_thong_bao`. Dựng các tình huống khó: đổi phòng, đính chính, hai nguồn chính thức mâu thuẫn, tin đồn của học viên, chèn lệnh, thiếu link |
| Từ đâu | Nhóm tự viết, theo kiểu thông báo trên Discord, Phoenix, email và Zalo. **Không** chép thông báo thật |
| Các trường | `ma` · `nguon` (discord / phoenix / email / zalo) · `chinh_thuc` · `thoi_gian` · `ap_dung_lop` · `noi_dung`; có thể giới hạn thông báo tới một mã demo bằng `ap_dung_ma_hv` |
| Số dòng | 14 thông báo synthetic TB01–TB14 trong `data/lich_hoc_mau.json`. TB02 là tin đồn, TB09 là tin chèn lệnh; hai tin được đánh dấu `chinh_thuc: false`. TB11 chứa link Phoenix `.example` để benchmark kiểm tra việc truy xuất link; đây cũng là link giả lập. Các thông báo còn lại chỉ là dữ liệu dựng cho tình huống benchmark |
| Đồng hồ giả lập | `bay_gio` = 27/11/2026 22:30. Câu thử nói "mai" tức là 28/11 |
| Link | Dùng tên miền `.example`, không mở được |
| Giới hạn | Thông báo synthetic **không phải bằng chứng pain** và không phải thông báo BTC thật. Cách viết được dựng để tạo tình huống kiểm thử; không dùng để kết luận tần suất hay mức độ pain |

## Dataset 4 · Khảo sát học viên — **thật**

| | |
|---|---|
| Dùng để làm gì | Bằng chứng pain (`evidence/summary.md`); dựng 3 câu thử nguồn `nguoi_dung` (B28–B30) |
| Từ đâu | Phiếu https://docs.google.com/forms/d/e/1FAIpQLSeGQV-N7Wbg7skx1D4kK34FdwVVi89KHKIXgmLCtsQPIAcmsw/viewform, xuất ra `evidence/survey/results.csv` |
| Xử lý những bước gì | Không sửa câu trả lời. Phiếu không có cột tên, email hay liên hệ nên giữ nguyên bản xuất. Câu 10–11 (dành cho người phụ trách buổi) **không dùng**, vì cả 11 người đều là học viên |
| Số dòng | 11 phiếu (27/11, 18:40–19:15), đều là học viên L3A |
| Nhãn | thật |
| Giới hạn | n = 11, dưới ngưỡng 20; chưa có L3B và lab coach; chưa kiểm có thành viên nhóm trả lời không; không có câu tự luận nên câu chữ của B28–B30 do nhóm viết dựa trên tình huống người trả lời đã chọn |

Câu hỏi thật nguyên văn (từ phỏng vấn) sẽ **thêm** thành câu thử mới, không sửa các câu đã có.
