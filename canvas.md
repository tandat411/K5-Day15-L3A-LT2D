# Canvas — LT2D · Track A

> Điền ở guide bước 1.4. CP1 17:00 Thứ Sáu 27/11: nộp bản đầu, đủ 7 dòng (dòng 4 được ghi giả thuyết + nguồn sẽ kiểm).
> CP2 19:30 Thứ Sáu 27/11: cập nhật (số bằng chứng đầu, lát cắt đã chốt) và điền dòng "Đã đổi gì so với CP1".
> Track F: chép thêm thẻ đề của nhóm (khung trong file track F) xuống dưới bảng này.

| # | Dòng | Nhóm điền |
|---|---|---|
| 1 | Track + lát cắt dự kiến | Track A (EdTech). Trợ lý học bài pre-class bám tài liệu khoá, dùng khi học viên học ngoài giờ TA |
| 2 | Người dùng chính (một vai cụ thể — không phải "học viên nói chung") | Học viên AI20K lớp L3 đang đi làm, tự học pre-class buổi tối sau giờ làm |
| 3 | Pain một câu: ai — đang làm gì — vướng đâu — hậu quả | Học viên đi làm tự học pre-class buổi tối, kẹt một khái niệm lúc ngoài giờ TA, không có ai giải thích bám tài liệu khoá nên hỏi chatbot chung và chép đáp án. Hậu quả là nộp được bài nhưng không tự làm lại được, hoặc bỏ dở và nộp sát hạn |
| 4 | Bằng chứng đầu — CP1: giả thuyết + nguồn sẽ kiểm · CP2: số đầu tiên + 1 trích dẫn | **CP1: đây mới là giả thuyết, chưa có số** (xem `evidence/hypothesis.md`). Giả thuyết đúng nếu ≥2/3 học viên phỏng vấn kể được ≥1 lần trong tháng qua họ kẹt ngoài giờ TA rồi bỏ dở, nộp sát hạn hoặc chép đáp án AI *(ngưỡng tự chọn)*. Nguồn sẽ kiểm: phỏng vấn 3–5 học viên ngoài nhóm và 1 TA (nguồn chính); data BTC `data/preclass/` (nhật ký hành vi thật, để kiểm lại) |
| 5 | **Lát cắt MỘT CÂU** (1 người dùng · 1 việc · 1 quyết định AI · 1 kết quả) | Khi **học viên đi làm** hỏi bài pre-class **ngoài giờ TA**, AI **quyết định một trong ba cách: trả lời bằng tài liệu khoá kèm mã mục; chỉ gợi ý bước đầu nếu là bài đang mở; hoặc nói thẳng "tài liệu không có" và soạn nháp chuyển TA**. Kết quả mong muốn: học viên **hiểu đúng bài mà không nhận đáp số và không học theo nguồn bịa** |
| 6 | AI tự làm đến đâu + 1 dòng lý do: sai thì ai chịu gì | AI **tự làm** ba việc: tra tài liệu, giải thích kèm mã mục, gợi ý bước đầu. AI **chỉ soạn nháp** câu chuyển TA, TA bấm nhận rồi mới gửi. AI **không được** đưa đáp số bài đang mở và **không được** đăng FAQ. Hạn nộp do code trả nguyên văn từ trang khoá học, model không diễn đạt lại. Lý do: nếu AI sai thì học viên là người chịu (học sai mà không biết, hoặc nộp trễ); một câu FAQ sai thì cả lớp chịu |
| 7 | Phân công có tên | *(Nhóm điền tên, khớp cột "Phần việc chính" ở `TEAMS.md`. Gợi ý 4 mảng:)* ____: bằng chứng (phỏng vấn, khảo sát, `evidence/`) · ____: bộ câu thử và metric (`eval/`, `data/DATA_CARD.md`) · ____: code agent và nối model (`codebase/`) · ____: spec, chi phí, slide (`spec.md`, `cost/`, `slides/`) |
| — | *(CP2)* Đã đổi gì so với CP1 | |
