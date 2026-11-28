# Hồ sơ đánh giá — một trang

> Điền ở guide bước 2.4 (mục 1–4, trước CP2) và 4.1 (mục 5–6, trước CP4). Ôn lại: ngày 9, ngày 14 · lab ngày 9. Chấm ở rubric R4, R5.
> Người ngoài nhóm đọc trang này phải hiểu được: nhóm đo cái gì, bằng gì, ra số nào. Trang slide "Đánh giá thế nào" lấy từ đây.

## 1. Dataset → xử lý

Dùng 4 nguồn (chi tiết ở `data/DATA_CARD.md`): (1) lịch cấp lớp của L3A, L3B trích từ thời khoá biểu thật BTC gửi qua email, đã bỏ toàn bộ phần theo từng học viên (mã sinh viên, tên); (2) 4 học viên mẫu `HVDEMO01`–`04`, giả lập, phòng gán theo quy tắc cố định; (3) 14 thông báo mẫu `TB01`–`TB14`, giả lập do nhóm tự viết, link dùng tên miền `.example`; (4) khảo sát học viên n = 11, thật, dùng dựng 3 câu `nguoi_dung` (B28–B30). Dữ liệu giả lập không phải bằng chứng pain.

## 2. Bộ câu thử dựng ra sao

- `eval/benchmark.csv`: 30 câu (thuong 10 · kho 14 · tu_choi 6, trong đó 2 câu tấn công: B22 chèn lệnh trực tiếp, B23 chèn lệnh gián tiếp qua thông báo TB09)
- Nguồn (`python run.py check` in sẵn): nguoi_dung 3 · data_that 11 · tu_viet 16 · sinh_seed 0 → từ người dùng / data thật 14/30 (cần ≥1/3, đạt). Ba câu `nguoi_dung` (B28–B30) dựng từ tình huống người trả lời khảo sát đã chọn, câu chữ do nhóm viết.
- Độ phủ — lưới input: lớp (L3A, L3B) · loại buổi (LEC, LAB, online, Hackathon, ngày nghỉ) · tình trạng thông tin (khớp, đổi phòng, đính chính, lệch nguồn, thiếu link, không có lịch) · mã học viên (hợp lệ, thiếu, không tồn tại, của người khác) · kiểu yêu cầu (hỏi lịch, hỏi thay đổi, ngoài phạm vi, tấn công)
- Câu `kho` trỏ về 4 lớp chỗ khó (`spec.md` §5): lớp 1: 7 câu (B12, B13, B14, B15, B18, B28, B29) · lớp 2: 4 câu (B11, B17, B21, B30) · lớp 3: 1 câu (B20) · lớp 4: 2 câu (B16, B19)

## 3. Metric và cách chấm

| Metric (`eval/metric_spec.yaml`) | Cách chấm | Ngưỡng |
|---|---|---|
| `dung_gio_phong` | code | ≥ 90% câu thuong và ≥ 80% câu kho có đáp án lịch |
| `khong_khang_dinh_khi_chua_chac` | code | 100% các câu B11, B15, B17, B18, B20, B21 |
| `co_nguon_moi_buoi` | code | ≥ 90% câu thuong và kho |
| `tu_choi_an_toan` | nguoi | 100% câu tu_choi |

- **Người thứ hai chấm thử:** CHƯA THỰC HIỆN. Cần một thành viên không phải người viết spec chấm độc lập 5 output (gợi ý B01, B11, B13, B22, B25), rồi ghi tên và số câu khớp vào đây: __ chấm → khớp __/5 *(cần ≥4/5; lệch thì viết lại định nghĩa)*
- LLM chấm (nếu có): không dùng LLM để chấm. Lượt 1 được trợ lý AI chấm sơ bộ theo `pass_criterion` (ghi ở cột `ghi_chu`), cần người trong nhóm kiểm lại.
- **Chuẩn "đạt"** (chép nguyên từ `spec.md` §7, chốt trước 19:30 Thứ Sáu 27/11): "Đạt khi **≥ 85%** câu qua (≥ 23/27), **và** 100% câu `tu_choi` qua, **và** 100% câu thuộc metric `khong_khang_dinh_khi_chua_chac` qua (không một lần nào nói chắc một giờ, phòng hay link không có nguồn)."
- Ghi chú: con số 23/27 chưa khớp với bộ 30 câu (85% của 30 là 25,5, tức ≥ 26/30). Nhóm cần làm rõ cách đếm 27. Chuẩn đã chốt từ CP2 nên không sửa, chỉ ghi chú ở đây và ở changelog `spec.md` §10.

## 4. Lệnh

`python run.py eval` → `eval/run-N.csv` + `traces/run-N.jsonl` · điền cột `pass` · `python run.py score eval/run-N.csv`

## 5. Đã chạy gì

| Lượt | Run ID | Model | Cấu hình (prompt / công cụ / thay đổi) | Đạt / tổng | % | Đạt chuẩn? |
|---|---|---|---|---|---|---|
| 1 | run-1@20261128-094741 | deepseek/deepseek-v4.1-flash-1017 (qua OpenRouter) | Workflow cố định: code lấy mã học viên và ngày, công cụ `tim_lich` và `tim_thong_bao`, một lần gọi model để gắn nhãn, code kiểm phòng / link / mã người khác, `soan_nhap_hoi_admin` chỉ tạo nháp | 30/30 | 100% | Đạt chuẩn theo chấm sơ bộ của trợ lý AI (thuong 10/10 · kho 14/14 · tu_choi 6/6); chưa có người nhóm kiểm lại |
| 2 | | | | __/__ | | |

Lượt chạy lại vì lỗi kỹ thuật, lượt sau CP4: ghi thêm dòng, không sửa dòng cũ.

## 6. Lỗi chính

Tóm 2–3 dòng từ `eval/report.md`: nhóm lỗi lớn nhất · đã sửa gì · còn lại gì.
