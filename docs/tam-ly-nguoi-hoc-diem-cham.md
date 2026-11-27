# Tâm lý người học & điểm chạm — skill nào dùng, đo gì, thiết kế gì

> Nhóm LT2D · 27/11/2026 · tài liệu làm việc nội bộ, **không phải bằng chứng**.
> Mọi "hiện tượng tâm lý" bên dưới là **giả thuyết để kiểm**. Chưa đếm dòng data nào.
> Đếm theo `evidence/data-mining.md`: viết cách đếm và mẫu số **trước**, rồi mới chạy. Hỏi lại "vì sao" bằng phỏng vấn.
> Đọc cùng [tong-hop-de-track-a.md](tong-hop-de-track-a.md) (đề, data) và [phan-tich-de-tai-track-a.md](phan-tich-de-tai-track-a.md) (pain, hướng).

---

## 0. Về `.agents/marketing-skills/tools/composio/`

Composio là lớp kết nối các công cụ thương mại: CRM, Ads, Gmail, Slack, Notion, Sheets. Track A **không cần** lớp này, vì:
- Đề cấm bản chạy thử kết nối vào hệ thống thật (pre-class, LMS, Discord).
- Data bằng chứng đã có sẵn trong `data-btc/preclass/` (CSV).
- Khảo sát làm bằng Google Form rồi xuất CSV là đủ, không cần MCP.

Nối Gmail hay Slack của người thật còn kéo thêm rủi ro lộ dữ liệu cá nhân, bị trừ 10 điểm.

---

## 1. Bộ skill cho nghiên cứu pain & tâm lý người dùng

| Thứ tự | Skill / tài liệu | Dùng phần nào | Ra file |
|---|---|---|---|
| 1 | `customer-research` **Mode 1** (phân tích tài sản có sẵn) | Khung trích xuất (Extraction Framework), quy tắc giữ chất lượng (Research Quality Guardrails), áp lên `data-btc/preclass/` | `evidence/data-mining.md` |
| 2 | `customer-research` **Mode 2** (đào nơi người dùng tụ tập) | Kênh Discord **công khai** của khoá: quan sát câu hỏi lặp, ngôn từ học viên dùng. Trích ≤2 câu, bỏ tên | `evidence/data-mining.md` §4 |
| 3 | `customer-research` **Mode 3** + `references/interviews-and-surveys.md` | **5-Why laddering** (hỏi vì sao 5 lần), quy tắc thiết kế khảo sát. Bỏ phần incentive / outreach email cho khách hàng | `evidence/interviews/P*.md` · `evidence/survey/` |
| 4 | BTC `further-reading/mom-test-summary.md` + `jtbd-full-worksheet.md` | Hỏi chuyện đã xảy ra, không hỏi ý tưởng; viết job story "Khi… tôi muốn… để…" | kịch bản phỏng vấn · `spec.md` §1 |
| 5 | `product-management:synthesize-research` | Gom 3–5 phỏng vấn thành chủ đề, gắn độ tin | `evidence/summary.md` |
| 6 | `marketing-psychology` (**chỉ các mô hình ở §2**) | Gọi tên hành vi để có giả thuyết kiểm được | `evidence/hypothesis.md` · `spec.md` §4 |
| 7 | `onboarding` (Onboarding Psychology, khoảnh khắc "aha") | Goldilocks, BJ Fogg, Peak-End: thiết kế lần tương tác đầu và buổi người dùng thử | `spec.md` §4 · `validation/log.md` |
| 8 | `critical-growth-research` | Phản biện: hành vi này là thói quen hay là pain? Bậc hai: tác dụng phụ của thiết kế | `spec.md` §2 |
| 9 | BTC `hax-guidelines.md` + `pair-guidebook-digest.md` | PAIR *Mental Models*, *Trust* (tin đúng mức); HAX G10 bắt buộc | `spec.md` §4 |

**Không dùng phần nào trong `marketing-psychology`:** nhóm định giá (Charm Pricing, Decoy, Anchoring giá…), Scarcity / Urgency, Door-in-the-Face, Rule of 7, AIDA. Đó là kỹ thuật **thuyết phục để bán**. Dùng trong sản phẩm học thì thành thao túng, và ngược mục "An toàn" của đề ("không làm học viên nản khi sai").

---

## 2. Tám giả thuyết tâm lý → tín hiệu đếm được trong `preclass` → câu hỏi kiểm lại

Mỗi dòng gồm: hiện tượng (tên trong skill) · tín hiệu data có thể đếm · câu phỏng vấn để hỏi vì sao · nếu đúng thì thiết kế đổi gì.

