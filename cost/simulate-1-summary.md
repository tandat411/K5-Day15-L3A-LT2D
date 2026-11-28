# Tóm tắt mô phỏng simulate-1@20261128-154631

Do `python run.py simulate` sinh ra — không sửa tay. Chép bảng sang `cost/cost-estimate.md`.

| Persona | Số phiên mô phỏng | Lượt hỏi / phiên | Token vào / phiên | Token ra / phiên | Gọi model / phiên | Gọi công cụ / phiên |
|---|---:|---:|---:|---:|---:|---:|
| dung_it | 23 | 1 | 1635 | 169 | 0.9 | 1.9 |
| dung_vua | 18 | 3 | 5770 | 618 | 2.9 | 6.7 |
| dung_nhieu | 9 | 5 | 8176 | 967 | 4.7 | 9.2 |

Tỉ lệ đạt dùng để tính: 22/30 (73%) — lượt run-2@20261128-153858

- Tỉ lệ đạt lấy từ lượt nhóm chọn: eval/run-2.csv (--rate-from).

| Model (giá) | Chi phí / phiên | Chi phí / task thành công | Chi phí / câu hỏi đạt | Chi phí / tháng — thấp (300 người) | Chi phí / tháng — cơ sở (700 người) | Chi phí / tháng — cao (1.000 người) | Chi phí / người / tháng (cơ sở) |
|---|---:|---:|---:|---:|---:|---:|---:|
| gemini-3.1-flash-lite (vào 0.25 · ra 1.5 $/1M) | $0.0018 | $0.0024 | $0.00100 | $6.72 | $15.69 | $22.41 | $0.0224 |
| gemini-4-hydrogen (vào 1.5 · ra 7.5 $/1M) | $0.0100 | $0.0137 | $0.0056 | $37.62 | $87.77 | $125.39 | $0.1254 |

- Chi phí / task thành công = chi phí / phiên ÷ tỉ lệ đạt. Chi phí / câu hỏi đạt = chi phí / phiên ÷ số lượt hỏi trung bình mỗi phiên (2.4) ÷ tỉ lệ đạt — tỉ lệ đạt đo theo từng câu thử.
- Token đo trên model: gemini-3.5-flash-lite. Giá tính theo từng model trong bảng — model khác bộ tách token thì số token thật có thể lệch; ghi rõ "đo trên model X, tính giá model Y" trong cost/cost-estimate.md.
- Phiên lỗi (không tính vào trung bình): 0/50.
