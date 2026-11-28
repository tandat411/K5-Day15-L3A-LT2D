---
name: ba-system-analyst
description: "Kỹ năng Phân tích Nghiệp vụ Hệ thống IT (Senior IT Business Analyst) giúp chuyển hóa ý tưởng/User Story thành đặc tả kỹ thuật đầy đủ để Developer lập trình và QA viết Test Case mà không phải tự suy luận. Sử dụng khi người dùng yêu cầu phân tích nghiệp vụ, viết đặc tả tính năng, phân quyền CRUD Matrix, luồng xử lý I/O Flow (Input-Process-Output), vòng đời trạng thái (State Machine), bảng quyết định (Decision Table), Acceptance Criteria (Given-When-Then), xử lý ngoại lệ/NFRs, hoặc phân tách ranh giới Code vs AI/HITL."
---

# SKILL: IT BUSINESS ANALYST & SYSTEM SPECIFICATION (`ba-system-analyst`)

> **Mục tiêu cốt lõi**: Thu hẹp 100% khoảng trống hiểu nhầm giữa **Stakeholder ➔ BA ➔ Developer ➔ QA/Tester**. Một User Story hay chỉ mới mô tả *mục tiêu*, chưa đủ để code. Skill này ép buộc việc phân tích sâu vào **Dữ liệu (`CRUD + Cascade`)**, **Trạng thái (`State Machine`)**, **Luồng xử lý (`I/O Flow + Decision Table`)**, **Biên giới Kỹ thuật (`NFRs + 6 UI States + AI/HITL Boundary`)** và **Tiêu chí nghiệm thu (`Given-When-Then`)**.

---

## 1. NGUYÊN TẮC TRÌNH BÀY BẮT BUỘC

- **Ngắn gọn, trực diện, không viết văn xuôi dài dòng**: Trình bày bằng gạch đầu dòng ngắn, bảng phân nhánh rõ ràng từ **To đến Nhỏ**.
- **Trực quan hóa bằng Mermaid**: Luôn vẽ sơ đồ `flowchart LR` (cho I/O Flow / Luồng nghiệp vụ) và `stateDiagram-v2` (cho vòng đời trạng thái thực thể).
- **Không bỏ sót nhánh lỗi (Negative Path)**: Mọi luồng `Process` phải đặc tả đủ cả **Nhánh thành công (Happy Path)** lẫn **Nhánh lỗi / Ngoại lệ (Error & Edge Cases)**.
- **Tham chiếu bộ Template chuẩn**: Khi cần xuất tài liệu bàn giao chi tiết cho Dev/QA, đọc thêm bộ mẫu tại [references/ba-templates.md](references/ba-templates.md).

---

## 2. QUY TRÌNH PHÂN TÍCH NGHIỆP VỤ 6 BƯỚC (NÂNG CẤP CHUẨN BABOK v3 + AI SYSTEM)

```mermaid
flowchart LR
    S1["1. KHAI THÁC 5W1H<br>• Mục tiêu & Phạm vi<br>• Tác nhân & Ngoại lệ"]
    --> S2["2. CRUD & CASCADE<br>• Ai C/R/U/D bảng nào?<br>• Trường khóa & Soft Delete<br>• Tác động dây chuyền"]
    --> S3["3. STATE MACHINE<br>• Vòng đời trạng thái<br>• Quyền theo Trạng thái<br>• Điều kiện chuyển đổi"]
    --> S4["4. I/O FLOW & RULES<br>• Input & Validation<br>• Process & Decision Table<br>• Output & Mã lỗi"]
    --> S5["5. NFR, UI & AI/HITL<br>• 6 Trạng thái UI<br>• Concurrency & Bảo mật<br>• Ranh giới Code vs AI"]
    --> S6["6. USER STORY & AC<br>• Given / When / Then<br>• Positive + Negative<br>• Checklist DoR cho Dev"]
```

---

### Bước 1: Khai Thác & Đóng Khung Nghiệp Vụ (`5W1H` + Scope)
Làm rõ 6 câu hỏi trước khi đụng vào thiết kế:
* **Why (Mục tiêu kinh doanh):** Tính năng này giải quyết nỗi đau nào? Đo lường thành công bằng chỉ số gì?
* **Who (Tác nhân):** Vai trò nào thao tác trực tiếp? Vai trò nào bị ảnh hưởng gián tiếp?
* **What (Phạm vi dữ liệu):** Thực thể dữ liệu chính là gì? Chốt rõ **In-Scope** (làm ngay) và **Out-of-Scope** (tạm dừng).
* **When (Điều kiện kích hoạt):** Sự kiện nào bắt đầu luồng (User click, Webhook, Cronjob, hay Trạng thái khác thay đổi)?
* **Where (Điểm chạm):** Diễn ra trên Page/Module/Thiết bị nào? Liên thông sang hệ thống ngoài nào?
* **How (Quy tắc & Ngoại lệ):** Điều kiện chặn cứng là gì? Nếu xảy ra tình huống bất thường thì xử lý ra sao?

