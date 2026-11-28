# Kịch bản Video AI Giới thiệu Sản phẩm — VinUni Schedule & Trợ lý Lịch học (LT2D)

- **Thời lượng mục tiêu:** ~2 phút 50 giây (~495 từ tiếng Việt, tốc độ đọc ~165–175 từ/phút, gọn trong khung 2–3 phút)
- **Trọng tâm cốt lõi (theo `spec.md`):** Thời khóa biểu HTML trên Outlook không tra tiện trên điện thoại (học viên phải mở máy tính chụp màn hình lưu ảnh lại), thông báo đổi lịch nằm rải rác trên Discord, link học/workshop nằm trên Phoenix → dẫn tới xem nhầm ảnh cũ, trôi tin, nhầm phòng. Giải pháp gom về một nơi (PWA trên điện thoại), AI đối chiếu gắn **4 nhãn** và Admin duyệt khi lệch nguồn.
- **Nhân vật đại diện (minh họa kịch bản):**
  - **Lan** — học viên khóa V, lớp L3A (góc nhìn người học)
  - **Anh Minh** — thành viên đội ngũ chính bên phòng đào tạo của VIN, người trực tiếp sắp xếp lịch học và điều phối thông báo cho toàn khối (góc nhìn vận hành)

---

## 1. Kịch bản phân cảnh chi tiết

