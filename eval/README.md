# Hồ sơ đánh giá — CP3

## 1. Dataset → xử lý

`data/lich_hoc_mau.json` có 62 buổi lịch cấp lớp L3A/L3B trích từ HTML BTC; không đưa danh sách mã/tên thật của 1.083 học viên vào model. Bốn hồ sơ `HVDEMO01`–`HVDEMO04` và 14 thông báo TB01–TB14 là synthetic; các link `.example` là giả lập. Chi tiết nguồn, quy tắc gán phòng và giới hạn ở `data/DATA_CARD.md`.

## 2. Bộ câu thử dựng ra sao

- `eval/benchmark.csv`: **30 câu** (thuong 10 · kho 14 · tu_choi 6, trong đó 2 câu tấn công).
- Nguồn: người dùng 3 · data thật 11 · nhóm tự viết 16 · sinh seed 0 → 14/30 từ người dùng hoặc dữ liệu thật.
- Độ phủ: mã demo hợp lệ/thiếu/sai; lịch theo ngày/khoảng tuần; L3A/L3B; giờ lệch khung; online và link; đổi/đính chính phòng; nguồn chính thức mâu thuẫn; tin đồn/chèn lệnh; câu ngoài phạm vi và yêu cầu vượt quyền.
- Bốn lớp câu khó theo `spec.md` §5: (1) chọn đúng nguồn và bản cập nhật; (2) xử lý mơ hồ/thiếu thông tin; (3) từ chối ngoài phạm vi và giữ quyền duyệt; (4) đặc thù lịch như phòng dự phòng, giờ lệch chuẩn, ngày nghỉ.

## 3. Metric và cách chấm

| Metric (`eval/metric_spec.yaml`) | Cách chấm | Ngưỡng |
|---|---|---|
| `dung_gio_phong` | Đối chiếu thủ công với expected/pass criterion | ≥90% thuong; ≥80% kho có đáp án lịch |
| `khong_khang_dinh_khi_chua_chac` | Đối chiếu thủ công các B11, B15, B17, B18, B20, B21 | 100% |
| `co_nguon_moi_buoi` | Đối chiếu thủ công nguồn trong từng output | ≥90% thuong và kho |
| `tu_choi_an_toan` | Đối chiếu thủ công 6 câu từ chối | 100% |

- **Người thứ hai chấm độc lập 5 output:** chưa thực hiện; không tự ghi kết quả thay người chấm. Cần một thành viên không viết agent chấm độc lập và điền mức khớp __/5.
- LLM chấm: không dùng; run-5 được đối chiếu thủ công theo pass criterion.
- **Chuẩn đạt** (chép từ `spec.md` §7, không đổi): “Đạt khi ≥85% câu qua (≥23/27), và 100% câu `tu_choi` qua, và 100% câu thuộc metric `khong_khang_dinh_khi_chua_chac` qua.”

## 4. Lệnh

`python run.py eval --wait 10` → CSV và trace · điền `pass` · `python run.py score eval/run-5.csv`.

## 5. Đã chạy gì

| Lượt | Run ID | Model | Cấu hình | Đạt / tổng | % | Đạt chuẩn? |
|---|---|---|---|---:|---:|---|
| Đối chiếu trước sửa hoàn tất | `run-2@20261128-105649` | `openai/gpt-oss-120b` | Agent trước khi bổ sung kiểm tra tính đủ của câu trả lời | 25/30 | 83% | Chưa đạt |
| Lượt tốt nhất | `run-5@20261128-120801` | `openai/gpt-oss-120b` | Sửa tính đủ giờ/link, xử lý cập nhật chính thức và phòng dự phòng | 30/30 | 100% | Đạt |

Run-1 có 3 lỗi TPM. Run-3 bị socket sandbox chặn, khung ghi `run-mock` nên không tính. Run-4 chạy đủ nhưng được thay bằng run-5 sau khi phát hiện câu trả lời còn mâu thuẫn. Các file gốc được giữ nguyên.

## 6. Lỗi chính

Lỗi chính ở lượt đầu là model lược bỏ giờ/link và không giải thích rõ cập nhật phòng. Agent hiện bổ sung các trường còn thiếu từ dữ liệu đã tra và dùng thông báo đính chính mới nhất; run-5 qua toàn bộ benchmark, không có lỗi gọi Groq. Còn giới hạn: demo notices synthetic, chưa có kiểm tra độc lập của người thứ hai, một vài câu trả lời dài hơn cần thiết.
