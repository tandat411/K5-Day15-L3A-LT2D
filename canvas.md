# Canvas — LT2D · Track A

> Điền ở guide bước 1.4. CP1 17:00 Thứ Sáu 27/11: nộp bản đầu, đủ 7 dòng (dòng 4 được ghi giả thuyết + nguồn sẽ kiểm).
> CP2 19:30 Thứ Sáu 27/11: cập nhật (số bằng chứng đầu, lát cắt đã chốt) và điền dòng "Đã đổi gì so với CP1".
> Track F: chép thêm thẻ đề của nhóm (khung trong file track F) xuống dưới bảng này.

| # | Dòng | Nhóm điền |
|---|---|---|
| 1 | Track + lát cắt dự kiến | **Track A (EdTech)** — hướng A5 *Vận hành đào tạo* (có dùng nguyên tắc A2: trả lời dựa trên nguồn chính thức). **Tầm nhìn sản phẩm:** ứng dụng web PWA cài được lên màn hình chính, cung cấp lịch và thông tin vận hành theo vai trò. **Lát cắt hackathon:** học viên L3A/L3B hỏi lịch một buổi sắp tới; hệ thống đối chiếu lịch với thông báo và trả giờ · phòng · link kèm nguồn, hoặc báo chưa chắc/chuyển admin. |
| 2 | Người dùng chính (một vai cụ thể — không phải "học viên nói chung") | **Trong lát cắt hackathon:** học viên L3A/L3B cần biết chính xác buổi sắp tới của mình diễn ra lúc nào, ở phòng nào hoặc qua link nào. **Trong tầm nhìn sản phẩm:** sinh viên xem lịch học và hoạt động liên quan; giảng viên xem lịch dạy, workshop và office hour; lab coach/mentor xem duty hoặc ca trực và workshop được phân công; admin quản lý toàn hệ thống. Các vai trò ngoài học viên là phạm vi sản phẩm tổng thể, chưa phải người dùng đã được kiểm chứng cho lát cắt này. |
| 3 | Pain một câu: ai — đang làm gì — vướng đâu — hậu quả | **Pain đã chọn để kiểm chứng:** học viên L3A/L3B tìm lịch một buổi sắp tới nhưng thông tin về lịch, link và thay đổi nằm ở nhiều nguồn như Outlook/email, Discord và Phoenix; có thể không biết nguồn nào mới nhất, dẫn đến mất thời gian dò, đến nhầm phòng hoặc lỡ buổi. **Pain của giảng viên, lab coach và mentor** về lịch dạy/ca trực là giả thuyết sản phẩm cần nghiên cứu riêng, chưa dùng làm bằng chứng cho lát cắt hackathon. |
| 4 | Bằng chứng đầu — CP1: giả thuyết + nguồn sẽ kiểm · CP2: số đầu tiên + 1 trích dẫn | **CP1 (giả thuyết, chưa có số):** ≥2/3 học viên được phỏng vấn kể được một lần trong 1 tháng qua phải mở từ 2 nơi trở lên mới biết giờ/phòng của một buổi; ≥60% (12/20) người trả khảo sát nói vậy. Chi tiết: `evidence/hypothesis.md`. **Nguồn sẽ kiểm:** phỏng vấn ≥3 học viên (chính) + khảo sát ≥20 học viên (kiểm lại); thêm 1–2 lab coach / giảng viên để hỏi về chuyện đổi lịch / đổi phòng. `data/training-ops/` chỉ dùng để dựng bản thử, **không** tính là bằng chứng pain. *CP2: điền số đầu tiên + 1 trích dẫn.* |
| 5 | **Lát cắt MỘT CÂU** (1 người dùng · 1 việc · 1 quyết định AI · 1 kết quả) | Một học viên L3A/L3B hỏi lịch của một buổi → AI đối chiếu các thông báo từ các nguồn (dán / xuất từ Outlook, Gmail, Discord, Phoenix), **quyết định thông tin nào mới nhất và đáng tin** → trả về giờ · phòng · link online kèm nguồn; nếu các nguồn mâu thuẫn hoặc thiếu thì nói rõ và chuyển người xác nhận. |
| 6 | AI tự làm đến đâu + 1 dòng lý do: sai thì ai chịu gì | **AI tự trả lời khi các nguồn khớp nhau; khi mâu thuẫn hoặc thiếu căn cứ thì không đoán, chuyển người xác nhận (key coach / ban đào tạo).** Lý do: AI sai thì học viên đến nhầm phòng hoặc lỡ buổi, nên chỉ trả lời khi có căn cứ. Việc gửi thông báo ra ngoài chỉ tạo bản nháp chờ người duyệt. |
| 7 | Phân công có tên | *(nhóm điền: Mai Lâm Tấn Đạt · Nguyễn Trần Tú Trân · Phạm Duy Đức · Nguyễn Thuỳ Lam — chưa chốt ai làm gì)* |
| — | *(CP2)* Đã đổi gì so với CP1 | |

### Tầm nhìn sản phẩm (ngoài lát cắt hackathon)

Ứng dụng web PWA cài được lên màn hình chính, có giao diện và quyền truy cập theo vai trò:

- **Sinh viên:** xem lịch học và các workshop, office hour, mentor duty có liên quan.
- **Giảng viên:** xem lịch dạy, workshop và office hour được phân công hoặc liên quan.
- **Lab coach và mentor:** xem duty/ca trực và workshop được phân công.
- **Admin:** quản lý người dùng, vai trò, lịch và workshop; nhập dữ liệu; cấu hình tích hợp và thiết lập hệ thống.

Đây là tầm nhìn nhiều vai trò. Lát cắt của lab vẫn chỉ tập trung vào tra cứu và đối chiếu lịch sắp tới cho học viên L3A/L3B.
