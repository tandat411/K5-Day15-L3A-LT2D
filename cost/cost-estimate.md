# Chi phí khi dùng thật

> Điền ở guide bước 4.2, nộp ở CP4 14:30 Thứ Bảy 28/11. Ôn lại: ngày 13, ngày 1, ngày 14 · lab ngày 13, lab ngày 14. Chấm ở rubric R6.
> Số **không điền tay**: điền `cost/personas.yaml` → `python run.py simulate` → chép bảng trong `cost/simulate-N-summary.md` vào đây.
> Lúc build dùng gói miễn phí vẫn tính theo **giá gói trả phí** — đây là chi phí cho lúc đưa vào dùng thật.

*Chạy lúc 16:24 ngày 28/11, sau mốc CP4.*

## 1. Đầu vào

- **Persona** (`cost/personas.yaml`): 3 kiểu.

  | Persona | Tỉ lệ | Phiên / người / tháng | Lượt hỏi / phiên |
  |---|---|---|---|
  | `dung_it` | 50% | 4 | 1 |
  | `dung_vua` | 30% | 10 | 3 |
  | `dung_nhieu` | 20% | 20 | 5 |

  Nguồn: **(tự ước tính)**. Đây vẫn là số mẫu của khung; nhóm chưa có phỏng vấn hay khảo sát đo tần suất hỏi lịch. Trần tham khảo: 22 ngày học / tháng *(data_that, `spec.md` §8)*.
- **Số người dùng thật** 3 kịch bản: thấp 300 · cơ sở 700 · cao 1.000.
  - Nguồn cơ sở: lớp L3 hơn 700 học viên *(guide 4.2 của BTC)*.
  - Thấp, cao: *(tự ước tính)*.
  - Cả 4 lớp có 1.083 học viên *(data_that, `data/DATA_CARD.md`)*.
- **Giá** 3 mức model, từ `further-reading/model-prices.md` (BTC tra https://ai.google.dev/gemini-api/docs/pricing ngày 25/11/2026), đơn vị USD / 1 triệu token:

  | Model | Vào | Ra | Ghi chú |
  |---|---|---|---|
  | `gemini-3.5-flash-lite` | 0.30 | 2.50 | model đang dùng |
  | `gemini-3.1-flash-lite` | 0.25 | 1.50 | rẻ hơn |
  | `gemini-4-hydrogen` | 1.50 | 7.50 | lớn hơn |
- **Tỉ lệ đạt** dùng để tính: 27/30 (90%), lấy từ lượt `run-6@20261128-161846` (lượt 2 của `eval/report.md`).
- **Đo token** trên model `gemini-3.5-flash-lite`. Tính giá cho `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite` và `gemini-4-hydrogen`. Model khác bộ tách token thì số token thật có thể lệch.

## 2. Kết quả mô phỏng

Lượt mô phỏng: `cost/simulate-2.csv` · run ID `simulate-2@20261128-162411` · 50 phiên · seed 42 · phiên lỗi 0/50. Chạy bằng bản cuối của agent (sau cải tiến ở `eval/report.md` §3).

| Persona | Số phiên mô phỏng | Lượt hỏi / phiên | Token vào / phiên | Token ra / phiên | Gọi model / phiên | Gọi công cụ / phiên |
|---|---:|---:|---:|---:|---:|---:|
| dung_it | 23 | 1 | 1793 | 170 | 0.9 | 1.9 |
| dung_vua | 18 | 3 | 6305 | 625 | 2.9 | 6.7 |
| dung_nhieu | 9 | 5 | 9029 | 967 | 4.7 | 9.2 |

| Model | Chi phí / phiên | Chi phí / task thành công | / tháng — thấp (300) | / tháng — cơ sở (700) | / tháng — cao (1.000) | / người / tháng (cơ sở) |
|---|---|---|---|---|---|---|
| gemini-3.5-flash-lite (vào 0.30 · ra 2.50) | $0.0026 | $0.0029 | $9.84 | $22.95 | $32.79 | $0.0328 |
| gemini-3.1-flash-lite (vào 0.25 · ra 1.50) | $0.0019 | $0.0021 | $7.13 | $16.64 | $23.78 | $0.0238 |
| gemini-4-hydrogen (vào 1.50 · ra 7.50) | $0.0107 | $0.0118 | $40.06 | $93.48 | $133.55 | $0.1335 |

Chi phí / task thành công = chi phí trung bình mỗi phiên ÷ tỉ lệ đạt (90%) — **không coi như đạt 100%**. Chi phí / câu hỏi đạt (model đang dùng): $0.0012.

Lượt `simulate-1@20261128-154631` (bản **trước** khi sửa, tỉ lệ đạt 73% từ `run-2`) cho chi phí / task thành công $0.0024 với `gemini-3.1-flash-lite`, so với $0.0021 ở bản cuối:
- tỉ lệ đạt cao hơn làm giảm chi phí / task;
- token vào / phiên tăng khoảng 10% vì có thêm trường phòng chính thức.

## 3. So với impact

- **Impact / người / tháng** (`spec.md` §2): khoảng **3,8 lần lỡ hoặc nhầm lịch / người / tháng** *(tự ước tính từ mẫu khảo sát 11 người)*. Với 700 học viên là khoảng 2.670 lần / tháng. 6/11 người nói một lần như vậy làm mất một phần buổi học trở lên *(khảo sát câu 7)*.
- **Chi phí / người / tháng** (cơ sở, model `gemini-3.5-flash-lite`): **$0.0328**, chưa tới 1.000 đồng. Cả lớp 700 người khoảng $23 / tháng.
- **Kết luận — đáng làm không:** đáng.
  - Phần gọi model gần như không đáng kể so với một lần lỡ hoặc đi nhầm phòng.
  - Chi phí thật nằm ở ngoài model (xem §4).
  - Điều kiện: chất lượng phải đạt chuẩn — hiện mới 27/30, còn trượt câu từ chối và câu "không khẳng định khi chưa chắc".

## 4. *(Muốn sâu hơn, không bắt buộc)*

- **Độ nhạy theo model:**
  - Đổi sang `gemini-3.1-flash-lite`: −27% chi phí ($22.95 → $16.64 / tháng ở kịch bản cơ sở). Chưa đo lại tỉ lệ đạt trên model đó.
  - Đổi sang `gemini-4-hydrogen`: ×4 chi phí. Chỉ đáng khi model nhỏ không đạt chuẩn.
- **Token vào chiếm phần lớn:** ~1.800 token vào so với ~190 token ra mỗi câu (prompt + lịch + thông báo). Cắt bớt thông báo không liên quan hoặc cache phần prompt cố định sẽ giảm nhiều nhất.
- **Chi phí ngoài model** (chưa có số, cần nhóm ước tính):
  - hosting web app + Postgres;
  - lưu trữ ảnh;
  - giờ công admin dán và duyệt thông báo, xử lý bản nháp "lệch nguồn".
