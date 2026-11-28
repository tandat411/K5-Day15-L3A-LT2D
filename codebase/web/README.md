# VinUni Schedule — lịch học, lịch dạy, mentor duty, workshop, office hour (PWA)

Web app cài được lên màn hình chính (PWA). Mỗi người chỉ thấy lịch liên quan tới mình.

**Stack:**
- Next.js 16.4 (App Router), React 19, TypeScript strict, Tailwind 4, shadcn/ui
- PostgreSQL 19 + Drizzle
- Better Auth
- pg-boss (job nền trong PostgreSQL)
- Lưu file qua S3 API (RustFS khi chạy local)

**Tài liệu thiết kế** nằm trong [`docs/`](docs):

| File | Nội dung |
|---|---|
| [01 PRD + sitemap + lựa chọn công nghệ](docs/01-prd-ia.md) | Yêu cầu, sơ đồ trang, vì sao chọn từng công nghệ |
| [02 Data model + ma trận quyền](docs/02-data-model-permissions.md) | Bảng dữ liệu, ai được làm gì |
| [03 API / Server Actions](docs/03-api-server-actions.md) | Các action, input, quyền cần có |
| [04 Màn hình + wireframe + checklist QA](docs/04-screens-wireframes.md) | 15 màn hình, cách kiểm từng màn |
| [05 Milestone, test plan, deploy, rủi ro](docs/05-milestones-test-plan.md) | Tiến độ, cách kiểm, cách triển khai, rủi ro bảo mật |

> **Trạng thái:** đã làm đủ **M0–M6** của MVP:
> - đăng nhập, vai trò, người dùng, audit log;
> - lịch ngày / tuần / tháng có lọc theo loại, khoá học, phòng, người;
> - sự kiện, workshop (ảnh, đăng ký có giới hạn chỗ và hàng chờ), ảnh khoá học và mentor;
> - import CSV có xem trước, file lỗi, chống trùng, chạy nền;
> - đồng bộ Outlook / Google / Discord;
> - thông báo đẩy FCM có tuỳ chọn và job nhắc lịch;
> - PWA.
>
> **Tích hợp và FCM cần key thật** (mục "Cấu hình tích hợp & thông báo" bên dưới). Khi chưa có key, các trang tương ứng hiện "chưa cấu hình" thay vì báo lỗi.
>
> **Liên quan hackathon:** app nằm trong `codebase/web/` và **không đụng** `codebase/*.py`. Bản chạy thử hackathon (`python run.py`) vẫn là luồng AI riêng, như mô tả trong `spec.md` ở repo gốc.

---

## Luồng 1 · Thành viên kỹ thuật: dùng Docker

```bash
cd codebase/web
cp .env.example .env                       # Windows: copy .env.example .env
docker compose up -d                        # web (hot reload) + worker + db + storage + mailpit + adminer
docker compose exec web npm install         # chỉ cần khi package.json đổi
docker compose exec web npm run db:migrate
docker compose exec web npm run db:seed
```

| Dịch vụ | Địa chỉ |
|---|---|
| Web app | http://localhost:3000 |
| PostgreSQL | `localhost:5433` (cổng 5433 để không đụng PostgreSQL có sẵn trên máy), user / pass trong `.env` |
| Storage console (RustFS, thay MinIO) | http://localhost:9001/rustfs/console/ · S3 API: http://localhost:9000 |
| Mailpit (hộp thư giả) | http://localhost:8025 |
| Adminer (xem database) | http://localhost:8081 · server `db` |

**Tài khoản seed:**
- `admin@demo.local` / giá trị `SEED_ADMIN_PASSWORD` trong `.env`.
- `student@demo.local`, `lecturer@…`, `mentor@…`, `lab_coach@…`, `staff@…` / giá trị `SEED_DEMO_PASSWORD`.

**Ghi chú:**
- `docker-compose.override.yml` được nạp tự động. Nó chạy bản **dev** (hot reload, thư mục code được mount vào container) và thêm Mailpit, Adminer.
- Muốn chạy giống **production** thì bỏ file override: `docker compose -f docker-compose.yml up -d --build`.
- **Reset sạch**, xoá cả dữ liệu: `docker compose down -v`.
- **Đổi cổng** khi bị trùng: sửa `WEB_PORT`, `DB_PORT`, `STORAGE_API_PORT`, `STORAGE_CONSOLE_PORT`… trong `.env`.
- **Vì sao không có MinIO:** image `minio/minio` trên Docker Hub không còn (trả 404, kiểm 27/11/2026). Dùng RustFS (API tương thích S3). Ở production dùng Cloudflare R2 hoặc AWS S3.
- **Vì sao không có Redis:** hàng đợi dùng pg-boss, nằm ngay trong PostgreSQL.

