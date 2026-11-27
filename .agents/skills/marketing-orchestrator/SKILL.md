---
name: marketing-orchestrator
description: "Trạm điều phối marketing thực chiến toàn diện (Master Marketing Orchestrator / Growth Router). Tự động phân tích yêu cầu bài toán marketing của người dùng, phân loại theo mục tiêu & phễu tăng trưởng, kích hoạt và phối hợp 53 chuyên đề marketing (chiến lược, SEO, ads, copy, CRO, email, retention, analytics...). Áp dụng tư duy phản biện sắc bén, gạch đầu dòng ngắn gọn và mindmap trực quan."
---

# 🚀 MASTER MARKETING ORCHESTRATOR (TRẠM ĐIỀU PHỐI MARKETING TOÀN DIỆN)

> **Mục tiêu**: Đóng vai trò là hệ thống "Tổng đài thông minh" (Meta-Skill / Router). Khi người dùng đưa ra bất kỳ bài toán marketing, bán hàng, hay tăng trưởng nào, Orchestrator sẽ tự động phân tích intent, đối chiếu với ma trận 53 chuyên đề marketing thực chiến, đọc trực tiếp playbook từ thư mục quản trị và kích hoạt quy trình thực thi chuẩn xác.

---

## ⚡ 1. NGUYÊN TẮC THỰC THI BẮT BUỘC (CRITICAL GROWTH RULES)

- **Không viết lan man, dài dòng**: Mọi giải pháp, phân tích phải được cô đọng dưới dạng **gạch đầu dòng** súc tích, đi thẳng vào số liệu, hành động và kết quả.
- **Bắt buộc vẽ Mindmap (Mermaid)**: Luôn trực quan hóa bài toán, luồng phễu hoặc quy trình thực thi bằng sơ đồ Mermaid (`flowchart TD` / `flowchart LR`) để người đọc nắm bắt logic trong vài giây.
- **Tự động đọc Playbook chuyên sâu**: Khi kích hoạt các sub-skills, Agent PHẢI đọc nội dung hướng dẫn chi tiết tại đường dẫn:
  `.agents/marketing-skills/skills/<skill-name>/SKILL.md`

---

## 🧠 2. MINDMAP TỔNG QUAN 53 CHUYÊN ĐỀ MARKETING THEO 6 TRỤ CỘT

