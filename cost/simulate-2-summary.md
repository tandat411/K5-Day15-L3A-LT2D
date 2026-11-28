# Tóm tắt mô phỏng simulate-2@20261128-162411

Do `python run.py simulate` sinh ra — không sửa tay. Chép bảng sang `cost/cost-estimate.md`.

| Persona | Số phiên mô phỏng | Lượt hỏi / phiên | Token vào / phiên | Token ra / phiên | Gọi model / phiên | Gọi công cụ / phiên |
|---|---:|---:|---:|---:|---:|---:|
| dung_it | 23 | 1 | 1793 | 170 | 0.9 | 1.9 |
| dung_vua | 18 | 3 | 6305 | 625 | 2.9 | 6.7 |
| dung_nhieu | 9 | 5 | 9029 | 967 | 4.7 | 9.2 |

Tỉ lệ đạt dùng để tính: 27/30 (90%) — lượt run-6@20261128-161846

- Tỉ lệ đạt lấy từ lượt nhóm chọn: eval/run-6.csv (--rate-from).

| Model (giá) | Chi phí / phiên | Chi phí / task thành công | Chi phí / câu hỏi đạt | Chi phí / tháng — thấp (300 người) | Chi phí / tháng — cơ sở (700 người) | Chi phí / tháng — cao (1.000 người) | Chi phí / người / tháng (cơ sở) |
|---|---:|---:|---:|---:|---:|---:|---:|
| gemini-3.5-flash-lite (vào 0.3 · ra 2.5 $/1M) | $0.0026 | $0.0029 | $0.0012 | $9.84 | $22.95 | $32.79 | $0.0328 |
| gemini-3.1-flash-lite (vào 0.25 · ra 1.5 $/1M) | $0.0019 | $0.0021 | $0.00086 | $7.13 | $16.64 | $23.78 | $0.0238 |
| gemini-4-hydrogen (vào 1.5 · ra 7.5 $/1M) | $0.0107 | $0.0118 | $0.0049 | $40.06 | $93.48 | $133.55 | $0.1335 |

- Chi phí / task thành công = chi phí / phiên ÷ tỉ lệ đạt. Chi phí / câu hỏi đạt = chi phí / phiên ÷ số lượt hỏi trung bình mỗi phiên (2.4) ÷ tỉ lệ đạt — tỉ lệ đạt đo theo từng câu thử.
- Token đo trên model: gemini-3.5-flash-lite. Giá tính theo từng model trong bảng — model khác bộ tách token thì số token thật có thể lệch; ghi rõ "đo trên model X, tính giá model Y" trong cost/cost-estimate.md.
- Phiên lỗi (không tính vào trung bình): 0/50.
