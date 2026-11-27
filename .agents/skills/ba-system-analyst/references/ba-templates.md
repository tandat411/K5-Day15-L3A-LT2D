# BỘ TEMPLATE & CHECKLIST THỰC CHIẾN CHO IT BUSINESS ANALYST (`ba-system-analyst`)

Dùng các khuôn mẫu dưới đây khi phân tích bất kỳ tính năng, màn hình hoặc API nào để bàn giao trực tiếp cho Developer & QA/Tester.

---

## TEMPLATE 1: PHIẾU KHAI THÁC 5W1H & PHẠM VI (SCOPE CARD)

| Chiều 5W1H | Câu hỏi kiểm tra bắt buộc | Câu trả lời chốt nghiệp vụ |
|:---:|:---|:---|
| **Why** | Giải quyết nỗi đau gì? KPI đo lường là gì? | `- ...` |
| **Who** | Vai trò thao tác chính & Vai trò bị ảnh hưởng? | `- Chính: ...`<br>`- Gián tiếp: ...` |
| **What** | Thực thể dữ liệu chính? `In-Scope` vs `Out-of-Scope`? | `- In-Scope: ...`<br>`- Out-of-Scope: ...` |
| **When** | Trigger kích hoạt (Click / Webhook / Lịch / Đổi trạng thái)? | `- ...` |
| **Where** | Thuộc Module / Page / Kênh tích hợp nào? | `- ...` |
| **How** | Quy tắc cốt lõi & Các ngoại lệ rủi ro nhất? | `- ...` |

---

## TEMPLATE 2: MA TRẬN CRUD MỞ RỘNG & TÁC ĐỘNG DÂY CHUYỀN (EXTENDED CRUD + CASCADE)

| Thực thể (Entity) | Vai trò (Role) | Create (`C`) | Read (`R` + Masking) | Update (`U` + Field Lock) | Delete (`D`: Soft/Hard) | Audit Log & Cascade Impact |
|:---|:---|:---|:---|:---|:---|:---|
| *VD: Căn chung cư (`Unit`)* | `Sales Admin` | ✅ Import CSV / Thêm căn | ✅ Xem toàn phân khu | ✅ Sửa trạng thái `Trống`/`Lock`/`Cọc` | 🟡 Soft Delete (`Ngưng bán`) | - Ghi Audit Log người đổi<br>- **Cascade**: Gạt `Đã cọc` ➔ Báo đỏ toàn bộ Bài viết/Lịch liên quan |
| *VD: Căn chung cư (`Unit`)* | `Marketer` | ❌ Cấm | 👁️ Chỉ xem căn `Trống` | ❌ Cấm sửa giá & trạng thái | ❌ Cấm | - Chặn ở cả API (`HTTP 403`) |

---

## TEMPLATE 3: BẢNG CHUYỂN TRẠNG THÁI (STATE TRANSITION MATRIX)

```mermaid
stateDiagram-v2
    [*] --> Draft: Tạo mới
    Draft --> PendingReview: Marketer Gửi duyệt (0 lỗi BLOCK)
    PendingReview --> Rejected: Leader Trả bài (bắt buộc ghi chú)
    Rejected --> PendingReview: Marketer Sửa & Gửi lại
    PendingReview --> Approved: Leader Duyệt 1-Click
    Approved --> Published: Marketer Đăng & Dán link UTM
    Published --> NeedsRecall: Căn vừa cọc / Hết hạn CSBH
    NeedsRecall --> Draft: 1-Click Đổi căn trống mới
    NeedsRecall --> Archived: Thu hồi & Lưu trữ
```

| Trạng thái hiện tại | Hành động (Action) | Ai được bấm? | Trạng thái đích | Guard Condition (Điều kiện chặn bằng Code) | Side Effect (Hành động tự động) |
|:---|:---|:---|:---|:---|:---|
| `Draft` | Gửi duyệt | `Marketer` | `PendingReview` | - `0 lỗi BLOCK` từ Critic AI<br>- Căn vẫn ở trạng thái `AVAILABLE` | - Khóa sửa nội dung<br>- Đẩy vào hàng đợi duyệt của Leader |
| `PendingReview` | Trả bài | `Marketing Lead` | `Rejected` | - **Bắt buộc nhập ghi chú lý do** (`comment.length >= 10`) | - Mở lại quyền sửa cho Marketer<br>- Gửi thông báo kèm lý do |

---

## TEMPLATE 4: ĐẶC TẢ I/O FLOW & BẢNG QUYẾT ĐỊNH (DECISION TABLE)

### 4.1. Bảng Input Validation
| Tên trường (`Field`) | Kiểu dữ liệu | Bắt buộc | Quy tắc kiểm tra (Validation Rules) | Thông báo lỗi hiển thị cho User |
|:---|:---:|:---:|:---|:---|
| `listed_price_vnd` | `Decimal` | Có | `> 0`, chia hết cho `1.000`, tối đa 15 chữ số | *"Giá niêm yết phải là số dương hợp lệ."* |
| `effective_to` | `Date` | Có | Phải `>= effective_from` và không chồng ngày đợt khác | *"Ngày hết hạn phải sau ngày bắt đầu và không trùng đợt khác."* |