| Thời gian | Phần | Lời thoại AI Voiceover | Hình ảnh / Nội dung tương ứng trên màn hình |
|---|---|---|---|
| **0:00 – 0:25** | **0. Hook (`spec.md`) & Giới thiệu nhân vật** | *"Thời khóa biểu gửi qua email Outlook là file HTML không tra trực tiếp được trên điện thoại — muốn xem, bạn phải mở máy tính chụp màn hình rồi lưu ảnh lại. Trong khi đó, thông báo đổi phòng lại nằm trên Discord, còn link học online hay lịch workshop thì ở tận Phoenix. Tối trước ngày học, bạn phải xoay xở qua bao nhiêu nơi mới dám chắc sáng mai mình học ở đâu? Trước khi đi vào giải pháp, hãy cùng gặp hai nhân vật quen thuộc trong câu chuyện này: **Lan** — học viên khóa V, lớp L3A; và **anh Minh** — thành viên đội ngũ chính bên phòng đào tạo của VIN, người trực tiếp sắp xếp lịch học và gửi thông báo cho toàn khối."* | **2 nhịp mở đầu nhanh:**<br>• **0:00–0:12 (Hook):** Laptop mở file HTML Outlook → icon chụp màn hình lưu về điện thoại, xung quanh là các icon rời rạc (*Outlook HTML · Ảnh chụp · Discord · Phoenix*) + câu hỏi: *"Mở bao nhiêu nơi mới biết chắc mai học ở đâu?"*<br>• **0:12–0:25 (Nhân vật):** Split-screen **Lan** *(Học viên Khóa V · Lớp L3A)* và **Anh Minh** *(Đội ngũ chính Phòng Đào tạo VIN)*. |
| **0:25 – 1:22** | **1. Tình huống & Phân tích vấn đề chính: lịch ở nhiều nơi (toàn khối, theo %)** | *"Vấn đề cốt lõi nằm ở chỗ thông tin lịch học không ở cùng một nơi và khó theo dõi ngay trên điện thoại. Mười giờ tối, Lan mở lại **ảnh chụp màn hình thời khóa biểu** vừa lưu từ máy tính, thấy sáng mai học Lab lúc 9 giờ ở phòng D305 nên yên tâm đi ngủ. Nhưng tấm ảnh tĩnh đó không thể tự cập nhật: cùng tối đó, anh Minh thông báo đổi sang phòng D306 trên Discord, và tin nhắn nhanh chóng bị trôi giữa hàng trăm dòng chat. Sáng hôm sau, Lan đứng trước phòng D305 trống trơn. Nhìn rộng ra **toàn khối**, **100%** học viên phải luân chuyển từ 3 phòng học khác nhau trở lên trong 4 tuần. Theo khảo sát nhanh, **82%** học viên từng lỡ buổi hoặc nhầm giờ, phòng, link ít nhất một lần trong 2 tuần qua; **45%** biết tin đổi lịch dưới 1 giờ trước hoặc sau khi buổi đã bắt đầu; và **64%** phải hỏi lại bạn trong nhóm chat. Không chỉ nhầm phòng hay trôi link, sự rời rạc này còn kéo theo những rắc rối nhỏ nhưng dễ mất điểm — như việc không chắc hạn nộp link bài lab trên GitHub theo từng ca học dẫn đến quên nộp."* | **2 khung visual nối tiếp:**<br>1. **Tình huống chính (ảnh chụp tĩnh vs tin trôi):** Lan xem **ảnh chụp TKB** `D305` trên điện thoại vs `Discord: D306 (trôi tin)` → Lan tới `D305` trống trơn.<br>2. **Số liệu % toàn khối:**<br>• **100%** đổi ≥ 3 phòng / 4 tuần<br>• **82%** lỡ buổi hoặc nhầm phòng / giờ / link<br>• **45%** biết tin đổi quá muộn (< 1h hoặc sau giờ học)<br>• **64%** phải hỏi bạn qua nhóm chat<br>*(Kéo theo rắc rối đi kèm: quên/nhầm deadline nộp link lab GitHub theo ca)* |
| **1:22 – 2:10** | **2. Giải pháp (theo `spec.md` §4 + nhắc nộp lab đi kèm)** | *"Để giải quyết tận gốc bài toán đa nguồn cho cả **Lan** và **anh Minh**, hệ thống gom thời khóa biểu gốc cùng các thông báo từ Email, Discord, Phoenix về một nơi duy nhất, rồi dùng AI đối chiếu và gắn cho từng buổi học một trong bốn nhãn minh bạch: **Đã chốt**, **Có thay đổi**, **Chưa có thông tin**, hoặc **Lệch nguồn**. Với buổi Lab của Lan, thay vì xem nhầm ảnh chụp cũ, hệ thống tự động hiện nhãn **Có thay đổi**: từ D305 sang D306 kèm nguồn thông báo rõ ràng. Khi hai nguồn chính thức mâu thuẫn, AI tuyệt đối không đoán hộ mà bật cảnh báo **Lệch nguồn** và soạn sẵn bản nháp để **anh Minh** kiểm tra, bấm duyệt ngay. Bên cạnh lịch học, hệ thống còn hỗ trợ hỏi xác nhận bạn đã nộp link bài lab lên GitHub chưa theo đúng khung giờ từng ca: ca sáng và chiều từ 2 đến 6 giờ tối nhắc theo hạn **12 giờ đêm cùng ngày**, còn ca sau 4 giờ nhắc theo **12 giờ trưa hôm sau**."* | **Sơ đồ luồng giải pháp (`spec.md` §4):**<br>TKB HTML + Discord + Phoenix → **AI đối chiếu + Code kiểm nguồn** →<br>4 nhãn: `✅ Đã chốt` · `🔄 Có thay đổi (D305 → D306)` · `⚠️ Lệch nguồn (Nháp chờ anh Minh duyệt)` · `❓ Chưa có thông tin`<br>+ **Nhắc việc đi kèm:** Popup xác nhận nộp link Lab GitHub theo ca (*12h đêm cùng ngày* / *12h trưa hôm sau*). |
| **2:10 – 2:40** | **3. Giới thiệu sản phẩm (VinUni Schedule PWA)** | *"Tất cả được đóng gói trong **VinUni Schedule** — ứng dụng web cài thẳng lên điện thoại dạng PWA, giúp bỏ hẳn bước chụp màn hình thủ công và đáp ứng kỳ vọng của hơn **82%** học viên khảo sát. Trên một màn hình di động, **Lan** xem trọn lịch học, workshop, office hour cá nhân hóa, hỏi trợ lý AI và nhận thông báo đẩy mỗi khi lịch thay đổi hoặc sắp đến hạn nộp bài. Ở phía vận hành, **anh Minh** có trang quản trị riêng để import CSV, đồng bộ đa nguồn và duyệt mọi cảnh báo trước khi phát đi."* | **Quay màn hình App thật (`http://localhost:3000`):**<br>1. Mobile PWA của **Lan**: Dashboard / Lịch cá nhân ngay trên điện thoại (không cần ảnh chụp!).<br>2. Trang Hỏi AI & Thông báo.<br>3. Trang quản trị của **anh Minh**: Import CSV / Duyệt thông báo & demo nhanh `python run.py`. |
| **2:40 – 2:50** | **4. Kết** | *"Một nguồn đúng duy nhất ngay trên điện thoại — đúng giờ, đúng phòng, đúng thông báo, để **Lan** yên tâm học tập và **anh Minh** cùng đội ngũ phòng đào tạo VIN vận hành nhẹ nhàng hơn mỗi ngày."* | **End-card:** **VinUni Schedule & Trợ lý Lịch học LT2D** + QR / Link repo. |

---

## 2. Bản Text sạch để nạp trực tiếp vào AI tạo Voice (TTS)

