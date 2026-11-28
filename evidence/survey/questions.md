# Phiếu khảo sát chung: học viên + lab coach · lịch học, phòng, link (và lab)

> Guide bước 1.2. Ngưỡng: **≥20 người ngoài nhóm**, đúng người dùng. Giữ log từng câu trả lời.
> Kiểm giả thuyết ở `docs/pain-lich-hoc.md` (pain lịch học) và `docs/nghien-cuu-pain-point-track-a.md` §8 (pain lab).
> **Một phiếu, hai đối tượng.** Câu 1 hỏi vai, Google Form rẽ nhánh sang phần riêng (cài ở "Đi tới mục dựa trên câu trả lời").
> **Ẩn danh:** không hỏi tên, email, mã học viên, nhóm. Chỉ câu cuối cho người trả lời *tự* để lại liên hệ nếu muốn.
> Gần như mọi câu là câu chọn, nên tổng hợp ra số nhanh. Chỉ có 1 câu tự luận và nó là tuỳ chọn (để lấy trích dẫn).

- Kênh gửi: __ (nhóm chat lớp L3A, L3B; nhờ lab coach chuyển vào nhóm lab coach)
- Giờ mở form: __ · giờ chốt: __ · người gửi: __

> **Bản đã gửi thật khác bản nháp bên dưới.** Đợt 1 (27/11, 11 phiếu) dùng phiếu **12 câu**; kết quả ở `results.csv`.
> - Câu 1 hỏi vai.
> - Câu 2–9 ứng với câu 3–10 của bản nháp, tức phần lịch của học viên.
> - Câu 10–11 là câu dành cho người phụ trách buổi.
> - Câu 12 mới: "Bạn muốn nhận thông báo qua hệ thống nào?"
> - **Không có** câu tự luận, ô liên hệ, phần lab, hay rẽ nhánh theo vai, nên học viên cũng trả lời câu 10–11.
>
> Khi tổng hợp, đánh số câu theo **bản đã gửi** (như trong `evidence/summary.md`).

---

## Ngưỡng đúng / sai (chốt TRƯỚC khi mở form, không sửa sau)

*(ngưỡng nhóm tự chọn)* Tính **riêng từng vai**, không gộp học viên với coach.

**Học viên** (cần ≥20 người). Ngưỡng **lấy nguyên từ `evidence/hypothesis.md` (CP1, 27/11 16:55)**:
- **Giả thuyết đúng nếu** ≥60% (≥12/20) người trả lời **hoặc** đã xem từ 2 nơi trở lên ở câu 3 (đếm số cột nguồn khác nhau được chọn, không tính "Không xem"), **hoặc** chọn khác "0" ở dòng "Lỡ một buổi" hay "Đến nhầm phòng" của câu 5.
- Nếu không đạt thì ghi vào "hướng đã loại" kèm số. Câu 4 (thời gian dò) và câu 9 (biết tin đổi trước bao lâu) dùng để kiểm cách giải thích khác: "pain thật là đổi sát giờ".
- **Pain lab có thật nếu** ≥50% chọn câu 16 từ "5–15 phút" trở lên, **và** ≥40% chọn câu 17 là "ít" hoặc "gần như AI làm hết".

**Lab coach, key coach** (thường ít người, nên ghi x/n, không ghi %):
- **Pain đúng nếu** ≥ một nửa số coach chọn khác "0" ở dòng 1 hoặc dòng 2 của câu 13, **hoặc** chọn câu 12 từ "20–40 phút" trở lên.

---

## Sơ đồ rẽ nhánh

```
Mục 1 (tất cả) ── Câu 1: vai?
   ├─ Học viên L3A / L3B ─────────→ Mục 2 (lịch, học viên) → Mục 4 (lab, học viên) → Mục 6
   ├─ Lab coach / Key coach / Day Lead / TA → Mục 3 (lịch, coach) → Mục 5 (lab, coach) → Mục 6
   └─ Khác ──────────────────────→ Mục 6
```

## Tiêu đề và lời mở đầu trên form

> Lời dẫn **giữ trung lập**: không gợi ý rằng có vấn đề (ví dụ không viết "Bạn đã mệt vì lịch rải rác?"), để người trả lời không khai theo ý nhóm.

**Tiêu đề:** Một ngày học AI20K của bạn bắt đầu từ đâu?