### 4.2. Luồng Process & Decision Table (Ví dụ: Điều kiện cho phép Xuất bản bài)
| STT | Căn còn `AVAILABLE`? | Chính sách còn hạn? | Leader đã `Approved`? | Kết quả (`Output Action`) |
|:---:|:---:|:---:|:---:|:---|
| **Case 1** | ✅ Có | ✅ Có | ✅ Có | **Cho phép Xuất bản** (Mở hộp Comment 1 UTM & Link Sales) |
| **Case 2** | ❌ Đã cọc | ✅ Có | ✅ Có | **Chặn cứng (`409 Conflict`)** ➔ Hiện nút `1-Click Đổi sang căn trống tương đương` |
| **Case 3** | ✅ Có | ❌ Hết hạn | ✅ Có | **Chặn cứng (`409 Conflict`)** ➔ Yêu cầu cập nhật đợt CSBH mới & tính lại tiền |
| **Case 4** | ✅ Có | ✅ Có | ❌ Chưa | **Chặn cứng (`403 Forbidden`)** ➔ Yêu cầu qua cổng duyệt HITL của Leader |

### 4.3. Bảng Output (Thành công & Thất bại)
| Kịch bản | Mã HTTP / Trạng thái | Thay đổi Database | Phản hồi trên UI & Thông báo |
|:---|:---:|:---|:---|
| **Thành công** | `200 OK` | Cập nhật `status = PUBLISHED`, lưu `published_url` & `Audit Log` | Hiện Toast xanh *"Đã xuất bản thành công"*, mở link chia sẻ Sales |
| **Thất bại (Trùng link)** | `422 Unprocessable` | **Rollback / Không lưu** | Tô đỏ ô nhập link: *"Đường dẫn bài đăng này đã gắn cho bài viết #P-102"* |

---

## TEMPLATE 5: MA TRẬN 6 TRẠNG THÁI UI, NFR & RANH GIỚI CODE VS AI

| Nhóm kiểm soát | Hạng mục cụ thể | Quy định chi tiết cho Developer |
|:---|:---|:---|
| **6 Trạng thái UI** | `Empty` / `Loading` / `Success` / `Error` / `403` / `Stale` | - `Empty`: Hiện nút CTA tạo mới + hướng dẫn 1 dòng<br>- `Loading`: Hiện progress theo từng bước Agent (`Lập kế hoạch ➔ Viết ➔ Kiểm duyệt`)<br>- `Stale`: Hiện banner đỏ *"Căn này vừa được Admin chuyển sang Đã cọc"* |
| **NFR & An toàn** | `Concurrency` / `Idempotency` / `PII` | - Dùng `version` (Optimistic Lock) chặn 2 người ghi đè nhau<br>- Khóa nút Submit trong lúc đang gọi API (chống double-click)<br>- Ẩn SĐT khách (`090***123`) với vai trò `Marketer` tại API response |
| **Code vs AI / HITL** | `Deterministic` vs `LLM` vs `Fallback` | - **Code tính & khóa `🔒`**: Giá sau CK, vốn 30%, trả góp/tháng, UTM<br>- **AI sinh**: Lời văn, câu Hook 3s, gợi ý sửa câu vi phạm<br>- **Fallback**: LLM lỗi/timeout ➔ Giữ nguyên bản nháp + nút `[Thử lại]` |

---

## TEMPLATE 6: ACCEPTANCE CRITERIA CHUẨN GHERKIN (`GIVEN – WHEN – THEN`)

* **AC-01 (Happy Path — Luồng chuẩn):**
  * **Given** tôi đăng nhập với vai trò `Marketing Lead` và bài viết `#P-205` ở trạng thái `PendingReview` có `0 lỗi BLOCK`, mã căn `BS8-15.08` đang `AVAILABLE`.
  * **When** tôi bấm nút `[Phê duyệt 1-Click]` trên màn hình đối chiếu 2 cột.
  * **Then** hệ thống đổi trạng thái bài sang `Approved`, ghi `Audit Log` (người duyệt + thời gian), và mở khóa Hộp Xuất bản Kép cho `Marketer`.
* **AC-02 (Negative Case — Sai quyền hạn):**
  * **Given** tôi đăng nhập với vai trò `Marketer` và mở bài viết `#P-205` ở trạng thái `PendingReview`.
  * **When** tôi xem màn hình hoặc gọi trực tiếp API `POST /posts/205/approve`.
  * **Then** giao diện ẩn nút `[Phê duyệt]` và Backend trả về `HTTP 403 Forbidden`.
* **AC-03 (Edge Case — Xung đột dữ liệu sống / Stale Data):**
  * **Given** `Marketing Lead` đang mở màn hình duyệt bài `#P-205` (gắn mã căn `BS8-15.08`), nhưng 5 giây trước `Sales Admin` vừa gạt `BS8-15.08` sang `DEPOSITED`.
  * **When** `Marketing Lead` bấm nút `[Phê duyệt 1-Click]`.
  * **Then** hệ thống chặn phê duyệt (`HTTP 409 Conflict`), chuyển bài sang trạng thái `NeedsRecall`, hiển thị cảnh báo đỏ và gợi ý nút `[1-Click Đổi sang căn trống tương đương]`.
