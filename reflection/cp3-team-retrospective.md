# Retrospective nhóm — CP3

Đây là tổng kết dựa trên artefact của nhóm, không thay cho reflection cá nhân theo `reflection/TEMPLATE.md`.

## Điều đã làm

- Chạy benchmark đủ bộ với model thật: `run-5@20261128-120801` đạt 30/30 (100%) theo tiêu chí đã chốt.
- So sánh với `run-2@20261128-105649` (25/30, 83%) và xử lý các thiếu sót B06, B09, B10, B14, B15.
- Lưu CSV và trace để có thể truy nguyên kết quả; không sửa expected/pass criterion để tăng điểm.

## Bài học từ lỗi

Một câu trả lời đúng ý chung vẫn có thể không đạt nếu thiếu trường người học cần hành động, như giờ, link, ngày không có lớp, hoặc lịch sử đổi phòng. Vì vậy agent cần kiểm tra phần trả lời cuối với dữ kiện đã truy xuất, đồng thời benchmark phải chấm theo từng trường bắt buộc.

## Giới hạn và việc tiếp theo

- Dataset gồm lịch cấp lớp trích từ HTML thật, nhưng thông báo và hồ sơ HVDEMO là dữ liệu tổng hợp; cần kiểm chứng bằng thông báo thật đã loại dữ liệu cá nhân.
- Cần thành viên thứ hai chấm độc lập 5 output và mỗi thành viên viết reflection cá nhân, ghi đúng vai trò/phần việc của mình.
- Lượt mô phỏng chi phí có 18/50 lỗi quota, nên chưa có ước tính cuối. Chạy lại khi Groq cho phép và chỉ chép số liệu khi đủ phiên hợp lệ.
- Còn điểm UX cần tinh gọn: tránh nêu hoạt động ngoài phạm vi câu hỏi và không để lộ tên trường nội bộ trong câu trả lời.