**Mô tả:**
> Lịch trên Outlook, link trên Phoenix, thông báo trên Discord, bài trên LMS… Nhóm LT2D (hackathon Day15) muốn biết **thực tế** học viên và lab coach theo dõi lịch, phòng, link và làm lab như thế nào.
> ⏱ 3 phút · 🔒 Ẩn danh, không hỏi tên hay email · ✅ Chỉ hỏi chuyện đã xảy ra, không có đúng hay sai.

**Lời dẫn đầu mỗi mục** (ô mô tả của từng mục trong Google Form):

| Mục | Lời dẫn |
|---|---|
| 1 | "Hai câu để phiếu đưa bạn tới đúng phần dành cho bạn." |
| 2 | "Nghĩ về **tối gần nhất** trước một ngày học. Bạn đã làm gì để biết lịch hôm sau?" |
| 3 | "Nghĩ về **buổi lab gần nhất** bạn phụ trách." |
| 4 | "Giờ nghĩ về **buổi lab gần nhất** của bạn. Thành thật giúp nhóm nhiều nhất, phiếu hoàn toàn ẩn danh." |
| 5 | "Vẫn là buổi lab gần nhất đó, nhưng nhìn từ phía phòng lab." |
| 6 | "Câu cuối. Một câu chuyện ngắn của bạn có giá trị hơn mọi con số." |

**Thông báo xác nhận sau khi nộp:**
> "Cảm ơn bạn! Kết quả tổng hợp (chỉ có số, không có tên ai) sẽ được nhóm LT2D chia sẻ lại trong buổi demo hackathon Day15."
> *(Chỉ giữ vế sau nếu nhóm thật sự chia sẻ lại kết quả.)*

---

## Mục 1 · Thông tin chung (tất cả)

**Câu 1. Vai của bạn trong khoá?** — *Trắc nghiệm (một lựa chọn), bắt buộc, có rẽ nhánh*
- Học viên L3A
- Học viên L3B
- Lab coach
- Key coach / Day Lead
- TA
- Khác

**Câu 2. Trong thời gian khoá học, bạn có đi làm song song không?** — *Trắc nghiệm (một lựa chọn)*
- Có, toàn thời gian
- Có, bán thời gian
- Không

---

## Mục 2 · Lịch học, phòng, link (học viên)

**Câu 3. Tối gần nhất trước một ngày học, bạn đã xem ở đâu để biết từng loại thông tin của ngày hôm sau?** — *Lưới hộp kiểm (mỗi dòng chọn được nhiều cột)*

| | Outlook | Phoenix | Discord | Email | LMS | Nhóm chat / hỏi bạn | Không xem |
|---|---|---|---|---|---|---|---|
| Giờ học chính | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Phòng học | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Link buổi online | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Office hour / workshop / mentor duty | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| Thông báo đổi lịch | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |

**Câu 4. Lần đó bạn mất khoảng bao lâu để biết đủ lịch ngày hôm sau?** — *Trắc nghiệm (một lựa chọn)*
- Dưới 2 phút
- 2–5 phút
- 5–15 phút
- Trên 15 phút

**Câu 5. Trong 2 tuần qua, mỗi chuyện dưới đây xảy ra với bạn bao nhiêu lần?** — *Lưới trắc nghiệm (mỗi dòng một lựa chọn)*

| | 0 | 1 | 2–3 | ≥4 |
|---|---|---|---|---|
| Lỡ một buổi vì không biết hoặc biết muộn | ○ | ○ | ○ | ○ |
| Vào nhầm giờ | ○ | ○ | ○ | ○ |
| Đến nhầm phòng | ○ | ○ | ○ | ○ |
| Vào nhầm link hoặc kênh online | ○ | ○ | ○ | ○ |

**Câu 6. Lần gần nhất bạn lỡ hoặc nhầm là loại buổi nào?** — *Danh sách thả xuống*
- Chưa gặp lần nào
- Lớp chính trên trường
- Lab
- Office hour
- Workshop
- Mentor duty
- Buổi online trên Phoenix
- Khác

**Câu 7. Lần đó, vì sao bạn lỡ hoặc nhầm?** — *Hộp kiểm (chọn nhiều)*
- Thông tin nằm ở nơi tôi không xem
- Lịch đổi sát giờ
- Hai nơi ghi khác nhau
- Tôi xem phải bản cũ
- Thông báo bị trôi giữa nhiều tin Discord
- Tôi biết nhưng quên
- Chưa gặp lần nào
- Khác