## Luồng 2 · Thành viên không chuyên: chạy không cần Docker

### Nếu bạn không muốn cài Docker

| Bước | Làm gì | Gõ lệnh / thao tác |
|---|---|---|
| 1 | Cài **Node.js LTS** (bản 22 trở lên) | Tải ở nodejs.org, bấm Next đến hết. Kiểm: `node -v` |
| 2 | Có một **database PostgreSQL**, chọn một trong hai | **Cách dễ nhất:** tạo database miễn phí ở **Neon** hoặc **Supabase**, chép "connection string" · **Hoặc** cài PostgreSQL từ postgresql.org (cổng mặc định 5432) |
| 3 | Mở thư mục dự án trong Terminal | `cd codebase/web` |
| 4 | Tạo file cấu hình | `cp .env.example .env` (Windows: `copy .env.example .env`) |
| 5 | Mở `.env`, sửa `DATABASE_URL` | Dán connection string ở bước 2. Cài trên máy thì dạng `postgres://postgres:MẬT_KHẨU@localhost:5432/vinuni_schedule` |
| 6 | Tạo khoá bí mật | `npm run secret`, rồi chép kết quả vào `BETTER_AUTH_SECRET=` trong `.env` |
| 7 | Cài thư viện | `npm install` |
| 8 | Tạo bảng | `npm run db:migrate` |
| 9 | Nạp dữ liệu mẫu | `npm run db:seed` |
| 10 | Chạy | `npm run dev`, rồi mở http://localhost:3000 |

Ảnh được lưu vào thư mục `./uploads`, vì `.env` mặc định đặt `STORAGE_DRIVER=local`. Có tài khoản R2 hoặc S3 thì đổi thành `s3` và điền các biến `S3_*`.

### Lỗi hay gặp

