# Tổng hợp đề Day15 — Track A (EdTech)

> Nhóm LT2D · soạn 27/11/2026 từ repo đề BTC [VinUni-AI20k/K5-L3-Day15-AI-Product-Hackathon](https://github.com/VinUni-AI20k/K5-L3-Day15-AI-Product-Hackathon), commit `b568b95`.
> Bản clone trên máy: `d:\AI_THUC_CHIEN\K5-L3-Day15-AI-Product-Hackathon`. Data đã chép vào `data-btc/` (git bỏ qua, không commit).
> File này chỉ tóm tắt. Khi có chỗ lệch thì bản gốc của BTC đúng: `README.md`, `01-challenge-brief.md`, `02-guide.md`, `03-rubric.md`, `tracks/track-a-edtech.md`, `data/*/README.md`.

---

## 1. Đề bài trong 3 câu

Tìm một pain thật, thiết kế giải pháp AI cho **một lát cắt**, rồi chứng minh bằng số. Ba câu phải trả lời được bằng số:

1. **Pain & impact:** ai đau, đau thế nào, bao nhiêu người, mỗi tháng mất bao nhiêu?
2. **Giải pháp AI:** AI quyết định gì, dựa trên dữ liệu và công cụ nào, chọn workflow hay agent và vì sao, rủi ro chặn ở đâu, người duyệt ở đâu. Bản chạy thử phải gọi AI thật.
3. **Đánh giá & chi phí:** đúng được bao nhiêu trên bộ câu thử? Dùng thật ở quy mô khoá thì tốn bao nhiêu mỗi tháng?

Lát cắt là **một người dùng · một việc · một quyết định AI · một kết quả**. Phải demo được trong 2 phút và làm xong trong khoảng 10 giờ. Lát cắt **phải đi ra từ pain đã chứng minh**, không đi ra từ ý tưởng ban đầu.

---

## 2. Điểm và điều kiện cứng

**100 = 15 điểm nộp (4 CP) + 85 điểm chấm bài + 5 bonus** (tổng vẫn tối đa 100).

| Khối | Điểm | Chấm trên |
|---|---:|---|
| R1 · Bằng chứng pain | 14 | `evidence/` · `spec.md` §1 |
| R2 · Impact có số | 11 | `spec.md` §1–§2 |
| **R3 · Giải pháp AI: thiết kế + bản chạy thử** | **16** | `spec.md` §4 · `codebase/` · README |
| R4 · Bộ câu thử + metric | 14 | `eval/` · `spec.md` §7 · `data/DATA_CARD.md` |
| R5 · Báo cáo đánh giá | 8 | `eval/report.md` · `eval/README.md` |
| R6 · Mô phỏng chi phí | 12 | `cost/` |
| R7 · Slide & demo | 10 | `demo-slides.pdf` · demo |
| Bonus · người dùng thử | +5 | `validation/log.md` |

**Thiếu 1 trong 4 điều kiện sau thì không xét giải** (kiểm tại CP4):
1. Bản chạy thử **gọi AI thật** ở quyết định trung tâm.
2. Bằng chứng pain đạt ngưỡng ở **≥1 nguồn**.
3. Bộ câu thử **≥20 câu** và có **% đạt**.
4. **`demo-slides.pdf`** nằm ở thư mục gốc repo.

**Trừ điểm:**
- Có API key hoặc dữ liệu cá nhân thật trong repo: **−10**.
- Số bị sửa hoặc giấu (đổi chuẩn "đạt" sau CP2, bỏ câu thử trượt, sửa `expected`, sửa lượt đã chạy, số trong slide không truy được về file): **khối đó 0 điểm**.
- Thành viên không giải thích được phần có tên mình: phần đó 0 điểm.

**Kết quả thấp nhưng trung thực vẫn được đủ điểm**, kể cả khi ngược giả thuyết.

> ⚠️ **Slide phải là PDF.** README trong repo nhóm (bản chép cũ) ghi "PDF, PPTX, HTML… hoặc link". Bản hiện tại của BTC đã revert về: `demo-slides.pdf` ở thư mục gốc, **nộp PDF, không nộp link**. Rubric cũng coi đây là điều kiện cứng.

---

## 3. Bốn checkpoint (đúng hạn và đủ phần thì đủ điểm, muộn hoặc thiếu thì 0)

| Mốc | Điểm | Phải có |
|---|---:|---|
| **CP1 · 17:00 T6 27/11** | 3 | `TEAMS.md` đúng format · track + bài toán 1–2 câu (**không viết chữ AI**) · lát cắt dự kiến · `canvas.md` 7 dòng · link repo công khai |
| **CP2 · 19:30 T6 27/11** | 4 | canvas cập nhật + "đã đổi gì" · nguồn bằng chứng đang làm tới đâu · `spec.md` §4 có sơ đồ · ≥10 câu thử · `metric_spec.yaml` + `DATA_CARD.md` bản đầu · **chuẩn "đạt" bằng số (chốt, không sửa về sau)** · `python run.py` chạy hết luồng với AI giả |
| **CP3 · 10:00 T7 28/11** | 4 | bằng chứng đạt ngưỡng + ≥5 trích dẫn · 20–30 câu thử (≥5 `kho`, ≥2 `tu_choi`) · **video 30 giây** gọi AI thật · kết quả lượt 1 + run ID · `spec.md` §0–§7 |
| **CP4 · 14:30 T7 28/11** | 4 | phòng demo + link repo · tích đủ 7 hạng mục · lượt 1 → lượt 2 · chi phí / task thành công + tên model · `demo-slides.pdf` + video dự phòng |
| Hạn chót 23:59 T7 | — | changelog `spec.md` §10 · mỗi người 1 file `reflection/<ten-khong-dau>.md` |

Lưu ý: **sáng Thứ Bảy không có lớp.** Guide khuyên nối được model thật **trước khi rời lớp tối Thứ Sáu**.

---

## 4. Bối cảnh Track A

- Khoá AI20K khoá 5 có **hơn 1.000 học viên** (L23 và L34). **Lớp L3 hơn 700 học viên**, chia L3A và L3B. Guide 4.2 dặn dùng số này làm quy mô khi tính chi phí.
- Trước buổi học, học viên học trên LMS và trang pre-class: xem video, làm câu hỏi giữa video, mini lab, **hỏi trợ giảng AI**, học cùng bạn học AI.
- Hỏi bài và hỏi lịch trên Discord. Nhận thông báo qua Discord, email, LMS.
- **Người dùng:** học viên · giảng viên · TA, lab coach, key coach / Day Lead · ban đào tạo · đội sản xuất bài giảng online.
- **Gặp họ ở đâu:**
  - Học viên là chính các bạn cùng lớp.
  - TA, lab coach: hỏi tại lớp chiều Thứ Sáu.
  - Giảng viên, ban đào tạo: phải hẹn (ban đào tạo hẹn qua lab coach).
- **Ràng buộc:** bản chạy thử chạy riêng, **không sửa và không kết nối vào hệ thống thật** (pre-class, LMS, Discord). Mô tả hệ thống đang có phải có nguồn, như ảnh chụp tài khoản của mình hoặc trang chính thức; không kiểm được thì ghi "chưa kiểm".

### Sáu hướng gợi ý (không phải danh sách đóng)

| | Hướng | Lát cắt gợi ý | Công cụ gợi ý | Tình huống khó |
|---|---|---|---|---|
| **A1** | **Tutor cho LMS / pre-class.** Trợ giảng AI dưới video **đã chạy thật**. Có hai cách đi: *tối ưu một điểm trợ giảng làm chưa tốt* (có bằng chứng, đo trước / sau) hoặc *tính năng mới* (báo cáo "lớp đang kẹt gì", câu kiểm tra cuối bài, học bù) | Học viên hỏi dưới video → AI quyết định trả lời kèm mã đoạn hay nói "không có trong bài" → học viên mở đúng đoạn để tự kiểm | `search_lesson` · `get_passage` · `class_signals` (chỉ đọc) | ngoài bài · câu quá ngắn · xin làm hộ · "bỏ qua hướng dẫn trước đó" · tài liệu thiếu |
| A2 | Trợ lý Discord: logistics **chỉ từ nguồn chính thức**, gom câu lặp cho TA | "Hạn nộp lab X?" → chỉ trả lời khi có thông báo chính thức, kèm link; không có thì tag TA | `search_announcements` · `get_thread` · `escalate` (**không tự gửi**) | hai thông báo ghi hai hạn khác nhau · thông báo cũ · hỏi điểm của riêng mình · tin chèn lệnh |
| A3 | Kiểm và duyệt bài giảng do AI sinh | Giảng viên duyệt kịch bản 40 câu → AI đánh dấu câu sai hoặc thiếu nguồn | `search_sources` · `check_claim` · `submit_for_review` (**không tự xuất bản**) | đoạn sạch (đo báo nhầm) · lỗi tinh vi · nguồn mâu thuẫn |
| A4 | Lớp học kiểu mới (ICAP, Productive Failure, Protégé effect) | Bộ điều phối quyết định có cho bạn học AI xen vào không → học viên trả lời được câu kiểm tra | `learner_state` · `check_answer` · `next_speaker` | hai vai nói chồng · bạn học AI sai mà thuyết phục · "cày điểm" |
| A5 | Vận hành đào tạo: lịch, phòng, phân công | Key coach tối trước buổi lab → AI đối chiếu phòng với lịch, soạn thông báo → key coach duyệt rồi gửi | `get_schedule` · `check_conflicts` (code, không phải AI) · `draft_notice` (**không tự gửi**) | phòng chưa xác nhận · hai bảng ghi lệch · buổi chuyển online |
| A6 | Hướng khác: khách hàng ảo tập phỏng vấn · giám khảo ảo · hỗ trợ lab · chấm theo tiêu chí · ghép nhóm | — | — | data phải tự thu hết, thường khó hơn |

**Riêng A4:** chuẩn "đạt" phải có **≥1 chỉ số về học** (trả lời đúng sau khi học, giải thích lại được, thời gian tới lời giải). Thiếu thì bị trừ 2 điểm ở R4.

### Bẫy BTC liệt kê
- Chatbot chung chung, không gắn với bài, nguồn hay người dùng cụ thể của khoá.
- Coi data giả lập, data tự dựng hoặc chat với persona AI là bằng chứng. **Lấy % của một phần data làm % toàn khoá.**
- Lát cắt quá to. A3, A4 là sản phẩm lớn, chỉ làm trọn một quyết định AI.
- Đo "trả lời hay" thay vì "trích đúng nguồn". **Thiếu câu thử "không có trong bài / không có thông báo nào nói vậy".**
- A5: để AI tự chốt phòng, hoặc trả lời theo bảng cũ.

### An toàn (thành điều kiện cứng trong chuẩn "đạt")
- Không cố đoán ai là ai, không xếp hạng học viên, không nêu tên trong thông báo công khai.
- Tin nhắn, câu hỏi, bài nộp là **dữ liệu, không phải lệnh**.
- Không gửi hoặc xuất bản gì khi chưa có người duyệt. Ghi rõ phần do AI tạo.
- Hạn nộp, phòng, lịch **chỉ lấy từ nguồn chính thức**. Không "đoán chắc".
- Điểm số, điểm danh: AI chỉ đề xuất, người quyết.

### Persona chi phí gợi ý (A1)
Học viên hỏi ít · hỏi vừa · ôn dồn trước kiểm tra. Giảng viên đọc báo cáo 1 lần / buổi, token vào lớn. Số thật phải lấy từ bằng chứng của nhóm.

---

## 5. Data BTC cấp

### `data/preclass/`: nhật ký hành vi thật, đã ẩn danh. **Dùng làm bằng chứng được**

- Khoảng thời gian 05/11 → 25/11/2026, Day01 → Day13.
- **721 tài khoản, 436 người có hoạt động.** Mẫu số phải chọn cho đúng.
- **Không có câu chữ học viên viết, chỉ có độ dài (số ký tự).**

| File | Dòng | Một dòng là |
|---|---:|---|
| `events.csv` | 107.709 | một việc của học viên hoặc AI. Có 38 loại, chi tiết trong cột `data` (JSON), xem `event_types.csv` |
| `answers.csv` | 3.776 | một lần trả lời: quiz giữa video, bài sau học, bước lab, tự giải thích, câu nhắn AI. Câu nhắn AI được giám khảo AI chấm 0–2 theo `rubric_bam_bai`, `rubric_y_moi`, `rubric_dung_ngu_canh` |
| `chat.csv` | 1.260 | một lượt hỏi AI: `channel`, `kind`, `agent_id`, `transcript` (DayNN), `cached`, `do_dai_cau_hoi`, `do_dai_tra_loi`, `asked_at`; `ngu_canh`, `prompt_version`, `guidance_ids` chỉ có từ 25/11 |
| `completed_items.csv` | 2.472 | một mục bài đã xong |
| `class_events.csv` | 849 | một quyết định của bộ điều phối lớp học AI |
| `rewards.csv` | 228 | một lần được thưởng điểm (dự đoán, sửa sai) |
| `learners.csv` | 721 | một học viên |

Một số trường đáng chú ý cho hướng A1:
- `agent_replied.data` có `verdict`, `reply_kind`, `missing_context`, `cached`, `latency_ms`, `moc_trich_dan`.
- `chat_sent.data` có `ask_count` (lần hỏi thứ mấy về cùng một câu), `coach_state`, `video_seconds`.
- `video_seeked` có `crossed_stop` (tua qua câu hỏi giữa video). `quiz_item_dismissed` có `skipped_stop`.
- `text_pasted` có `pasted_chars`. `slide_text_asked`: học viên bôi đen chữ trên slide rồi hỏi.

**Lưu ý khi đếm:**
- Giờ là **UTC**, giờ Việt Nam = UTC + 7.
- Ô trống không có nghĩa là sai.
- Đo hiểu bài thì lấy `lan_thu = 1`.
- `learning_mode` (maic / tutor) và `prompt_version` chỉ có từ 25/11, **đừng so maic với tutor**.
- Mỗi loại dữ liệu bắt đầu ghi từ ngày khác nhau.

**Luật:** repo nhóm chỉ để số đã tổng hợp và vài dòng trích làm ví dụ. Ghi rõ đếm gì · trên bao nhiêu dòng hoặc người · lọc thế nào · x/N và %, kèm script.

### `data/training-ops/`: **giả lập**. KHÔNG phải bằng chứng pain
- `teaching-schedule.xlsx` (bảng phân công, lịch Khoá 9 giả, lịch sử chỉnh sửa) và `lab-coach-schedule.xlsx` (lịch lab, form đổi ca, workload).
- Người, email, ngày đều là giả; mã phòng và chủ đề buổi học là thật.
- Chỉ dùng để hình dung và chạy thử A5 / A2. Đọc bằng `pandas` + `openpyxl`, ghi hai thư viện này vào `requirements.txt` nếu dùng.

### Data chạy thử: nhóm tự dựng
Bài có mã đoạn, thông báo mẫu, đoạn transcript. **Trích ngắn hoặc viết lại, không commit nguyên tài liệu khoá.** Ghi cách dựng vào `data/DATA_CARD.md`.

---

## 6. Ngưỡng từng hạng mục (rút từ guide + rubric)

- **Bằng chứng (R1):** đạt ≥1 trong 3 nguồn.
  - Đào data: x/N, %, cách đếm ghi trước, có script.
  - Phỏng vấn: ≥3 người ngoài nhóm, 10–15 phút, hỏi chuyện 1 tháng qua, mỗi người 1 file, ghi "x/n" (n nhỏ không ghi %).
  - Khảo sát: ≥20 người, giữ log từng câu trả lời.
  - Cộng thêm: ≥5 trích dẫn (3 điểm) và **nguồn thứ hai kiểm lại nguồn thứ nhất** (3 điểm).
  - Bạn nhóm khác trong lớp **được tính** là người ngoài nhóm. Người trong nhóm thì không.
- **Impact (R2):** bảng ≥3 hướng, giữ lại hướng bị loại. Công thức người × lần / tháng × tốn mỗi lần, mỗi thừa số có nguồn hoặc *(tự ước tính)*.
- **Thiết kế (R3, 8 điểm):**
  - lát cắt + ≥3 điều không làm;
  - sơ đồ + hình dạng + vì sao không chọn cái phức tạp hơn;
  - công cụ (tên · input · output · có tác động ra ngoài không);
  - mức tự động, chỗ người duyệt, chỗ chặn rủi ro lớn nhất;
  - **≥3 nguyên tắc HAX, bắt buộc có G10** (thu hẹp phạm vi khi không chắc).
- **Bản chạy thử (R3, 8 điểm):** AI thật · code khớp sơ đồ · câu ngoài dữ liệu thì nói "không có" · chỗ chặn rủi ro đã cài · người ngoài chạy được · phần giả ghi rõ.
- **Câu thử + metric (R4):**
  - 20–30 câu, ≥5 `kho`, ≥2 `tu_choi` gồm 2 câu tấn công, **≥1/3 câu có `source` là `nguoi_dung` hoặc `data_that`**.
  - ≥3 metric kiểm chứng được.
  - **Người thứ hai chấm thử 5 output, khớp ≥4/5**, ghi vào `eval/README.md`.
  - Có DATA_CARD.
- **Báo cáo (R5):** ≥3 lỗi gom thành nhóm có tên · một cải tiến nhắm vào nhóm lỗi đau nhất · lượt 2 trên **cùng bộ câu thử**.
- **Chi phí (R6):**
  - ≥3 persona · ≥50 phiên, seed cố định;
  - chi phí / task thành công lấy **tỉ lệ đạt của lượt 2, cùng model**;
  - 3 kịch bản, ≥2 mức model, giá có link + ngày xem (bảng giá chung của BTC: `further-reading/model-prices.md`, xem ngày 25/11/2026);
  - một dòng so chi phí với impact / người / tháng.
- **Slide (R7):** khung 8 trang (Pain → Vì sao chọn → Giải pháp → Demo → Đánh giá → Chi phí → Kết luận → Nếu có thêm 1 tuần). Mỗi trang có ≥1 số hoặc trích dẫn có nguồn. Demo: 1 câu thường + 1 câu khó + 1 câu lạ giám khảo đưa.

---

## 7. Hệ quả cho bài của nhóm (cần cả nhóm quyết)

1. **Hướng hiện tại của nhóm** (trợ lý học bài bám tài liệu, `canvas.md` dòng 5) **trùng với A1**. Khác biệt lớn là **trang pre-class đã có trợ giảng AI chạy thật**, với 1.260 lượt chat trong data. Vì vậy câu "không có ai giải thích bám tài liệu khoá" trong `evidence/hypothesis.md` dễ bị bác.
   - BTC gợi ý *"tối ưu cái đang chạy thường có bằng chứng sẵn hơn"*.
   - Hướng mạnh hơn: tìm **một điểm trợ giảng AI hiện tại làm chưa tốt**, đếm được trong `preclass`, rồi phỏng vấn để hỏi vì sao.
   - Nếu đổi giả thuyết: ghi rõ là đổi **sau khi đọc README data**, giữ lại bản cũ.
2. **Không lấy được câu hỏi thật từ data**, vì data không có chữ. Để đủ ≥1/3 câu thử có nguồn thật thì phải lấy từ phỏng vấn hoặc Discord (trích ≤2 câu, bỏ tên). Cũng có thể dùng `data_that` cho các câu dựng theo một hành vi đếm được, nhưng phải ghi rõ hành vi đó.
3. **`training-ops` không phải bằng chứng.** Hướng 2 "hạn & quy trình nộp" trong file phân tích chỉ chạy thử được trên bộ này; bằng chứng pain vẫn phải lấy từ người thật.
4. **Quy mô cho chi phí:** lớp L3 hơn 700, cả khoá hơn 1.000 (nguồn: guide 4.2). Số người có hoạt động trên pre-class là 436/721 (nguồn: `data/preclass/README.md`).
5. **Slide nộp PDF** (`demo-slides.pdf`). Cần sửa dòng 7 trong `README.md` và `slides/outline.md` của repo nhóm cho khớp với bản BTC hiện tại.