**Câu 8. Lần đó ảnh hưởng tới bạn ở mức nào?** — *Thang tuyến tính 1–5*
- 1 = không ảnh hưởng gì · 3 = mất một phần buổi · 5 = mất cả buổi hoặc phải học bù
- (Ai chưa gặp lần nào thì bỏ qua câu này.)

**Câu 9. Lần gần nhất có thông báo đổi giờ, phòng hoặc link, bạn biết tin trước buổi đó bao lâu?** — *Trắc nghiệm (một lựa chọn)*
- Chưa gặp thông báo đổi nào
- Trước từ 1 ngày trở lên
- Vài giờ trước
- Dưới 1 giờ trước
- Biết sau khi buổi đã bắt đầu

**Câu 10. Khi thấy hai nơi ghi khác nhau về cùng một buổi, lần gần nhất bạn đã làm gì?** — *Trắc nghiệm (một lựa chọn)*
- Chưa gặp
- Hỏi TA hoặc BTC
- Hỏi bạn cùng lớp
- Tin nơi được cập nhật sau cùng
- Tự đoán
- Bỏ qua buổi đó

→ *Đi tới Mục 4*

---

## Mục 3 · Lịch, phòng (lab coach / key coach / Day Lead / TA)

**Câu 11. Buổi lab gần nhất bạn phụ trách, bạn biết phòng chính thức vào lúc nào?** — *Trắc nghiệm (một lựa chọn)*
- Trước từ 2 ngày trở lên
- Tối hôm trước
- Sáng cùng ngày
- Dưới 1 giờ trước buổi
- Đến nơi mới biết
- Không phụ trách lab

**Câu 11b. Bạn biết phòng qua đâu?** — *Hộp kiểm (chọn nhiều)*
- Bảng phân công giảng dạy
- Bảng lịch lab coach
- Email
- Nhóm Zalo
- Discord
- Phoenix
- Hỏi key coach hoặc ban đào tạo
- Khác

**Câu 12. Tối trước buổi lab gần nhất, bạn mất bao lâu để đối chiếu và báo phòng hoặc nhóm cho học viên?** — *Trắc nghiệm (một lựa chọn)*
- Tôi không phải làm việc này
- Dưới 10 phút
- 10–20 phút
- 20–40 phút
- Trên 40 phút

**Câu 13. Trong 1 tháng qua, mỗi chuyện dưới đây xảy ra bao nhiêu lần ở buổi bạn phụ trách?** — *Lưới trắc nghiệm (mỗi dòng một lựa chọn)*

| | 0 | 1 | 2–3 | ≥4 |
|---|---|---|---|---|
| Phòng hoặc giờ đổi **sau khi đã báo** | ○ | ○ | ○ | ○ |
| Hai bảng hoặc hai nguồn ghi **khác nhau** | ○ | ○ | ○ | ○ |
| Đổi ca của bạn chưa được cập nhật lên bảng | ○ | ○ | ○ | ○ |
| Học viên đến nhầm phòng hoặc vào muộn vì lịch | ○ | ○ | ○ | ○ |

**Câu 14. Buổi lab gần nhất, học viên hỏi bạn về lịch, phòng hoặc link khoảng bao nhiêu lần?** — *Trắc nghiệm (một lựa chọn)*
- 0
- 1–2
- 3–5
- 6–10
- Trên 10

**Câu 15. Khi hai nguồn ghi khác nhau, bạn thường tin nguồn nào trước?** — *Danh sách thả xuống*
- Chưa gặp
- Bảng phân công của ban đào tạo
- Bảng lịch lab coach
- Tin mới nhất trên Zalo hoặc Discord
- Hỏi trực tiếp key coach hoặc ban đào tạo
- Khác

→ *Đi tới Mục 5*

---

## Mục 4 · Lab (học viên) *(tuỳ chọn, bỏ cả mục nếu nhóm đã chốt hướng lịch học)*

**Câu 16. Buổi lab gần nhất, sau khi mở đề bao lâu thì bạn biết bước 1 cần làm gì?** — *Trắc nghiệm (một lựa chọn)*
- Dưới 5 phút
- 5–15 phút
- Trên 15 phút
- Đến cuối vẫn không rõ

