---
name: track-a-edtech-router
description: "Định tuyến skill cho hackathon AI20K Day15 Track A (EdTech) của nhóm LT2D: theo từng bước guide (giả thuyết, đào data, phỏng vấn/khảo sát, impact, giải pháp tương tự, thiết kế spec §4–§6, bộ câu thử + metric, chi phí, slide) chỉ ra skill nào cần gọi, đọc file nào, ghi kết quả vào file nào của repo. Dùng khi nhóm hỏi 'bước này dùng skill gì', 'phân tích pain point', 'đánh giá dữ liệu track A', 'viết benchmark/metric', 'làm spec', hoặc cần góc nhìn phản biện cho đề tài trợ lý học tập."
---

# Track A EdTech — bộ định tuyến skill

Repo: khung nộp bài `K5-Day15-L3A-LT2D`. Luật repo (README, AGENTS.md) đứng trên mọi skill:
không bịa người phỏng vấn / trích dẫn / số liệu, số không nguồn ghi *(tự ước tính)*, không sửa
`eval/metric_spec.yaml` và §7 sau CP2, công cụ có tác động ra ngoài chỉ tạo bản nháp chờ người duyệt.

Tài liệu nền, đọc trước khi làm bước nào:
- `spec.md`: lát cắt đã chốt (trợ lý lịch học từ nhiều nguồn).
- `docs/pain-lich-hoc.md`: phân tích pain.
- `docs/tong-hop-de-track-a.md`: tổng hợp đề BTC.
- `evidence/summary.md`: số khảo sát.

## Bảng định tuyến

| Bước guide | Việc | Skill gọi | Ghi vào |
|---|---|---|---|
| 1.1 | Viết giả thuyết, bóc giả định ngầm | `critical-growth-research` · `product-management:product-brainstorming` | `evidence/hypothesis.md` |
| 1.2a | Đào data BTC (`data-btc/` — không commit) | `anthropic-skills:xlsx` (đọc CSV/XLSX) · `analytics` (mẫu số, metric tỉ lệ) · `customer-research` Mode 1 | `evidence/data-mining.md` + script đếm |
| 1.2b | Phỏng vấn ≥3 / khảo sát ≥20 người ngoài nhóm | `customer-research` Mode 3 (`references/interviews-and-surveys.md`) | `evidence/interviews/P1.md`… · `evidence/survey/` |
| 1.2c | Tổng hợp bằng chứng, gắn độ tin | `product-management:synthesize-research` · `customer-research` (bảng High/Medium/Low) | `evidence/summary.md` |
| 1.3 | Bảng impact, chọn hướng | `critical-growth-research` (ma trận đối chiếu) | `spec.md` §2 |
| 2.1 | Giải pháp tương tự (ChatGPT Study mode, Khanmigo…) | `competitor-profiling` · `product-management:competitive-brief` | `spec.md` §3 |
| 2.2 | Hình dạng, công cụ, mức tự động, HITL | `ba-system-analyst` (Bước 4 Decision Table, Bước 5 ranh giới Code vs AI/HITL) | `spec.md` §4 · `codebase/tools.py` |
| 2.3 | ≥6 kịch bản 4 lớp + 2 tấn công | `ba-system-analyst` (Bước 6 Given-When-Then, nhánh lỗi) | `spec.md` §5–§6 |
| 2.4 | Bộ câu thử + ≥3 metric (chốt trước CP2) | `analytics` (định nghĩa đo được) · `ab-testing` (cỡ mẫu, đừng kết luận từ n nhỏ) | `eval/benchmark.csv` · `eval/metric_spec.yaml` · `data/DATA_CARD.md` |
| 3.2–3.3 | Code agent, prompt, nối model | `claude-api` (model id, giá, caching) | `codebase/` |
| 4.1 | Phân tích lỗi sau lượt chạy | `critical-growth-research` | `eval/report.md` |
| 4.2 | Chi phí / task thành công, 3 kịch bản | `claude-api` (giá) · `critical-growth-research` (unit economics) | `cost/personas.yaml` · `cost/cost-estimate.md` |
| 4.3 | Người dùng thử (bonus) | `onboarding` (khoảnh khắc "aha", lần dùng đầu) | `validation/log.md` |
| 5.1 | Slide 8 trang | `anthropic-skills:pptx` hoặc Artifact slides · `copywriting` (tiêu đề trang) | `slides/` |

## Skill KHÔNG dùng cho track này

`ads`, `ad-creative`, `seo-audit`, `ai-seo`, `programmatic-seo`, `link-building`, `schema`,
`cold-email`, `sms`, `popups`, `paywalls`, `pricing`, `referrals`, `influencer-marketing`,
`directory-submissions`, `revops`, `sales-enablement`, `prospecting`… — đây là skill tăng trưởng
thương mại; bài hackathon chấm bằng chứng pain, eval và chi phí, không chấm kênh bán.
`git-local-sync` không được chuyển: nó tự đặt danh tính git của một thành viên và tự push.

## Cách làm

1. Xác định nhóm đang ở bước guide nào (xem mốc CP trong `README.md`).
2. Gọi đúng 1–3 skill theo bảng; đọc phần liên quan, không đọc dàn trải.
3. Ghi kết quả vào đúng file đích; mọi số kèm nguồn hoặc *(tự ước tính)*.
4. Trước khi kết thúc: `python run.py check`.