```mermaid
flowchart TD
    ROOT["🎯 MASTER MARKETING ORCHESTRATOR"]
    
    ROOT --> G1["🏛️ 1. CHIẾN LƯỢC & NGHIÊN CỨU (10)"]
    ROOT --> G2["✍️ 2. NỘI DUNG & SÁNG TẠO (9)"]
    ROOT --> G3["🚀 3. KÉO TRAFFIC & KÊNH PHÂN PHỐI (14)"]
    ROOT --> G4["🧲 4. CHUYỂN ĐỔI & PHỄU BÁN HÀNG (10)"]
    ROOT --> G5["🔄 5. GIỮ CHÂN & VẬN HÀNH DOANH THU (7)"]
    ROOT --> G6["📊 6. ĐO LƯỜNG & PHÂN TÍCH (3)"]

    %% Nhóm 1: Chiến lược
    G1 --> S_PLAN["marketing-plan: Kế hoạch tổng thể & ngân sách"]
    G1 --> S_IDEAS["marketing-ideas: Ý tưởng growth đột phá"]
    G1 --> S_PSY["marketing-psychology: Tâm lý học hành vi & đòn bẩy"]
    G1 --> S_LOOP["marketing-loops: Vòng lặp tăng trưởng tự sinh"]
    G1 --> S_PROD["product-marketing: Định vị & định vị thông điệp"]
    G1 --> S_CUST["customer-research: JTBD, phỏng vấn khách hàng"]
    G1 --> S_COUNC["marketing-council: Hội đồng chuyên gia cố vấn ảo"]
    G1 --> S_COMP["competitors & competitor-profiling: Đọc vị đối thủ"]
    G1 --> S_REVENG["reverse-engineer-marketing: Dịch ngược case study"]

    %% Nhóm 2: Nội dung
    G2 --> C_COPY["copywriting & copy-editing: Viết copy chuyển đổi cao"]
    G2 --> C_STRAT["content-strategy: Trụ cột nội dung & lịch xuất bản"]
    G2 --> C_EMAIL["emails & cold-email: Nuôi dưỡng & outreach B2B"]
    G2 --> C_SMS["sms: Tiếp thị tin nhắn chốt đơn & giỏ hàng"]
    G2 --> C_SOC["social: Chiến lược tương tác đa nền tảng"]
    G2 --> C_VID["video: Kịch bản video ngắn (Reels/TikTok) & VSL"]
    G2 --> C_IMG["image: Định hướng visual & creative brief"]

    %% Nhóm 3: Acquisition
    G3 --> A_ADS["ads & ad-creative: Chạy & test ads Meta/Google/TikTok"]
    G3 --> A_SEO["ai-seo & seo-audit: SEO thế hệ mới kết hợp AI"]
    G3 --> A_PSEO["programmatic-seo & site-architecture: Scale trang tự động"]
    G3 --> A_LINK["link-building & schema: Backlink authority & Rich Snippets"]
    G3 --> A_ASO["aso: Tối ưu thứ hạng App Store"]
    G3 --> A_DIR["directory-submissions: Đăng ký sàn/danh mục"]
    G3 --> A_INF["influencer-marketing & co-marketing: KOC/KOL & liên minh"]
    G3 --> A_PR["public-relations & launch: Truyền thông báo chí & ra mắt"]
    G3 --> A_PROSP["prospecting: Săn tìm dữ liệu tiềm năng B2B"]

    %% Nhóm 4: CRO & Offers
    G4 --> O_CRO["cro & ab-testing: Tối ưu tỷ lệ chuyển đổi khoa học"]
    G4 --> O_OFFER["offers: Lời chào hàng không thể từ chối (Grand Slam)"]
    G4 --> O_LEAD["lead-magnets: Mồi câu hút lead chất lượng cao"]
    G4 --> O_SIGN["signup & onboarding: Trải nghiệm onboarding giảm ma sát"]
    G4 --> O_POP["popups & paywalls: Exit-intent & tối ưu thanh toán"]
    G4 --> O_PRICE["pricing: Chiến lược định giá & gói sản phẩm"]
    G4 --> O_TOOL["free-tools: Tạo công cụ miễn phí kéo traffic khủng"]

    %% Nhóm 5: Retention & RevOps
    G5 --> R_CHURN["churn-prevention: Giữ chân & chống rời bỏ"]
    G5 --> R_REF["referrals: Cơ chế lan truyền & giới thiệu nhận thưởng"]
    G5 --> R_COMM["community-marketing: Nuôi dưỡng cộng đồng fan hâm mộ"]
    G5 --> R_EVENT["events: Hội thảo/Webinar chốt sale"]
    G5 --> R_SALES["sales-enablement: Tài liệu bán hàng & xử lý từ chối"]
    G5 --> R_REVOPS["revops: Đồng bộ luồng vận hành Marketing - Sales - CS"]

    %% Nhóm 6: Analytics
    G6 --> M_ANALYT["analytics: Đọc dữ liệu chỉ số & dashboard"]
    G6 --> M_TRACK["conversion-tracking: Cài đặt tracking chuẩn xác"]
    G6 --> M_ATTR["attribution: Mô hình phân bổ nguồn doanh thu"]
```

---

## 🗂️ 3. MA TRẬN ĐỊNH TUYẾN THÔNG MINH (SMART INTENT ROUTING TABLE)

Khi nhận bài toán từ người dùng, Agent tra cứu bảng sau để xác định chính xác bộ **Sub-Skills** cần kích hoạt:

