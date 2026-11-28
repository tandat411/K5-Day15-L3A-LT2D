# Chi phí khi dùng thật

> Điền ở guide bước 4.2, nộp ở CP4 14:30 Thứ Bảy 28/11. Ôn lại: ngày 13, ngày 1, ngày 14 · lab ngày 13, lab ngày 14. Chấm ở rubric R6.
> Số **không điền tay**: điền `cost/personas.yaml` → `python run.py simulate` → chép bảng trong `cost/simulate-N-summary.md` vào đây.
> Lúc build dùng gói miễn phí vẫn tính theo **giá gói trả phí** — đây là chi phí cho lúc đưa vào dùng thật.

## 1. Đầu vào

- **Persona** (`cost/personas.yaml`): 3 kiểu, tỷ trọng 50% / 30% / 20%, tương ứng 4 / 10 / 22 phiên mỗi người mỗi tháng; lượt hỏi mỗi phiên là 1 / 2 / 3. Tần suất và tỷ trọng là giả định tự ước tính, chưa khảo sát.
- **Số người dùng**: thấp 360 · cơ sở 721 · cao 1.083. Nguồn và cách chọn kịch bản: `data/DATA_CARD.md`, xem `cost/personas.yaml`.
- **Giá tham chiếu**: Groq `openai/gpt-oss-20b` $0.075/$0.30 và `openai/gpt-oss-120b` $0.15/$0.60 cho 1M token vào/ra; nguồn, URL và ngày xem trong `cost/personas.yaml` và `further-reading/model-prices.md`.
- **Tỉ lệ đạt**: 30/30 (100%) — `run-5@20261128-120801` (`eval/run-5.csv`).
- Đo token trên `openai/gpt-oss-120b`; tính giá cho `openai/gpt-oss-20b` và `openai/gpt-oss-120b`.

## 2. Kết quả mô phỏng

Lượt gần nhất: `cost/simulate-1.csv` · run ID `simulate-1@20261128-121847` · 50 phiên dự kiến, seed 42; **32 thành công, 18 lỗi HTTP 429 do quota TPD**. Lượt `simulate-2` bị dừng trước khi sinh đủ lượt nên không được tính.

**Ước tính sơ bộ — không phải lượt mô phỏng hợp lệ để chốt.** Tính token trung bình theo persona từ các phiên hoàn tất (dùng thưa 18, dùng vừa 11, dùng nhiều 3), sau đó áp tỷ trọng/nhịp sử dụng trong `personas.yaml`. Mẫu persona dùng nhiều chỉ có 3 phiên và lỗi quota khiến dữ liệu thiếu không ngẫu nhiên; sai số có thể đáng kể. Ước tính không tính token từ các lượt thành công trước khi một phiên gặp lỗi, nên chi phí phát sinh thực tế có thể cao hơn; cũng không gồm hosting, lưu trữ hay giờ admin. Chạy lại đủ 50 phiên khi quota hồi phục để thay các số này.

| Model | Chi phí / phiên | Chi phí / task thành công | / tháng — thấp | / tháng — cơ sở | / tháng — cao | / người / tháng (cơ sở) |
|---|---|---|---|---|---|---|
| `openai/gpt-oss-20b` *(ước tính)* | $0.00031 | $0.00031 | $1.50 | $2.99 | $4.50 | $0.0042 |
| `openai/gpt-oss-120b` *(ước tính)* | $0.00061 | $0.00061 | $2.99 | $5.99 | $9.00 | $0.0083 |

Chi phí / task thành công = chi phí trung bình mỗi phiên ÷ tỉ lệ đạt. Tạm dùng benchmark run-5 (30/30, 100%), nhưng kết quả chi phí trong bảng vẫn là **ước tính sơ bộ** do mô phỏng có lỗi quota.

## 3. So với impact

- Impact ước tính / người / tháng (`spec.md` §2): khoảng 3,8 lần lỡ hoặc nhầm buổi; đây là ngoại suy từ khảo sát n=11, chưa đại diện toàn khoá.
- Chi phí / người / tháng (kịch bản cơ sở, ước tính): khoảng $0.0042 với 20B hoặc $0.0083 với 120B; chưa gồm hạ tầng và vận hành.
- **Kết luận một dòng — đáng làm không:** chi phí model ước tính thấp so với quy mô người dùng, nhưng chưa chốt vì thiếu 18/50 phiên và impact vẫn ngoại suy từ khảo sát n=11.

## 4. *(Muốn sâu hơn, không bắt buộc)*

- Bảng độ nhạy: model rẻ hơn · cache · cắt ngữ cảnh · giới hạn bước — mỗi cần gạt đổi chi phí bao nhiêu
- Chi phí ngoài model: hosting, lưu trữ, giờ công người duyệt
- Quy mô nào thì bài toán còn đáng làm