---

### Bước 2: Phân Tích Vòng Đời Dữ Liệu (`CRUD Matrix Mở Rộng` & `Cascade Impact`)
Không chỉ điền chữ `C / R / U / D` chung chung. Bắt buộc làm rõ **5 chiều**:
1. **Create (Tạo mới):** Ai tạo? Tạo từ đâu (Form tay / Import CSV / API)? Điều kiện tiên quyết bắt buộc trước khi lưu?
2. **Read (Truy xuất & Field-Level Masking):** Ai được xem? Xem toàn bộ hay chỉ bản ghi của mình (`Scope: Own / Sub-zone / All`)? Trường nhạy cảm nào phải ẩn (**PII Masking**, VD: SĐT `090***123`, giá vốn)?
3. **Update (Cập nhật & Field Lock):** Ai được sửa? **Trường nào được sửa, trường nào KHÓA CỨNG (`Read-only`)**? Có ghi nhận **Audit Log** (`ai sửa, lúc nào, giá trị cũ ➔ mới`) không?
4. **Delete (Xóa mềm vs. Xóa cứng):** `Soft Delete` (đổi cờ `is_active = false` / `Archived`) hay `Hard Delete` (xóa vật lý khỏi DB)? Mặc định ưu tiên **Soft Delete** cho dữ liệu giao dịch/tài chính/nội dung.
5. **Cascade Impact (Tác động dây chuyền):** Khi bản ghi A bị `Update` trạng thái hoặc `Delete`, các bảng liên quan B, C, D bị ảnh hưởng gì (Khóa lại, Gắn cờ cảnh báo đỏ, hay Tự động thu hồi)?

---

### Bước 3: Mô Hình Hóa Vòng Đời Trạng Thái (`State Transition Matrix`)
> ⚠️ **Lý do bắt buộc bổ sung**: `CRUD Matrix` là bảng tĩnh, không giải quyết được câu hỏi *"Cùng vai trò đó, ở trạng thái nào được sửa, ở trạng thái nào bị khóa?"*

Với mọi thực thể có luồng duyệt hoặc vòng đời (Đơn hàng, Căn hộ, Bài viết, Chiến dịch, Lead), bắt buộc xác định:
* **Danh sách đầy đủ các Trạng thái (`States`):** VD: `Nháp` $\rightarrow$ `Chờ duyệt` $\rightarrow$ `Bị trả về` $\rightarrow$ `Đã duyệt` $\rightarrow$ `Đã đăng` $\rightarrow$ `Cần thu hồi` $\rightarrow$ `Lưu trữ`.
* **Sơ đồ chuyển trạng thái (`stateDiagram-v2`):** Chiều mũi tên hợp lệ nào được phép đi, chiều nào bị cấm?
* **Bảng `Role × State × Action`:**
  * Trạng thái hiện tại là gì?
  * Vai trò nào được bấm nút chuyển sang trạng thái tiếp theo?
  * **Guard Condition (Điều kiện chặn bằng code):** Phải thỏa mãn điều kiện gì mới cho chuyển (VD: `0 lỗi BLOCK`, `phải nhập ghi chú khi trả bài`)?
  * **Side Effect (Hành động tự động đi kèm):** Gửi thông báo, ghi Audit Log, khóa chỉnh sửa, hay tính lại số liệu?

---

### Bước 4: Đặc Tả Luồng Xử Lý (`I/O Flow` + `Decision Table`)
Bóc tách rạch ròi 3 thành phần cho từng Action / API / Chức năng:
* **1. Input (Đầu vào & Validation):**
  * Nguồn dữ liệu: User nhập tay / File CSV / Database nội bộ / API bên thứ 3.
  * Bảng thuộc tính từng trường: `Tên trường` | `Kiểu dữ liệu` | `Bắt buộc (Yes/No)` | `Độ dài & Định dạng` | `Giá trị mặc định` | `Thông báo lỗi khi sai`.
* **2. Process (Xử lý & Quy tắc Nghiệp vụ):**
  * Thứ tự từng bước xử lý từ bước 1 đến bước N (Step-by-step logic).
  * Công thức tính toán chính xác (dùng toán học tường minh, quy tắc làm tròn `Decimal` cho tiền tệ).
  * **Decision Table (Bảng Quyết Định):** Bắt buộc dùng bảng ma trận `Điều kiện 1 × Điều kiện 2 × ... ➔ Hành động` khi có từ 2 điều kiện rẽ nhánh trở lên (tránh viết `nếu... thì...` rối rắm dễ sót nhánh).
  * Xử lý ngoại lệ (`Exception Handling`): Dữ liệu trống, quá hạn, trùng lặp, API ngoài timeout.