| Tình huống / Yêu cầu của người dùng | Bộ Sub-Skills kích hoạt | Đường dẫn Playbook trong Quản trị | Mục tiêu & Output mong muốn |
|:---|:---|:---|:---|
| **Lên chiến lược tăng trưởng, kế hoạch ra mắt mới** | `marketing-plan` + `product-marketing` + `launch` | `.agents/marketing-skills/skills/marketing-plan/SKILL.md`<br>`.agents/marketing-skills/skills/product-marketing/SKILL.md`<br>`.agents/marketing-skills/skills/launch/SKILL.md` | - Xác định ICP, định vị sản phẩm<br>- Lập lộ trình trước - trong - sau ra mắt<br>- Phân bổ ngân sách theo kênh |
| **Bí ý tưởng, muốn tìm góc tiếp cận mới, mổ xẻ case study** | `marketing-ideas` + `marketing-loops` + `reverse-engineer-marketing` | `.agents/marketing-skills/skills/marketing-ideas/SKILL.md`<br>`.agents/marketing-skills/skills/marketing-loops/SKILL.md`<br>`.agents/marketing-skills/skills/reverse-engineer-marketing/SKILL.md` | - Brainstorm danh sách ý tưởng khả thi<br>- Thiết kế vòng lặp tự sinh (Growth Loops)<br>- Bóc tách chiến thuật từ đối thủ lớn |
| **Viết trang bán hàng, Landing Page, Sales Page** | `copywriting` + `offers` + `marketing-psychology` + `cro` | `.agents/marketing-skills/skills/copywriting/SKILL.md`<br>`.agents/marketing-skills/skills/offers/SKILL.md`<br>`.agents/marketing-skills/skills/marketing-psychology/SKILL.md`<br>`.agents/marketing-skills/skills/cro/SKILL.md` | - Thiết kế Grand Slam Offer<br>- Viết Headline, Hook, Body, CTA<br>- Đòn bẩy tâm lý: Bằng chứng xã hội, khan hiếm |
| **Chạy quảng cáo (Meta Ads, Google Ads, TikTok)** | `ads` + `ad-creative` + `conversion-tracking` | `.agents/marketing-skills/skills/ads/SKILL.md`<br>`.agents/marketing-skills/skills/ad-creative/SKILL.md`<br>`.agents/marketing-skills/skills/conversion-tracking/SKILL.md` | - Cấu trúc chiến dịch (CBO/ABO)<br>- Kịch bản video/ảnh ad hooks<br>- Cài đặt pixel, CAPI đo lường |
| **Đẩy mạnh SEO tự nhiên & Traffic thụ động** | `ai-seo` + `seo-audit` + `programmatic-seo` + `link-building` | `.agents/marketing-skills/skills/ai-seo/SKILL.md`<br>`.agents/marketing-skills/skills/seo-audit/SKILL.md`<br>`.agents/marketing-skills/skills/programmatic-seo/SKILL.md`<br>`.agents/marketing-skills/skills/link-building/SKILL.md` | - Audit technical, On-page, Off-page<br>- Kiến trúc cụm chủ đề (Topic Clusters)<br>- Chiến lược scale hàng ngàn trang tự động |
| **Thu thập khách hàng tiềm năng (Lead Generation)** | `lead-magnets` + `popups` + `signup` + `cold-email` | `.agents/marketing-skills/skills/lead-magnets/SKILL.md`<br>`.agents/marketing-skills/skills/popups/SKILL.md`<br>`.agents/marketing-skills/skills/signup/SKILL.md`<br>`.agents/marketing-skills/skills/cold-email/SKILL.md` | - Xây dựng mồi câu giá trị cao<br>- Tối ưu form đăng ký không ma sát<br>- Kịch bản email outreach B2B |
| **Chăm sóc, giữ chân & tăng doanh thu khách hàng cũ (LTV)** | `emails` + `churn-prevention` + `referrals` + `pricing` | `.agents/marketing-skills/skills/emails/SKILL.md`<br>`.agents/marketing-skills/skills/churn-prevention/SKILL.md`<br>`.agents/marketing-skills/skills/referrals/SKILL.md`<br>`.agents/marketing-skills/skills/pricing/SKILL.md` | - Chuỗi email tự động nuôi dưỡng<br>- Cảnh báo rời bỏ & chiến dịch kéo lại<br>- Cơ chế thưởng giới thiệu bạn bè (Referral) |
| **Hỗ trợ đội ngũ Sales chốt hợp đồng B2B** | `sales-enablement` + `prospecting` + `events` + `revops` | `.agents/marketing-skills/skills/sales-enablement/SKILL.md`<br>`.agents/marketing-skills/skills/prospecting/SKILL.md`<br>`.agents/marketing-skills/skills/events/SKILL.md`<br>`.agents/marketing-skills/skills/revops/SKILL.md` | - Xây dựng Battlecards đối đầu đối thủ<br>- Xử lý mọi lời từ chối mua hàng<br>- Quy trình bàn giao MQL -> SQL chuẩn |
| **Đo lường hiệu quả & Báo cáo số liệu** | `analytics` + `attribution` + `conversion-tracking` | `.agents/marketing-skills/skills/analytics/SKILL.md`<br>`.agents/marketing-skills/skills/attribution/SKILL.md`<br>`.agents/marketing-skills/skills/conversion-tracking/SKILL.md` | - Thiết lập dashboard chỉ số then chốt (KPI)<br>- Báo cáo phân bổ nguồn doanh thu<br>- Tối ưu chỉ số CAC vs LTV |

