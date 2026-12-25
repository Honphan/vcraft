# vCraft

Bài tập lớn INT3306 (Phát triển ứng dụng web): triển lãm số cho **làng tranh dân gian Đông Hồ**. Chức năng gồm hồ sơ xưởng, trưng bày tác phẩm, nhật ký sản xuất và truy xuất nguồn gốc bằng QR, bản đồ làng, yêu cầu báo giá (RFQ) và điều phối đơn sỉ cho nhiều xưởng.

Cách chạy nằm trong `README.md`. Tài liệu chi tiết nằm trong `docs/`, bắt đầu từ `docs/README.md`.

## Vai trò người dùng

- **Nghệ nhân** (`ARTISAN`): quản lý xưởng, tác phẩm, lô sản xuất, xử lý đơn lẻ, nhận lời mời và chào giá.
- **Khách mua** (`BUYER`): xem triển lãm, mua lẻ, tạo RFQ, chọn và phân bổ báo giá.
- **Ban quản lý** (`ADMIN`): duyệt xưởng và chứng nhận, quản lý tài khoản, điều phối RFQ, hoàn tiền, đăng tin cộng đồng.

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
├─ docs/                tài liệu, đề bài, openapi.yaml
├─ backend/             API NestJS, prefix /api, Swagger ở /api/docs
│  ├─ prisma/           schema.prisma (18 bảng), migrations/, seed.ts
│  └─ src/
│     ├─ config/        đọc và validate .env
│     ├─ common/        decorators, guards, filters, dto, utils dùng chung
│     ├─ storage/       lưu và xử lý ảnh
│     └─ modules/       auth, users, workshops, artworks, production-batches,
│                       rfqs, bids, allocations, orders, news
└─ frontend/src/
   ├─ app/              router, providers
   ├─ layouts/          PublicLayout, DashboardLayout
   ├─ lib/              api-client, query-client, format
   ├─ stores/           zustand (phiên đăng nhập, giỏ hàng)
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

Tài khoản mẫu (mật khẩu `Vcraft@123`): `admin@vcraft.vn`, `nghenhan1@vcraft.vn` đến `nghenhan4@vcraft.vn`, `buyer@vcraft.vn`.

## Lệnh hay dùng

| | Backend | Frontend |
|---|---|---|
| Dev | `npm run start:dev` | `npm run dev` |
| Build | `npm run build` | `npm run build` |
| Test | `npm test` · `npm run test:e2e` (cần `TEST_DATABASE_URL`, xem `docs/08-kiem-thu.md`) | `npm test` |
| Lint | `npm run lint` | `npm run lint` |
| Format | `npm run format` | |
| DB | `npm run prisma:migrate` · `npm run prisma:seed` · `npm run db:studio` | |

## Khi sửa code

- Đổi API: chạy `npm run openapi` trong `backend/` để cập nhật `docs/openapi.yaml` và `docs/04-api.md`.
- Đổi bảng: tạo migration mới, không sửa migration cũ, không dùng `prisma db push`. Cập nhật `docs/03-co-so-du-lieu.md`.
- API mới: dùng `@Roles` hoặc `@Public`, và service phải lọc theo chủ sở hữu. Xem `docs/05-bao-mat.md`.
- Đổi luồng đơn hàng hoặc RFQ: giữ transaction và khóa bản ghi như `docs/06-don-hang-bao-gia.md`.

## Tình trạng

Các chức năng trong đề bài đã hoàn thành. Những phần chủ động chưa làm nằm ở cuối `docs/01-nghiep-vu.md`.