* **3. Output (Đầu ra & Phản hồi):**
  * **Output Thành công:** Dữ liệu lưu vào bảng DB nào? UI hiển thị gì (Toast, Badge, Redirect)? Hệ thống nào/Ai nhận thông báo?
  * **Output Thất bại:** Mã lỗi cụ thể, câu thông báo thân thiện chỉ rõ cách sửa cho người dùng, trạng thái Rollback dữ liệu (không để lưu nửa vời).

---

### Bước 5: Biên Giới Kỹ Thuật, NFRs, 6 Trạng Thái UI & Ranh Giới AI / HITL
Bổ sung 3 lớp kiểm soát thực chiến để Developer không bị vướng lúc lên Production:
1. **Biên giới Hệ thống & NFRs (Phi chức năng):**
   * **Concurrency (Đồng thời):** 2 người cùng sửa 1 bản ghi cùng lúc xử lý thế nào (`Optimistic Lock / Version Check`, ai lưu sau nhận cảnh báo tải lại)?
   * **Idempotency (Chống trùng lặp):** User bấm đúp nút `Lưu / Gửi duyệt / Thanh toán` 2 lần liên tiếp thì hệ thống phải chặn tạo bản ghi trùng.
   * **Security & Audit:** Phân quyền kiểm tra ở cả Backend API (không chỉ ẩn nút ở Frontend); lưu `Audit Log` không cho sửa/xóa; che giấu dữ liệu cá nhân (`PII Masking`).
   * **Performance & Limit:** Giới hạn dung lượng file upload, số dòng CSV tối đa, thời gian phản hồi mục tiêu (SLA/Timeout).
2. **Ma trận 6 Trạng Thái Giao Diện (`UI State Matrix`):**
   * `Empty` (chưa có dữ liệu — hiển thị hướng dẫn/CTA gì?)
   * `Loading` (đang gọi API / AI đang sinh — hiển thị Skeleton / Progress từng bước?)
   * `Success` (có dữ liệu bình thường)
   * `Validation / Business Error` (tô đỏ đúng ô lỗi + giữ nguyên dữ liệu user đã gõ)
   * `Permission Denied (403)` (ẩn nút hoặc hiện thông báo lý do không có quyền)
   * `Stale / Conflict` (dữ liệu nền vừa thay đổi — hiện banner cảnh báo làm mới)
3. **Ranh giới Code xác định vs. AI Agent & HITL (Bắt buộc với hệ thống AI):**
   * **Code xác định (`Deterministic Engine`) sở hữu:** Mọi phép tính tiền, chiết khấu, lãi suất, kiểm tra ngày hiệu lực, khóa trạng thái, gắn UTM, kiểm tra phân quyền.
   * **LLM / AI Agent sở hữu:** Tóm tắt, bóc tách, viết lời văn, gợi ý sửa lỗi, phân loại ngữ nghĩa.
   * **Chốt chặn `HITL (Human-in-the-Loop)`:** Hành động rủi ro nào AI chỉ được *đề xuất*, bắt buộc con người xác nhận trước khi ghi DB / gửi ra ngoài?
   * **AI Fallback:** Nếu LLM trả sai JSON schema, timeout, hoặc vượt trần chi phí token thì hệ thống tự giữ nháp và thông báo ra sao?

---

### Bước 6: Đối Chiếu User Story, Acceptance Criteria (`Given-When-Then`) & Checklist DoR
* **Viết User Story tách riêng theo từng vai trò (1 dòng = 1 vai trò cụ thể):**
  `Với vai trò [<1 Vai trò>], tôi muốn [<Hành động cụ thể tại Module/Page>], để đạt được [<Giá trị nghiệp vụ đo được>].`
* **Viết Acceptance Criteria theo chuẩn Gherkin (`Given – When – Then`):**
  * Ít nhất **1 kịch bản Happy Path** (luồng chuẩn).
  * Ít nhất **2 kịch bản Negative / Edge Case** (sai quyền, sai trạng thái, sai dữ liệu đầu vào, hoặc xung đột dữ liệu).
* **Kiểm tra Checklist Definition of Ready (DoR) trước khi bàn giao Dev/QA:**
  - [ ] Đã chốt rõ vai trò, quyền `C/R/U/D`, phạm vi xem và trường khóa cứng (`Read-only`)?
  - [ ] Đã rõ xóa mềm/xóa cứng và tác động dây chuyền (`Cascade Impact`) sang bảng liên quan?
  - [ ] Đã vẽ đủ vòng đời trạng thái (`State Machine`) và điều kiện chặn chuyển trạng thái?
  - [ ] Đã liệt kê đủ bảng Input Validation, công thức Process / Decision Table và Output thành công + thất bại?
  - [ ] Đã làm rõ 6 trạng thái UI, Concurrency/Idempotency và ranh giới Code vs AI/HITL (nếu có AI)?
  - [ ] Đã có đủ Acceptance Criteria `Given – When – Then` cho cả nhánh đúng lẫn nhánh lỗi?