---

## 🛠️ 4. QUY TRÌNH PHỐI HỢP THỰC THI 4 BƯỚC (EXECUTION PROTOCOL)

Khi được kích hoạt, Agent thực hiện theo đúng 4 bước chuẩn hóa:

```mermaid
flowchart LR
    STEP1["1. CHUẨN ĐOÁN (Diagnose)<br>• Phân tích vấn đề cốt lõi<br>• Xác định đối tượng & mục tiêu"] 
    --> STEP2["2. ĐỊNH TUYẾN (Route)<br>• Tra cứu Ma trận<br>• Chọn 2-4 sub-skills phù hợp"]
    --> STEP3["3. ĐỌC PLAYBOOK (Activate)<br>• Đọc SKILL.md trong quản trị<br>• Trích xuất framework & template"]
    --> STEP4["4. XUẤT GIẢI PHÁP (Deliver)<br>• Vẽ Mindmap hành động<br>• Trình bày gạch đầu dòng súc tích"]
```

### Bước 1: Chuẩn đoán bài toán (Diagnose)
- Phân tích input của người dùng: Đang gặp khó ở khâu nào? (Không có traffic, có traffic nhưng không có lead, có lead nhưng không chốt được, hay khách mua xong bỏ đi?).
- Xác định mục tiêu ưu tiên: Cần kết quả ngay lập tức (Quick win) hay xây dựng hệ thống dài hạn?

### Bước 2: Định tuyến kỹ năng (Route)
- Xác định từ 2 đến 4 sub-skills cốt lõi nhất cần phối hợp giải quyết bài toán.
- Tránh gọi dàn trải tất cả các kỹ năng; chỉ tập trung vào combo kỹ năng tạo ra tác động mạnh nhất.

### Bước 3: Đọc và áp dụng Playbook chuyên sâu (Activate Playbook)
- Đọc nội dung file `SKILL.md` tương ứng trong thư mục `.agents/marketing-skills/skills/<tên-skill>/SKILL.md`.
- Áp dụng chuẩn các framework, checklists, tiêu chuẩn copy và nguyên tắc không vi phạm "AI-tells" từ playbook gốc.

### Bước 4: Trả lời kết quả thực chiến (Deliver)
- **Mindmap trực quan**: Tóm tắt toàn bộ giải pháp thành sơ đồ Mermaid dễ hiểu.
- **Kế hoạch hành động gạch đầu dòng**: Phân công chi tiết từng việc cần làm, công cụ hỗ trợ và số liệu đo lường.
- **Tài liệu bàn giao**: Soạn thảo trực tiếp nội dung (bản copy, kịch bản, bảng tính hoặc cấu hình kỹ thuật) theo đúng chuẩn chuyên gia.

---

## 📌 5. DANH BẠ 53 SUB-SKILLS TRONG THƯ MỤC QUẢN TRỊ