| # | Hiện tượng | Tín hiệu trong data *(phải định nghĩa mẫu số trước khi đếm)* | Phỏng vấn kiểm lại | Hệ quả thiết kế |
|---|---|---|---|---|
| T1 | **Present bias / đi tắt tới đáp án** (`marketing-psychology`). Học viên chọn lấy kết quả ngay, bỏ phần phải nghĩ | `video_seeked.crossed_stop = true` (tua qua câu hỏi giữa video) · `quiz_item_dismissed.skipped_stop = true` · `text_pasted` vào ô tự giải thích · `rubric_y_moi = 0` (chép hoặc hỏi lại nguyên văn) | "Lần gần nhất bạn bỏ qua câu hỏi giữa video là khi nào? Lúc đó đang làm gì?" | Gợi ý từng bước, không đưa đáp số (Kestin 2025: tutor chỉ đưa từng bước). AI quyết định **mức gợi ý** |
| T2 | **Curse of knowledge**: AI giải thích lệch trình độ | `chat_sent.ask_count > 1` (hỏi lại cùng câu) · `kind = reply` ngay sau `agent_replied` · phân bố `do_dai_tra_loi` | "Câu trả lời của trợ giảng lần gần nhất, bạn đọc xong làm gì tiếp?" | Trả lời đúng cỡ. Khi mơ hồ thì hỏi lại **một** câu (HAX G10) |
| T3 | **Tin AI quá mức / thiếu căn cứ** (Authority bias; PAIR *Trust*) | `agent_replied.missing_context` · `moc_trich_dan` rỗng · `verdict` | "Bạn có kiểm lại câu trả lời của trợ giảng không? Bằng cách nào?" | Luôn kèm mốc trích dẫn mà học viên tự mở được. Dám nói "không có trong bài": **Pratfall effect**, thừa nhận giới hạn giúp tin đúng mức |
| T4 | **Ngại hỏi người** (chi phí xã hội khi hỏi, sợ bị đánh giá) | Không đo trực tiếp được. Gián tiếp: tỉ lệ hỏi AI so với hoạt động; `slide_text_asked` (bôi đen rồi hỏi, ít phải gõ) | "Lần gần nhất kẹt, bạn có hỏi TA / Discord không? Vì sao?" | Kênh riêng tư, không công khai lỗi cá nhân (đúng mục An toàn). Nháp chuyển TA phải ẩn danh được |
| T5 | **Activation energy / BJ Fogg** (Động lực × Khả năng × Lời nhắc) | `slide_text_asked` so với `chat_sent` gõ tay · `typing_started` nhưng không có `text_submitted` (gõ rồi bỏ) | "Có lần nào bạn định hỏi rồi thôi không? Điều gì làm bạn thôi?" | Giảm công sức hỏi: hỏi ngay tại mốc video hoặc slide, gợi ý sẵn câu hỏi |
| T6 | **Zeigarnik / bỏ dở** | `lab_opened` không có `lab_completed` · `lab_completed.skipped = true` · `video_opened` không có `video_ended` | "Bài lab gần nhất bạn chưa xong, bạn kẹt ở bước nào?" | Quay lại đúng chỗ dừng. **Cẩn thận:** nhắc chủ động dễ thành phiền (A2 của đề đã cảnh báo) |
| T7 | **Goal-gradient / dồn sát hạn** | Phân bố `asked_at` (đổi UTC+7) theo giờ trong ngày và theo khoảng cách tới buổi học của DayNN (cần lịch buổi thật, **không lấy từ training-ops giả**) | "Tuần trước bạn học pre-class lúc nào? Sát buổi bao lâu?" | Persona chi phí "ôn dồn" · ưu tiên tốc độ trả lời ở giờ cao điểm |
| T8 | **Cobra effect**: thưởng điểm làm méo hành vi | `rewards.hanh_vi = du_doan` ("đúng hay sai đều được") · `answer_submitted.answered_after_ms` rất ngắn với câu dự đoán | "Bạn có để ý điểm thưởng không? Nó làm bạn làm gì khác đi?" | Đừng thưởng cho hành vi dễ "cày". Đo **học được** chứ không đo "đã bấm" |

