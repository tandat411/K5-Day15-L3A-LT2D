# Tóm tắt mô phỏng simulate-1@20261128-121847

Do `python run.py simulate` sinh ra — không sửa tay. Chép bảng sang `cost/cost-estimate.md`.

| Persona | Số phiên mô phỏng | Lượt hỏi / phiên | Token vào / phiên | Token ra / phiên | Gọi model / phiên | Gọi công cụ / phiên |
|---|---:|---:|---:|---:|---:|---:|
| dung_it | 18 | 1 | 943 | 233 | 0.8 | 1.6 |
| dung_vua | 11 | 2 | 2481 | 591 | 1.9 | 4.0 |
| dung_nhieu | 3 | 3 | 3964 | 1117 | 3.0 | 6.7 |

Tỉ lệ đạt dùng để tính: 30/30 (100%) — lượt run-5@20261128-120801

- Tỉ lệ đạt lấy từ lượt nhóm chọn: eval/run-5.csv (--rate-from).

| Model (giá) | Chi phí / phiên | Chi phí / task thành công | Chi phí / câu hỏi đạt | Chi phí / tháng — thấp (360 người) | Chi phí / tháng — cơ sở (721 người) | Chi phí / tháng — cao (1.083 người) | Chi phí / người / tháng (cơ sở) |
|---|---:|---:|---:|---:|---:|---:|---:|
| openai/gpt-oss-20b (vào 0.075 · ra 0.3 $/1M) | $0.00026 | $0.00026 | $0.00017 | $1.50 | $2.99 | $4.50 | $0.0042 |
| openai/gpt-oss-120b (vào 0.15 · ra 0.6 $/1M) | $0.00053 | $0.00053 | $0.00034 | $2.99 | $5.99 | $9.00 | $0.0083 |

- Chi phí / task thành công = chi phí / phiên ÷ tỉ lệ đạt. Chi phí / câu hỏi đạt = chi phí / phiên ÷ số lượt hỏi trung bình mỗi phiên (1.5) ÷ tỉ lệ đạt — tỉ lệ đạt đo theo từng câu thử.
- Token đo trên model: openai/gpt-oss-120b. Giá tính theo từng model trong bảng — model khác bộ tách token thì số token thật có thể lệch; ghi rõ "đo trên model X, tính giá model Y" trong cost/cost-estimate.md.
- Phiên lỗi (không tính vào trung bình): 18/50.
