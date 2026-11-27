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

> **Trạng thái:** đã xong **Milestone 0** (khung dự án, Docker, PWA) và **Milestone 1** (đăng nhập, vai trò, quản lý người dùng, audit log). Các màn hình lịch, workshop, CSV, tích hợp và thông báo mới là **placeholder "future work"**, nhưng đã có kiểm quyền thật.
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
| `npm run lint` · `typecheck` · `test` | Kiểm từng phần |
| `npm run db:generate` | Sinh migration SQL sau khi sửa `src/db/schema.ts` |
| `npm run db:migrate` · `db:seed` · `db:studio` | Áp migration · nạp dữ liệu mẫu (idempotent) · xem database |
| `npm run worker` | Chạy job nền (pg-boss) |
| `npm run secret` | Sinh chuỗi bí mật ngẫu nhiên |

## Cấu trúc

```
codebase/web/
├─ docs/                     thiết kế (PRD, data model, API, màn hình, milestone)
├─ drizzle/                  migration SQL đã sinh — commit vào git
├─ public/                   icons PWA, sw.js (service worker)
├─ worker/index.ts           job nền: csv-import, calendar-sync, notification-reminder
├─ src/
│  ├─ proxy.ts               kiểm tra nhanh cookie phiên (Next 16 gọi middleware là "proxy")
│  ├─ db/                    schema.ts · index.ts · migrate.ts · seed.ts
│  ├─ lib/                   env · auth · session (DAL) · permissions (+test) · audit · users · storage
│  ├─ components/            ui/ (shadcn) · app-nav · install-prompt · …
│  └─ app/
│     ├─ (app)/              các trang cần đăng nhập: dashboard, calendar, workshops, profile, admin/*
│     ├─ login · offline · forbidden · manifest.ts
│     └─ api/auth/[...all] · api/health
├─ Dockerfile                các stage: dev · worker · runner (không chạy bằng root)
├─ docker-compose.yml        web · worker · db (PostgreSQL 19) · storage (RustFS)
└─ docker-compose.override.yml   bản dev: hot reload + mailpit + adminer
```

## Kết quả kiểm (27/11/2026)

- **lint, typecheck:** sạch.
- **Vitest:** 11/11.
- **`next build`:** 16 route.
- **migrate + seed** (chạy 2 lần, không tạo trùng).
- **15 bước HTTP trên bản build production:** đăng nhập, sai mật khẩu, chặn đăng ký công khai, admin vào được trang admin, student bị chuyển sang /forbidden, chặn open-redirect, manifest, service worker, /offline, header bảo mật, đăng xuất, có audit log.
- **`docker compose -f docker-compose.yml up -d --build`:**
  - web, db, storage đều `healthy`; worker nhận 3 hàng đợi;
  - container web và worker chạy bằng user `node` (uid 1000);
  - đăng nhập qua container trả 200;
  - image web nặng 333 MB.

Chi tiết và kế hoạch test các milestone sau: [docs/05-milestones-test-plan.md](docs/05-milestones-test-plan.md).