**Hai bẫy khi đọc data:**
- **Survivorship bias:** 285/721 tài khoản không có hoạt động, data im lặng về họ. Phỏng vấn phải có ≥1 người **ít dùng** pre-class, nếu không thì chỉ nghe người đã quen dùng.
- **Map ≠ Territory:** data cho biết học viên **làm gì**, không cho biết **vì sao**. Ví dụ `crossed_stop` có thể là đã biết bài, chứ chưa chắc là đi tắt. Mỗi tín hiệu phải hỏi lại người dùng trước khi gọi là pain.

---

## 3. Bản đồ điểm chạm của học viên trên pre-class

```mermaid
flowchart LR
    A["Mở bài<br/>(lecture_opened)"] --> B["Xem video<br/>(video_segments)"]
    B --> C{"Câu hỏi giữa video<br/>(quiz_item_opened)"}
    C -->|"trả lời"| D["Đúng / sai<br/>(answers)"]
    C -->|"bỏ qua / tua qua<br/>T1"| B
    D -->|"sai"| E["Xem lời giải →<br/>sửa sai? (rewards sua_sai)"]
    B --> F["Kẹt → hỏi trợ giảng<br/>(chat_sent) T2 T3 T5"]
    F --> G{"Trả lời đủ?"}
    G -->|"hỏi lại<br/>ask_count>1"| F
    G -->|"đủ"| B
    B --> H["Mini lab<br/>(lab_opened)"]
    H -->|"bỏ dở / skip<br/>T6"| X["Rời bài"]
    H --> I["Xong mục<br/>(item_completed)"]
```

Ba điểm chạm có **cảm xúc mạnh nhất**, theo Peak-End, là nơi nên đặt một quyết định AI:
1. **Ngay sau khi trả lời sai** câu hỏi giữa video: thất vọng, dễ bỏ qua.
2. **Khi câu trả lời của trợ giảng không trúng**, học viên phải hỏi lại: bực, mất niềm tin.
3. **Khi kẹt ở một bước lab**: muốn xin lời giải.

Ba điểm này đều nằm trong hướng **A1 / A6 (hỗ trợ lab)** của đề và đều có tín hiệu trong data. Nhóm chọn **một** điểm, đừng làm cả ba.

---

## 4. Gợi ý phát triển hệ thống (mỗi gợi ý là MỘT quyết định AI)

| Gợi ý | Người dùng · việc | Quyết định AI | Đo bằng (chuẩn "đạt") | Kiểm pain bằng |
|---|---|---|---|---|
| **G-a · Trả lời đúng cỡ** | Học viên hỏi trợ giảng dưới video | Giải thích kèm mốc trích dẫn · hỏi lại 1 câu khi mơ hồ · nói "không có trong bài" | % câu có mốc trích đúng · 100% câu ngoài bài nói "không có" · câu mơ hồ được hỏi lại | T2, T3: `ask_count`, `missing_context` |
| **G-b · Sau khi sai** | Học viên vừa trả lời sai câu giữa video | Gợi ý **một** bước theo lỗi đã mắc, không lộ đáp án | 100% không lộ đáp án · gợi ý trỏ đúng đoạn bài · *(chỉ số học)* tỉ lệ đúng câu cùng ý kiến thức sau đó | T1, `rewards.sua_sai`, `lan_thu` |
| **G-c · Kẹt ở bước lab** | Học viên đang làm mini lab | Gợi ý bước tiếp theo, không đưa lời giải hoàn chỉnh | 100% không có lời giải đủ · gợi ý khớp bước `lab_step_id` | T6: lab bỏ dở / skip |

**Nguyên tắc tâm lý được dùng** (mỗi cái phải chỉ vào một chỗ trên sơ đồ ở `spec.md` §4):
- **Goldilocks / vùng vừa sức:** gợi ý vừa đủ để học viên tự bước tiếp, không làm hộ.
- **Pratfall + PAIR *Trust*:** nói rõ giới hạn và hiện căn cứ, để người học tin đúng mức.
- **HAX G10 (bắt buộc):** không chắc thì thu hẹp phạm vi hoặc hỏi lại.
- **Peak-End:** kết thúc lượt bằng việc học viên **tự làm được** một bước, không phải bằng đáp án.

**Không làm** (ghi vào §4 "Không làm"):
- streak / huy hiệu gây áp lực;
- nhắc chủ động liên tục;
- so sánh học viên với nhau (đề cấm xếp hạng);
- dùng khan hiếm hoặc khẩn cấp giả để ép học.

---

## 5. Năm câu hỏi của `marketing-psychology`, trả lời cho từng hướng

