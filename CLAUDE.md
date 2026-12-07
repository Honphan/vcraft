# vCraft

Bài tập lớn INT3306 (Phát triển ứng dụng web): triển lãm số cho **làng tranh dân gian Đông Hồ**. Chức năng gồm hồ sơ xưởng, trưng bày tác phẩm, nhật ký sản xuất và truy xuất nguồn gốc bằng QR, bản đồ làng, yêu cầu báo giá (RFQ) và điều phối đơn sỉ cho nhiều xưởng.

Đề bài và ERD nằm trong `docs/`. Hướng dẫn chi tiết và quy ước nằm trong `README.md`.

## Vai trò người dùng

- **Nghệ nhân** (`ARTISAN`): quản lý xưởng, tác phẩm, lô sản xuất, nhận lời mời và chào giá.
- **Khách mua** (`BUYER`): xem triển lãm, tạo RFQ, chọn báo giá.
- **Ban quản lý** (`ADMIN`): duyệt xưởng, quản lý tài khoản, đăng tin cộng đồng.

## Công nghệ

| Phần | Công nghệ |
|---|---|
| Backend | NestJS 12 (ESM), Prisma 7 + `@prisma/adapter-pg`, PostgreSQL 16, passport-jwt, class-validator, Swagger, multer + sharp, qrcode |
| Frontend | React 19 + Vite, React Router, TanStack Query, Zustand, Axios, react-hook-form + zod, Tailwind CSS 4 + shadcn/ui, Leaflet |
| Chung | TypeScript, Vitest, oxlint, Docker Compose (DB khi dev), Node.js 24 |

## Cấu trúc

```
vcraft/
├─ docker-compose.yml   PostgreSQL 16 cho môi trường dev
├─ docs/                đề bài, ERD
├─ backend/             API NestJS, prefix /api, Swagger ở /api/docs
│  ├─ prisma/           schema.prisma (16 bảng), migrations/, seed.ts
│  └─ src/
│     ├─ config/        đọc và validate .env
│     ├─ common/        decorators, guards, filters, dto, utils dùng chung
│     ├─ storage/       lưu và xử lý ảnh
│     └─ modules/       auth, users, workshops, artworks, production-batches,
│                       rfqs, bids, allocations, news
└─ frontend/src/
   ├─ app/              router, providers
   ├─ layouts/          PublicLayout, DashboardLayout
   ├─ lib/              api-client, query-client, format
   ├─ stores/           zustand (phiên đăng nhập)
   ├─ types/            enums, kiểu dữ liệu API
   ├─ components/       ui (shadcn) và common
   └─ features/         mỗi tính năng một folder, tương ứng với backend/src/modules
```

## Chạy dự án

Chạy toàn bộ bằng Docker, giống production (http://localhost:8080): `docker compose -f docker-compose.app.yml up -d --build`. File này dùng `backend/Dockerfile`, `frontend/Dockerfile` và `frontend/nginx.conf`. Nginx phục vụ frontend và chuyển `/api`, `/uploads` sang backend.

Chạy để code (hot reload):

```bash
docker compose up -d                      # Postgres

cd backend                                # http://localhost:3000/api
cp .env.example .env
npm install                               # tự chạy prisma generate
npx prisma migrate dev
npm run prisma:seed
npm run start:dev

cd ../frontend                            # http://localhost:5173
npm install
npm run dev
```

Tài khoản mẫu (mật khẩu `Vcraft@123`): `admin@vcraft.vn`, `nghenhan1@vcraft.vn`, `nghenhan2@vcraft.vn`, `buyer@vcraft.vn`.

## Lệnh hay dùng

| | Backend | Frontend |
|---|---|---|
| Dev | `npm run start:dev` | `npm run dev` |
| Build | `npm run build` | `npm run build` |
| Test | `npm test` · `npm run test:e2e` (cần DB) | `npm test` |
| Lint | `npm run lint` | `npm run lint` |
| Format | `npm run format` | |
| DB | `npm run prisma:migrate` · `npm run prisma:seed` · `npm run db:studio` | |

## Tình trạng

Khung đã chạy được end-to-end. Các luồng nghiệp vụ còn dang dở được đánh dấu `TODO` trong code và liệt kê trong mục "Việc còn lại" của `README.md`.