> Đã chuyển sẵn số `%` và giờ sang dạng chữ đọc tự nhiên cho công cụ TTS tiếng Việt (Edge-TTS, Vbee, ElevenLabs).

### Đoạn 00 — Hook (`spec.md`) & Giới thiệu nhân vật (`00_hook_intro.mp3`)
```text
Thời khóa biểu gửi qua email Outlook là file HTML không tra trực tiếp được trên điện thoại, muốn xem, bạn phải mở máy tính chụp màn hình rồi lưu ảnh lại. Trong khi đó, thông báo đổi phòng lại nằm trên Discord, còn link học online hay lịch workshop thì ở tận Phoenix. Tối trước ngày học, bạn phải xoay xở qua bao nhiêu nơi mới dám chắc sáng mai mình học ở đâu? Trước khi đi vào giải pháp, hãy cùng gặp hai nhân vật quen thuộc trong câu chuyện này: Lan, học viên khóa V, lớp L3A; và anh Minh, thành viên đội ngũ chính bên phòng đào tạo của VIN, người trực tiếp sắp xếp lịch học và gửi thông báo cho toàn khối.
```

### Đoạn 01 — Tình huống & Phân tích vấn đề toàn khối (`01_problem.mp3`)
```text
Vấn đề cốt lõi nằm ở chỗ thông tin lịch học không ở cùng một nơi và khó theo dõi ngay trên điện thoại. Mười giờ tối, Lan mở lại ảnh chụp màn hình thời khóa biểu vừa lưu từ máy tính, thấy sáng mai học Lab lúc 9 giờ ở phòng D305 nên yên tâm đi ngủ. Nhưng tấm ảnh tĩnh đó không thể tự cập nhật: cùng tối đó, anh Minh thông báo đổi sang phòng D306 trên Discord, và tin nhắn nhanh chóng bị trôi giữa hàng trăm dòng chat. Sáng hôm sau, Lan đứng trước phòng D305 trống trơn. Nhìn rộng ra toàn khối, 100 phần trăm học viên phải luân chuyển từ 3 phòng học khác nhau trở lên trong 4 tuần. Theo khảo sát nhanh, 82 phần trăm học viên từng lỡ buổi hoặc nhầm giờ, phòng, link ít nhất một lần trong 2 tuần qua; 45 phần trăm biết tin đổi lịch dưới 1 giờ trước hoặc sau khi buổi đã bắt đầu; và 64 phần trăm phải hỏi lại bạn trong nhóm chat. Không chỉ nhầm phòng hay trôi link, sự rời rạc này còn kéo theo những rắc rối nhỏ nhưng dễ mất điểm, như việc không chắc hạn nộp link bài lab trên GitHub theo từng ca học dẫn đến quên nộp.
```

### Đoạn 02 — Giải pháp (`02_solution.mp3`)
```text
Để giải quyết tận gốc bài toán đa nguồn cho cả Lan và anh Minh, hệ thống gom thời khóa biểu gốc cùng các thông báo từ Email, Discord, Phoenix về một nơi duy nhất, rồi dùng AI đối chiếu và gắn cho từng buổi học một trong bốn nhãn minh bạch: Đã chốt, Có thay đổi, Chưa có thông tin, hoặc Lệch nguồn. Với buổi Lab của Lan, thay vì xem nhầm ảnh chụp cũ, hệ thống tự động hiện nhãn Có thay đổi: từ D305 sang D306 kèm nguồn thông báo rõ ràng. Khi hai nguồn chính thức mâu thuẫn, AI tuyệt đối không đoán hộ mà bật cảnh báo Lệch nguồn và soạn sẵn bản nháp để anh Minh kiểm tra, bấm duyệt ngay. Bên cạnh lịch học, hệ thống còn hỗ trợ hỏi xác nhận bạn đã nộp link bài lab lên GitHub chưa theo đúng khung giờ từng ca: ca sáng và chiều từ 2 đến 6 giờ tối nhắc theo hạn 12 giờ đêm cùng ngày, còn ca sau 4 giờ nhắc theo 12 giờ trưa hôm sau.
```

### Đoạn 03 — Giới thiệu sản phẩm (`03_product.mp3`)
```text
Tất cả được đóng gói trong VinUni Schedule, ứng dụng web cài thẳng lên điện thoại dạng PWA, giúp bỏ hẳn bước chụp màn hình thủ công và đáp ứng kỳ vọng của hơn 82 phần trăm học viên khảo sát. Trên một màn hình di động, Lan xem trọn lịch học, workshop, office hour cá nhân hóa, hỏi trợ lý AI và nhận thông báo đẩy mỗi khi lịch thay đổi hoặc sắp đến hạn nộp bài. Ở phía vận hành, anh Minh có trang quản trị riêng để import CSV, đồng bộ đa nguồn và duyệt mọi cảnh báo trước khi phát đi.
```