**Câu 17. Buổi lab đó, phần lời giải do chính bạn viết chiếm khoảng bao nhiêu?** — *Trắc nghiệm (một lựa chọn)*
- Gần hết
- Khoảng một nửa
- Ít
- Gần như AI làm hết

**Câu 18. Nếu AI làm phần lớn, vì sao?** — *Hộp kiểm (chọn nhiều)*
- Không hiểu đề
- Không nối được đề với bài giảng
- Hết giờ
- Làm vậy nhanh hơn
- Bạn cùng nhóm cũng làm vậy
- Không áp dụng (tôi tự làm phần lớn)
- Khác

→ *Đi tới Mục 6*

---

## Mục 5 · Lab (lab coach / key coach / TA) *(tuỳ chọn, bỏ cả mục nếu nhóm đã chốt hướng lịch học)*

**Câu 19. 15 phút đầu buổi lab gần nhất, khoảng bao nhiêu học viên trong phòng bạn chưa bắt đầu được bước 1?** — *Trắc nghiệm (một lựa chọn)*
- Gần như không ai
- Dưới 1/4 phòng
- Từ 1/4 đến 1/2 phòng
- Hơn 1/2 phòng

**Câu 20. Buổi đó, bạn thấy bao nhiêu học viên dán đề vào AI rồi chép lời giải?** — *Trắc nghiệm (một lựa chọn)*
- Không thấy ai
- Vài người
- Khoảng nửa phòng
- Đa số

→ *Đi tới Mục 6*

---

## Mục 6 · Kết (tất cả)

**Câu 21. *(Tuỳ chọn)* Kể ngắn lần gần nhất bạn lỡ, nhầm, hoặc phải báo lại lịch hay phòng: chuyện gì đã xảy ra?** — *Đoạn văn ngắn*
- Gợi ý ghi trên form: "Không cần ghi tên ai."

**Câu 22. Bạn có sẵn lòng cho nhóm hỏi thêm 10 phút không?** — *Trắc nghiệm (một lựa chọn), kèm ô "Khác" để ghi liên hệ*
- Không
- Có, liên hệ tôi qua: __ (không bắt buộc)

---

## Bảng tóm tắt dạng câu hỏi

| Dạng (tên trong Google Form) | Câu |
|---|---|
| Trắc nghiệm (một lựa chọn) | 1, 2, 4, 9, 10, 11, 12, 14, 16, 17, 19, 20, 22 |
| Hộp kiểm (chọn nhiều) | 7, 11b, 18 |
| Lưới hộp kiểm | 3 |
| Lưới trắc nghiệm | 5, 13 |
| Danh sách thả xuống | 6, 15 |
| Thang tuyến tính 1–5 | 8 |
| Đoạn văn ngắn (tuỳ chọn) | 21 |

## Ghi chú khi dùng

- **Câu 5 (học viên) và câu 13 (coach)** là câu chính để đo pain và để điền bảng impact: người × lần mỗi tháng × thời gian. Câu 5 hỏi 2 tuần thì nhân 2 để ra mỗi tháng, và ghi rõ là đã nhân.
- **Câu 3 và câu 11b** cho biết thông tin đang rải ở bao nhiêu nơi. Đếm số cột được chọn ở mỗi dòng.
- **Học viên và coach là hai nguồn kiểm lại nhau** (R1, điểm cộng "nguồn thứ hai"). Ví dụ: học viên báo đến nhầm phòng (câu 5) đối chiếu với coach báo học viên đến nhầm (câu 13, dòng 4).
- **Câu 21** là nguồn trích nguyên văn. Lấy ≥5 câu, bỏ mọi chi tiết nhận ra người, đưa vào `evidence/summary.md`. Các tình huống thật trong đó dùng làm câu thử nguồn `nguoi_dung`.
- **Không thêm** câu kiểu "Bạn có muốn trợ lý AI nhắc lịch không?". Đó là hỏi ý kiến, không phải hành vi.
- **Khi xuất kết quả:** lưu `results.csv` **đã xoá** cột liên hệ ở câu 22. Bản gốc còn liên hệ thì **không commit**.
- **Nhóm nào dưới khoảng 10 người** (thường là coach) thì chỉ ghi x/n, không ghi %.
- Muốn hỏi sâu hơn những coach đồng ý ở câu 22 thì dùng [`../interviews/bo-cau-hoi-lab-coach.md`](../interviews/bo-cau-hoi-lab-coach.md).