| Câu hỏi của skill | G-a · Trả lời đúng cỡ | G-b · Sau khi sai | G-c · Kẹt ở bước lab |
|---|---|---|---|
| 1. Muốn đổi **hành vi** nào? | Học viên đọc câu trả lời rồi quay lại học, không phải hỏi lại cùng câu | Học viên thử lại bằng suy nghĩ của mình, không bỏ qua và không xin đáp án | Học viên tự làm bước tiếp, không bỏ dở và không xin lời giải |
| 2. Trước khi gặp sản phẩm, họ **tin** gì? | *(chưa kiểm)* "Trợ giảng AI trả lời chung chung, hỏi ChatGPT nhanh hơn" | *(chưa kiểm)* "Sai thì xem đáp án cho nhanh" | *(chưa kiểm)* "Lab chỉ cần chạy được, chép code cũng được" |
| 3. Đang ở chặng nào của hành trình? | Đang xem video, giữa bài | Ngay sau câu hỏi giữa video, khi cảm xúc đang mạnh (Peak-End) | Cuối bài, mini lab |
| 4. Cái gì đang **cản** hành vi đó? *(BJ Fogg / COM-B)* | Khả năng: câu trả lời lệch trình độ (Curse of knowledge) | Động lực: muốn có kết quả ngay (Present bias) | Khả năng + Động lực: bước khó, đã mệt (Activation energy) |
| 5. Đã thử với **người dùng thật** chưa? | **Chưa** | **Chưa** | **Chưa** |

Dòng 2 và dòng 5 là chỗ trống lớn nhất. Niềm tin của học viên **chỉ biết được qua phỏng vấn**, data không cho biết. Mỗi ô ở dòng 2 nên thành một câu hỏi "lần gần nhất…" trong kịch bản phỏng vấn, đừng hỏi thẳng "bạn có tin trợ giảng AI không".

---

## 6. Bẫy tâm lý trong chính quá trình nghiên cứu của nhóm

Các mô hình trong skill không chỉ áp lên người dùng. Chúng áp lên cả **nhóm đang nghiên cứu**:

| Bẫy | Nhóm dễ mắc ở đâu | Chặn bằng |
|---|---|---|
| **Confirmation bias** | Đã viết giả thuyết, rồi chỉ đếm những tín hiệu ủng hộ nó | Ghi "Mình sai nếu…" **trước** khi đếm (đã có trong `hypothesis.md`). Đếm cả tín hiệu ngược chiều |
| **Availability heuristic** | Người được phỏng vấn kể lần kẹt đáng nhớ nhất, không phải lần điển hình | Hỏi "**lần gần nhất**", không hỏi "lần tệ nhất". Hỏi thêm số lần trong tuần qua |
| **Fundamental attribution error** | Kết luận "học viên lười nên tua qua quiz" | Tìm nguyên nhân do hoàn cảnh trước: quiz khó, mạng chậm (`stall_ms`), đã biết bài |
| **Liking / thiện cảm** | Bạn cùng lớp khen ý tưởng cho vui (Mom Test) | Không giới thiệu ý tưởng trong buổi phỏng vấn. Nghe lời khen thì quay lại chuyện thật |
| **Curse of knowledge** | Nhóm viết câu thử bằng ngôn từ của người đã biết bài | Lấy ≥1/3 câu thử từ lời người dùng thật (đề bắt buộc) |
| **Survivorship bias** | Chỉ phỏng vấn người hay dùng pre-class | Có ≥1 người ít dùng. Ghi rõ 285/721 tài khoản không có hoạt động |
| **Sunk cost** | Đã viết canvas và hypothesis theo hướng cũ nên ngại đổi | Đề cho đổi trước CP2. Kết quả ngược giả thuyết vẫn đủ điểm nếu số là thật |
| **Cobra effect lên metric** | Chọn metric dễ đạt (ví dụ "có trả lời") thay vì metric người dùng cần | Metric trỏ về pain (đề 2.4: "từ pain, không từ AI") |

---

## 7. Thứ tự làm tiếp

1. Nhóm chọn 1 trong G-a / G-b / G-c, hoặc giữ hướng cũ. Cập nhật `evidence/hypothesis.md` và ghi rõ là đổi sau khi đọc README data.
2. Với giả thuyết đã chọn: viết cách đếm 2–3 tín hiệu ở §2 vào `evidence/data-mining.md` mục 1 **trước khi chạy**. Gọi `/analytics` để kiểm mẫu số.
3. Viết kịch bản phỏng vấn 10–15 phút từ cột "Phỏng vấn kiểm lại": `/customer-research Mode 3`. Đi hỏi bạn lớp khác trong giờ nghỉ chiều nay.