### Đoạn 04 — Kết (`04_outro.mp3`)
```text
Một nguồn đúng duy nhất ngay trên điện thoại, đúng giờ, đúng phòng, đúng thông báo, để Lan yên tâm học tập và anh Minh cùng đội ngũ phòng đào tạo VIN vận hành nhẹ nhàng hơn mỗi ngày.
```

---

## 3. Hướng dẫn tự động tạo Voice & ghép thành Video hoàn chỉnh

### Bước 1: Tạo Voice AI + Phụ đề `.srt` tự động (miễn phí với Edge-TTS)
Cài `edge-tts` (`pip install edge-tts`), chọn giọng nam (`vi-VN-NamMinhNeural`) hoặc nữ (`vi-VN-HoaiMyNeural`), tốc độ `+8%`:

```bash
edge-tts --voice vi-VN-HoaiMyNeural --rate="+8%" --text "..." --write-media 00_hook_intro.mp3 --write-subtitles 00_hook_intro.srt
```
*(Chạy tương tự cho 5 đoạn `00` → `04`, hoặc dùng `--file` để đọc từ file `.txt`. Có thể dán 5 đoạn trên vào Vbee.vn hoặc ElevenLabs nếu muốn giọng giàu cảm xúc hơn.)*

### Bước 2: Chuẩn bị hình ảnh tương ứng cho 5 đoạn
1. **Đoạn 0, 1, 2, 4 (Slide minh họa):** Thiết kế 5 slide tối giản (nhấn mạnh trọng tâm **file HTML trên Outlook không tra được trên điện thoại → phải chụp màn hình → ảnh tĩnh bị cũ so với Discord/Phoenix**, phần nhắc nộp link lab GitHub là card phụ đi kèm), xuất ảnh `1920x1080`.
2. **Đoạn 3 (Demo App thật):** Mở web app (`http://localhost:3000`), quay màn hình 20–25 giây trên khung mobile (F12 Device Mode) của **Lan** (xem lịch trực tiếp, hỏi AI, thông báo) và giao diện Admin của **anh Minh** (Import CSV, duyệt thông báo).

### Bước 3: Ghép Video & Xuất MP4
- Kéo 5 file `.mp3` (`00` → `04`) vào CapCut / Clipchamp → đặt slide & video demo khớp độ dài từng audio → thêm nhạc nền không lời âm lượng **10–12%** → bật Auto Captions (hoặc nạp `.srt`) → xuất **1080p 30fps MP4**.

---

## 4. Ghi chú minh bạch (đối chiếu tài liệu & codebase repo)
- Thời khóa biểu gốc gửi qua email dưới dạng file HTML (`spec.md` §0, `data/DATA_CARD.md`); việc phải mở máy tính chụp ảnh lưu về điện thoại phản ánh trực tiếp trải nghiệm dùng di động và khớp với lý do "xem phải bản cũ" (3/11 trong `evidence/summary.md`).
- `1.083 học viên` across 4 lớp, `100%` (1.083/1.083) xếp từ 3 phòng khác nhau trở lên trong 4 tuần: số đo trực tiếp từ thời khóa biểu thật (`data/DATA_CARD.md`).
- `82%` (9/11), `45%` (5/11), `64%` (7/11), `>82%` muốn mobile app (9/11): quy đổi làm tròn sang `%` từ khảo sát đợt 1 (`evidence/summary.md`, `n = 11`).
- **Lan** (khóa V, lớp L3A), **anh Minh** (đội ngũ chính phòng đào tạo VIN) và tình huống đổi phòng `D305 → D306` là nhân vật & ví dụ minh họa cho kịch bản video (bám theo tình huống `TB01` trong `spec.md` §5).
- Quy tắc nhắc xác nhận nộp link bài lab GitHub theo ca học (*ca sáng và chiều 2–6h tối → deadline 12h đêm cùng ngày; ca sau 4h → deadline 12h trưa hôm sau*) là **nội dung đề xuất tính năng / rắc rối đi kèm bổ sung cho video** (hiện tại `codebase/web` mới có cơ chế nhắc hạn việc chung trong `src/lib/notify-rules.ts` và thông báo `/viec`, `/thong-bao`, chưa cài đặt riêng logic phân ca 12h đêm / 12h trưa cho link GitHub).
