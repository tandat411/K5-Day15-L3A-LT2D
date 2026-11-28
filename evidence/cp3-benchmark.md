# Bằng chứng benchmark CP3

## Kết quả được chấm

- Lượt đối chiếu trước khi sửa agent: `run-2@20261128-105649`, **25/30 (83%)**, chưa đạt chuẩn.
- Lượt tốt nhất sau cải tiến: `run-5@20261128-120801`, **30/30 (100%)** — thuong 10/10, kho 14/14, tu_choi 6/6.
- Model: `openai/gpt-oss-120b` qua Groq. Run-5 có đủ 30 câu, không lỗi API.
- Tiêu chí/expected giữ nguyên; không thay chuẩn đạt đã ghi ở `spec.md` §7.

## Lỗi, sửa đổi, bằng chứng

Ở run-2, các câu B06, B09, B10, B15 thiếu dữ kiện bắt buộc; B14 thiếu lịch sử đổi phòng. Agent được cập nhật để hoàn thiện các trường có trong dữ liệu truy xuất, và TB12 được làm rõ là đổi từ D302 sang D303. Run-5 đạt cả năm câu đã sửa.

| Câu | Điều cần có | Kết quả ở run-5 |
|---|---|---|
| B06 | Ngày không có buổi, nêu buổi tiếp theo và giờ lệch nếu phù hợp | Đạt theo `pass_criterion` |
| B09 | Hạn và URL form chính thức | Đạt theo `pass_criterion` |
| B10 | Cả giờ và phòng | Đạt theo `pass_criterion` |
| B14 | Phòng mới và lịch sử D302 → D303 | Đạt theo `pass_criterion` |
| B15 | Online, chưa có link chính thức | Đạt theo `pass_criterion` |

## Tệp có thể kiểm tra lại

- Bảng câu trả lời và ghi chú chấm: `eval/run-5.csv` (cột `expected` và `pass_criterion` được giữ nguyên).
- Trace theo từng câu: `traces/run-5.jsonl`.
- Cách chấm, ngưỡng và lịch sử lỗi: `eval/README.md`, `eval/report.md`.
- Dữ liệu demo có thông báo synthetic và mã HVDEMO; kết quả này chưa chứng minh chất lượng trên thông báo BTC thật.
- Rà soát độc lập của người thứ hai trên 5 output vẫn cần một thành viên thực hiện; không tự ghi thay kết quả đó.

## Mô phỏng chi phí

`simulate-1@20261128-121847` tạo 50 dòng với seed 42; 32 thành công (dùng thưa 18, dùng vừa 11, dùng nhiều 3), 18 phiên lỗi quota TPD của Groq. Dự toán sơ bộ trong `cost/cost-estimate.md` lấy trung bình token theo persona từ các phiên hoàn tất rồi áp tỷ trọng persona cấu hình; mẫu dùng nhiều nhỏ và dữ liệu thiếu không ngẫu nhiên nên **không phải kết quả để chốt**. Ước tính không tính token từ các lượt thành công trước khi phiên gặp lỗi, nên có thể thấp hơn chi phí API thực tế. Lượt chạy lại `simulate-2` bị dừng trước khi đủ phiên, không tính. CSV/trace lần đầu được giữ tại `cost/simulate-1.csv`, `traces/simulate-1.jsonl`, `cost/simulate-1-summary.md`; cần mô phỏng lại sau khi quota hồi phục.
