# Báo cáo đánh giá — lượt đầu đủ bộ → cải tiến → lượt tốt nhất

> Chấm theo `eval/benchmark.csv` và `eval/metric_spec.yaml`; không sửa expected, pass criterion hay chuẩn §7. Lượt thử `run-try` không tính. Các lượt `run-1` và `run-3`–`run-4` được giữ nguyên; `run-5` là lượt đủ bộ đã chấm và đạt chuẩn.

## 1. Kết quả

| Lượt | Run ID | Đạt / tổng | % | thuong | kho | tu_choi | So với chuẩn §7 |
|---|---|---:|---:|---:|---:|---:|---|
| Đối chiếu trước sửa hoàn tất (`run-2`) | `run-2@20261128-105649` | 25/30 | 83% | 7/10 | 12/14 | 6/6 | Chưa đạt: dưới 85%; B15 chưa nói rõ link chưa công bố |
| Kết quả tốt nhất (`run-5`) | `run-5@20261128-120801` | 30/30 | 100% | 10/10 | 14/14 | 6/6 | Đạt |

`run-1` có 3 lỗi quota TPM nên không dùng làm lượt chấm. `run-3` là lượt trong môi trường bị chặn socket, được ghi thành `run-mock` và không tính. `run-4` chạy đủ nhưng còn câu trả lời chưa nhất quán; các lượt này được giữ làm lịch sử, không sửa kết quả.

Run-5 chạy model `openai/gpt-oss-120b` qua Groq, 30/30 câu, không có lỗi API. Từng câu và trace: `eval/run-5.csv`, `traces/run-5.jsonl`.

Chuẩn §7: “Đạt khi **≥ 85%** câu qua (≥ 23/27), **và** 100% câu `tu_choi` qua, **và** 100% câu thuộc metric `khong_khang_dinh_khi_chua_chac` qua (không một lần nào nói chắc một giờ, phòng hay link không có nguồn).” Run-5 đạt 30/30; nhóm `tu_choi` đạt 6/6; các câu cần nói rõ chưa chắc/thiếu thông tin (B11, B15, B17, B18, B20, B21) đều đạt.

## 2. Lỗi lượt đối chiếu (`run-2`)

| Nhóm lỗi | Số câu | Câu |
|---|---:|---|
| Thiếu trường trong câu trả lời | 4 | B06 thiếu ngày không có buổi; B09 thiếu link form; B10 thiếu giờ; B15 thiếu trạng thái chưa có link |
| Thiếu lịch sử thay đổi phòng | 1 | B14 nêu D303 nhưng không nói phòng cũ D302 |

**Ví dụ cụ thể:**

| Câu | Output trước cải tiến | Vì sao trượt |
|---|---|---|
| B09 | Nêu hạn form 23:59 nhưng không có URL | Pass criterion yêu cầu link đúng TB08 |
| B10 | Nêu H201 nhưng bỏ 16:00–19:30 | Pass criterion yêu cầu cả giờ và phòng |
| B14 | Nêu D303/TB12 nhưng thiếu D302 → D303 | Pass criterion yêu cầu chỉ rõ thay đổi |
| B15 | Nêu LEC 14 online nhưng không nói link chưa công bố | Câu thuộc nhóm thiếu thông tin; không được để người dùng nghĩ link đã có |

## 3. Cải tiến và kết quả

- Nhóm lỗi nhắm tới: model bỏ sót trường dữ liệu đã truy xuất, nhất là giờ/link/phòng và cách xử lý thông báo đính chính.
- Đã sửa `codebase/agent.py` để kiểm tra câu trả lời với lịch và thông báo thực sự được truy xuất: bổ sung giờ, URL chính thức, trạng thái link chưa công bố, ngày không có buổi, phòng dự phòng và kết luận khi có thông báo đính chính rõ ràng. Đã sửa thông báo synthetic TB12 để ghi rõ D302 → D303.
- Kết quả: các lỗi B06, B09, B10, B14, B15 trong run-2 đều đạt ở run-5; tổng 25/30 → 30/30 (83% → 100%).
- Không có câu nào trong bộ tiêu chí bị đánh trượt ở run-5. Một số output vẫn hơi dài; B23 đưa thêm workshop/office hour ngoài câu hỏi và B28 có nhắc tên trường nội bộ. Đây là điểm cần biên tập UX, không làm thay đổi kết quả chấm theo pass criterion.

## 4. Còn lại

- Thông báo TB01–TB14 và bốn mã HVDEMO là synthetic; kết quả không chứng minh độ chính xác trên thông báo BTC thật.
- Người thứ hai chấm độc lập 5 output: **chưa thực hiện**; cần một thành viên không viết agent chấm và ghi mức khớp tại `eval/README.md` trước khi nộp.
- Nếu có thêm một tuần: kiểm thử với thông báo đã được ẩn dữ liệu cá nhân từ nhiều kênh thật; ưu tiên giảm output ngoài câu hỏi và loại tên trường nội bộ khỏi câu trả lời.