| Thông báo | Cách xử lý |
|---|---|
| `Biến môi trường không hợp lệ … DATABASE_URL` | Chưa tạo `.env` (bước 4) hoặc `DATABASE_URL` sai định dạng |
| `BETTER_AUTH_SECRET phải dài ≥ 32 ký tự` | Làm lại bước 6 |
| `ECONNREFUSED 127.0.0.1:5432` (hoặc 5433) | PostgreSQL chưa chạy, hoặc sai cổng trong `DATABASE_URL` |
| `password authentication failed` | Sai user hoặc mật khẩu trong `DATABASE_URL` |
| `database "vinuni_schedule" does not exist` | Tạo database trước: `createdb vinuni_schedule` (hoặc tạo trong pgAdmin, Neon) |
| `Role chưa có trong bảng roles` | Chạy `npm run db:migrate` trước, rồi mới `npm run db:seed` |
| `Port 3000 is in use` | Tắt app đang chiếm cổng, hoặc chạy `npm run dev -- -p 3001` |
| Vitest báo `Cannot read properties of undefined (reading 'config')` trên Windows | Mở terminal ở ổ đĩa **viết hoa** (`D:\…`, không phải `d:\…`). Lỗi do chênh chữ hoa / thường ở ký tự ổ đĩa |
| Đăng nhập báo "Thử quá nhiều lần" | Đợi 1 phút (giới hạn 30 lần / 60 giây) |

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm run dev` / `build` / `start` | Chạy dev / build production / chạy bản build |
| `npm run check` | lint + typecheck + test |
| `npm run test:integration` | Kiểm tích hợp trên PostgreSQL thật: CSV, đăng ký đồng thời, nhắc lịch không trùng. Cần chạy migrate + seed trước; tự dọn dữ liệu sau khi chạy |
| `npm run lint` · `typecheck` · `test` | Kiểm từng phần |
| `npm run db:generate` | Sinh migration SQL sau khi sửa `src/db/schema.ts` |
| `npm run db:migrate` · `db:seed` · `db:studio` | Áp migration · nạp dữ liệu mẫu (idempotent) · xem database |
| `npm run worker` | Chạy job nền (pg-boss) |
| `npm run secret` | Sinh chuỗi bí mật ngẫu nhiên |

## Cấu hình tích hợp & thông báo (khi có key)

Điền vào `.env` (Docker: khởi động lại `web` và `worker`). Mọi lệnh gọi API ngoài chạy ở server hoặc worker; token được mã hoá trong database.

| Tính năng | Biến | Lấy ở đâu |
|---|---|---|
| Mã hoá token | `INTEGRATION_TOKEN_KEY` | `npm run secret` |
| Outlook | `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID` | Azure Portal → App registrations. Redirect URI: `<BETTER_AUTH_URL>/api/integrations/microsoft/callback`. Quyền ủy quyền: `User.Read`, `Calendars.Read`, `offline_access` |
| Google Calendar | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google Cloud Console → OAuth client (Web). Redirect URI: `<BETTER_AUTH_URL>/api/integrations/google/callback`. Bật Google Calendar API |
| Discord | `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID` | Discord Developer Portal → Bot. Mời bot vào server với quyền xem sự kiện (View Channels). Bot chỉ đọc scheduled events |
| Thông báo đẩy (server) | `FIREBASE_SERVICE_ACCOUNT_JSON` | Firebase → Project settings → Service accounts → Generate key. Dán **cả JSON trên một dòng** |
| Thông báo đẩy (trình duyệt) | `NEXT_PUBLIC_FIREBASE_API_KEY`, `…_PROJECT_ID`, `…_MESSAGING_SENDER_ID`, `…_APP_ID`, `…_VAPID_KEY` | Firebase → Project settings → General (Web app) và Cloud Messaging → Web Push certificates. Đây là cấu hình công khai; được **gắn vào bundle lúc build**, nên đổi giá trị thì phải build lại |

**Đồng bộ:**
- Tự chạy mỗi 30 phút khi worker đang chạy, hoặc bấm "Đồng bộ ngay" ở `/admin/integrations`.
- Sự kiện kéo về chỉ xem được trong app; muốn sửa thì sửa ở nguồn.
- Mặc định chỉ người kết nối và admin/staff thấy, để không lỡ công khai lịch riêng. Admin đổi được ở thẻ tích hợp.

**Nhắc lịch:**
- Worker chạy mỗi 5 phút.
- Người dùng tự bật trên từng thiết bị ở `/profile`.
- Tối đa 10 thông báo / người / giờ; mỗi (người, sự kiện, mốc nhắc) chỉ gửi một lần.

### Phân công ca, Bảng tin & nhắc việc

- **Admin lên kế hoạch:** tạo workshop, office hour, mentor duty bằng form, Nhập CSV / Excel, hoặc Ảnh & file. Gán người phụ trách, hoặc điền "Mở đăng ký ca" để coach, lab coach, mentor tự đăng ký.
- **Người được giao** (`/viec`, "Việc của tôi"):
  - Nhận ca, hoặc báo bận kèm lý do.
  - Đăng ký ca trống; huỷ được khi còn trên 24 giờ.
  - Admin đổi giờ ca thì người đã nhận phải xác nhận lại.
- **Admin theo dõi** ở `/admin/shifts`: ca chưa có người, có người báo bận, chưa xác nhận khi còn dưới 24 giờ, còn chỗ trống.
- **Bảng tin** (`/admin/notices`):
  - Gửi tin tới đúng nhóm theo khoá, level, lớp, vai trò, và chỉ hiện trong khoảng ngày đã đặt.
  - Loại "Nhắc đăng ký" kèm link form ở hệ thống khác. Người dùng tự bấm "Tôi đã đăng ký xong" để ngừng bị nhắc.
- **Nhắc tự động** (worker, 5 phút một lần):
  - Báo khi tin mới hiện.
  - Nhắc trước hạn 3 ngày và 1 ngày; tin quan trọng thêm mốc 3 giờ và báo admin danh sách người chưa xong.
  - Mọi thông báo đẩy đi qua `notification_outbox`: chống gửi trùng, giờ yên lặng 23:00–07:00, gộp nhiều tin thành một.

### Logo & biểu tượng app

`public/brand/logo-vinuni.png` là nguồn duy nhất. Chạy `npm run brand:icons` để tạo lại favicon, apple-touch-icon, icon 192/512/maskable và ảnh chia sẻ link (dùng phần chữ V cho biểu tượng vuông). Mỗi lần đổi icon thì tăng tên cache trong `public/sw.js`. Máy đã cài app ra màn hình chính phải cài lại mới thấy biểu tượng mới.

### Trợ lý "Hỏi lịch" (AI)

| Biến | Ý nghĩa |
|---|---|
| `MODEL_PROVIDER` | `gemini` (dùng cho nhóm), `openai`, `anthropic`, hoặc `fake` (mặc định: không gọi AI) |
| `MODEL_NAME` | Tên model mặc định, VD `gemini-3.5-flash-lite` (đổi được ở `/admin/ai`) |
| `MODEL_API_KEY` | Key lấy ở Google AI Studio. Chỉ nằm ở server, không bao giờ gửi xuống trình duyệt |
| `ASSISTANT_DAILY_LIMIT` | Số câu hỏi / ngày của học viên khi admin chưa lưu **Cài đặt AI** (mặc định 20). Sau đó giới hạn theo vai trò, model, bật/tắt tính năng và ngân sách token tháng chỉnh ở `/admin/ai` (key vẫn chỉ ở `.env`) |
| `PRECLASS_WEBHOOK_SECRET` | Mã bí mật (≥ 16 ký tự) của cổng nhận bài học trước `POST /api/integrations/preclass/webhook` (Preclass → Make / Zapier / Apps Script). Trống = cổng tắt. Cách gửi và JSON mẫu: trang `/admin/lessons` |

- **Luồng 7 bước** giống bản chạy thử `codebase/agent.py`: chỉ bước 5 gọi AI; đọc ngày, lấy lịch, phát hiện lệch nguồn và kiểm câu trả lời đều là code (`src/lib/assistant/`).
- **Chưa có key:** trợ lý vẫn chạy, trả lời theo thời khoá biểu và ghi rõ "chưa đọc nội dung thông báo".
- **Dữ liệu cho AI:** admin dán thông báo ở `/admin/announcements`. AI chỉ nhận lịch và thông báo của đúng người hỏi.
- **Quyền:** chỉ admin hỏi được lịch của người khác (theo email hoặc MSSV).
- **Lệch nguồn:** tạo bản nháp ở `/admin/assistant`; học viên chỉ nhận thông tin sau khi admin xác nhận.
- **Chi phí:** mỗi câu hỏi ghi số token (lấy từ API) vào bảng `assistant_requests`, không lưu nội dung câu hỏi. Xem tổng ở `/admin/assistant`.

## Cấu trúc

```
codebase/web/
├─ docs/                     thiết kế (PRD, data model, API, màn hình, milestone)
├─ drizzle/                  migration SQL (0000_init, 0001_integrations_notifications) — commit vào git
├─ docs/csv-samples/        file CSV mẫu: hợp lệ, có lỗi, mentor duty
├─ public/                   icons PWA, sw.js (service worker)
├─ worker/index.ts           job nền: csv-import · calendar-sync (30 phút) · notification-reminder (5 phút)
├─ scripts/integration-check.ts   kiểm tích hợp trên DB thật
├─ src/
│  ├─ proxy.ts               kiểm tra nhanh cookie phiên (Next 16 gọi middleware là "proxy")
│  ├─ db/                    schema.ts · index.ts · migrate.ts · seed.ts
│  ├─ lib/                   env · auth · session (DAL) · permissions · events · workshops · registration(-db) · files · storage
│  │                         csv-import(-run) · integrations/{providers,sync} · crypto · notifications · reminders · push · queue
│  │                         (*.test.ts: Vitest)
│  ├─ components/            ui/ (shadcn) · app-nav · install-prompt · …
│  └─ app/
│     ├─ (app)/              dashboard · calendar (+events/[id], new, edit) · workshops · duties · office-hours · profile
│     │                      admin/{users, import, media, integrations, notifications}
│     ├─ login · offline · forbidden · manifest.ts
│     └─ api/{auth, health, events, files/[id], integrations/[provider]/{connect,callback}}
├─ Dockerfile                các stage: dev · worker · runner (không chạy bằng root)
├─ docker-compose.yml        web · worker · db (PostgreSQL 19) · storage (RustFS)
└─ docker-compose.override.yml   bản dev: hot reload + mailpit + adminer
```

## Kết quả kiểm (28/11/2026)

- **lint, typecheck:** sạch.
- **Vitest:** 73/73 (phân quyền, giờ Việt Nam, schema, CSV, workshop, mã hoá token, mapper Outlook / Google / Discord, kế hoạch đồng bộ, thử lại, nhắc lịch).
- **`npm run test:integration`:** 11/11 trên PostgreSQL 19 thật:
  - CSV: nhập một phần; nhập lại không tạo trùng; file lỗi có lý do và chặn công thức.
  - Đăng ký: 5 người tranh 2 chỗ → đúng 2 người được, 3 người vào hàng chờ; huỷ thì người đầu hàng chờ được lên.
  - Nhắc lịch: không gửi trùng.
- **`next build`:** 30 route.
- **HTTP theo vai trò:** student bị chặn ở 5 trang quản trị và trang tạo workshop; luồng OAuth chặn student và từ chối `state` giả; API file trả 401 / 404 đúng chỗ; lọc lịch theo người bị bỏ qua khi student gọi.
- **Worker:** khởi động được, có 2 lịch chạy định kỳ.
- **Chưa kiểm được** (cần key thật hoặc trình duyệt): đăng nhập OAuth thật với Microsoft / Google, đọc sự kiện Discord thật, nhận thông báo đẩy thật, giao diện hiển thị bằng mắt.

Chi tiết và kế hoạch test các milestone sau: [docs/05-milestones-test-plan.md](docs/05-milestones-test-plan.md).