Toàn bộ tài nguyên gốc, playbook và code connectors được lưu trữ tập trung tại:
`d:\AI_THUC_CHIEN\P-092\.agents\marketing-skills\`

```
.agents/marketing-skills/
├── skills/
│   ├── ab-testing/               # Thiết kế thử nghiệm A/B
│   ├── ad-creative/              # Sáng tạo nội dung quảng cáo
│   ├── ads/                      # Chiến lược phân phối quảng cáo
│   ├── ai-seo/                   # SEO thế hệ mới với AI
│   ├── analytics/                # Đo lường & phân tích chỉ số
│   ├── aso/                      # Tối ưu hóa App Store
│   ├── attribution/              # Phân bổ nguồn doanh thu
│   ├── churn-prevention/         # Chống rời bỏ & giữ chân khách hàng
│   ├── co-marketing/             # Liên minh tiếp thị đa thương hiệu
│   ├── cold-email/               # Kịch bản email outreach B2B
│   ├── community-marketing/      # Xây dựng & dẫn dắt cộng đồng
│   ├── competitor-profiling/     # Hồ sơ hóa đối thủ
│   ├── competitors/              # Phân tích cạnh tranh
│   ├── content-strategy/         # Chiến lược nội dung dài hạn
│   ├── conversion-tracking/      # Đo lường chuyển đổi kỹ thuật
│   ├── copy-editing/             # Biên tập & hoàn thiện copy
│   ├── copywriting/              # Viết bài chuyển đổi cao
│   ├── cro/                      # Tối ưu tỷ lệ chuyển đổi
│   ├── customer-research/        # Nghiên cứu khách hàng & JTBD
│   ├── directory-submissions/    # Đăng ký các trang danh bạ/sàn
│   ├── emails/                   # Chuỗi email tự động & newsletter
│   ├── events/                   # Tổ chức sự kiện & webinar
│   ├── free-tools/               # Chiến lược Engineering as Marketing
│   ├── image/                    # Định hướng thiết kế hình ảnh
│   ├── influencer-marketing/     # Tiếp thị qua người có tầm ảnh hưởng
│   ├── launch/                   # Kế hoạch tung sản phẩm mới
│   ├── lead-magnets/             # Xây dựng mồi câu khách hàng
│   ├── link-building/            # Xây dựng hệ thống backlink
│   ├── marketing-council/        # Tham vấn hội đồng cố vấn ảo
│   ├── marketing-ideas/          # Brainstorm ý tưởng tăng trưởng
│   ├── marketing-loops/          # Thiết kế vòng lặp tăng trưởng
│   ├── marketing-plan/           # Lập kế hoạch marketing toàn diện
│   ├── marketing-psychology/     # Đòn bẩy tâm lý người tiêu dùng
│   ├── offers/                   # Thiết kế Grand Slam Offer
│   ├── onboarding/               # Tối ưu trải nghiệm nhận diện giá trị
│   ├── paywalls/                 # Tối ưu rào cản thanh toán
│   ├── popups/                   # Cấu hình popup hút chuyển đổi
│   ├── pricing/                  # Chiến lược định giá sản phẩm
│   ├── product-marketing/        # Định vị & thông điệp sản phẩm
│   ├── programmatic-seo/         # Tự động hóa hàng ngàn trang SEO
│   ├── prospecting/              # Thu thập dữ liệu khách hàng mục tiêu
│   ├── public-relations/         # Quan hệ công chúng & báo chí
│   ├── referrals/                # Chương trình giới thiệu nhận quà
│   ├── reverse-engineer-marketing/# Giải mã chiến dịch thành công
│   ├── revops/                   # Vận hành tăng trưởng doanh thu
│   ├── sales-enablement/         # Hỗ trợ tài liệu cho đội Sales
│   ├── schema/                   # Cấu trúc dữ liệu Schema.org
│   ├── seo-audit/                # Kiểm toán kỹ thuật website
│   ├── signup/                   # Tối ưu form và luồng đăng ký
│   ├── site-architecture/        # Kiến trúc cấu trúc trang web
│   ├── sms/                      # Tiếp thị qua tin nhắn
│   ├── social/                   # Tăng trưởng kênh mạng xã hội
│   └── video/                    # Kịch bản video chuyển đổi
├── tools/                        # 38 bộ API Connectors chuẩn
└── docs/                         # Hướng dẫn và tài liệu kiến trúc
```
