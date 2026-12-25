# vCraft: Tinh hoa làng nghề, muôn phương lan toả

Bài tập lớn INT3306, Phát triển ứng dụng web. Đây là triển lãm số cho **làng tranh dân gian Đông Hồ**: hồ sơ xưởng, trưng bày tác phẩm, nhật ký sản xuất và truy xuất bằng QR, bản đồ làng, yêu cầu báo giá và điều phối đơn sỉ.

Đề bài nằm trong `docs/`. Thiết kế dữ liệu hiện tại có **16 bảng**: [schema Prisma](backend/prisma/schema.prisma), [ERD nguồn](docs/database/ERD-v1.drawio) và [thiết kế database](docs/database/DB_DESIGN.md). Hai bảng `orders`, `order_items` chuẩn bị cho mua trực tiếp; API Orders chưa được triển khai.

Hồ sơ D1–D7 nằm tại [docs/README.md](docs/README.md), gồm nghiệp vụ, RBAC/IDOR, ERD, API contract, chính sách upload/locking D6 và [biên bản ERD/API D7](docs/database/FREEZE_D7.md). [Mô tả PR](docs/PR_DESCRIPTION.md) đã được chuẩn bị; xác nhận review nhóm và triển khai runtime được theo dõi riêng.

| Phần | Công nghệ |
|---|---|
| Backend | NestJS 12 (ESM), Prisma 7 + `@prisma/adapter-pg`, PostgreSQL 16, passport-jwt, bcrypt, class-validator, Swagger, multer + sharp, qrcode |
| Frontend | React 19 + Vite, React Router, TanStack Query, Zustand, Axios, react-hook-form + zod, Tailwind CSS 4 + shadcn/ui, Leaflet |
| Chung | TypeScript, Vitest, Docker Compose (DB khi dev), Node.js 24 |

## Chạy nhanh bằng Docker (không cần cài Node, không cần .env)

Chỉ cần Docker. Một lệnh dựng toàn bộ: Postgres, migrate + dữ liệu mẫu, backend, frontend.

```bash
docker compose -f docker-compose.app.yml up -d --build
```

Mở http://localhost:8080 (Swagger: http://localhost:8080/api/docs, thử truy xuất: http://localhost:8080/trace/DH-2026-001).

| Việc | Lệnh |
|---|---|
| Xem log | `docker compose -f docker-compose.app.yml logs -f api` |
| Dừng | `docker compose -f docker-compose.app.yml down` |
| Xoá sạch DB và ảnh, chạy lại từ đầu | `docker compose -f docker-compose.app.yml down -v` |
| Cập nhật sau khi pull code mới | chạy lại lệnh `up -d --build` |

Bản này chạy giống production (build sẵn, không hot reload), DB và ảnh tách riêng khỏi DB dev ở cổng 5432. Khi code thì dùng cách bên dưới.

**Deploy lên server:** tạo file `.env` cạnh `docker-compose.app.yml` để ghi đè mặc định, rồi chạy lệnh trên:

```bash
APP_PORT=80
APP_URL=https://ten-mien-cua-ban.vn      # dùng cho link ảnh, mã QR, CORS
POSTGRES_PASSWORD=<mật khẩu mạnh>
JWT_ACCESS_SECRET=<chuỗi ngẫu nhiên ≥ 32 ký tự>
JWT_REFRESH_SECRET=<chuỗi ngẫu nhiên khác ≥ 32 ký tự>
```

## Chạy dự án để code (hot reload)

```bash
# 1. Database
docker compose up -d

# 2. Backend  → http://localhost:3000/api  (Swagger: /api/docs)
cd backend
cp .env.example .env
npm install                         # tự chạy prisma generate
npx prisma migrate dev              # áp dụng migration, schema hiện có 16 bảng
npm run prisma:seed                 # dữ liệu mẫu
npm run start:dev

# 3. Frontend → http://localhost:5173
cd ../frontend
npm install
npm run dev
```

Tài khoản mẫu (mật khẩu `Vcraft@123`): `admin@vcraft.vn`, `nghenhan1@vcraft.vn`, `nghenhan2@vcraft.vn`, `buyer@vcraft.vn`.
Thử truy xuất: http://localhost:5173/trace/DH-2026-001

## Cấu trúc

```
vcraft/
├─ docker-compose.yml        PostgreSQL 16
├─ docs/                     Đề bài, ERD
├─ backend/
│  ├─ prisma/                schema.prisma (16 bảng theo ERD), migrations/, seed.ts
│  ├─ uploads/               ảnh do LocalStorageProvider lưu (gitignored)
│  ├─ test/                  e2e
│  └─ src/
│     ├─ main.ts             /api, ValidationPipe, Swagger, static /uploads
│     ├─ app.module.ts       guard JWT + Roles toàn cục
│     ├─ config/             đọc & validate .env
│     ├─ prisma/             PrismaService (global)
│     ├─ common/             decorators (@Public, @Roles, @CurrentUser), guards, filters, dto, utils
│     ├─ storage/            StorageProvider, xử lý ảnh bằng sharp, cấu hình multer
│     └─ modules/
│        ├─ auth/            đăng ký, đăng nhập, refresh token (auth_sessions)
│        ├─ users/           admin quản lý tài khoản
│        ├─ workshops/       hồ sơ xưởng, ảnh, ghim bản đồ, admin duyệt
│        ├─ artworks/        tác phẩm + ảnh
│        ├─ production-batches/  lô, công đoạn, ảnh minh chứng, QR, trang truy xuất công khai
│        ├─ rfqs/            yêu cầu báo giá + state machine
│        ├─ bids/            xưởng chào giá
│        ├─ allocations/     phân bổ đơn cho nhiều xưởng
│        └─ news/            tin cộng đồng
└─ frontend/src/
   ├─ app/                   router (lazy theo trang, phân quyền), providers
   ├─ layouts/               PublicLayout, DashboardLayout (nghệ nhân / khách / BQL)
   ├─ routes/                RequireRole
   ├─ lib/                   api-client (axios + JWT + tự refresh khi 401), query-client, format
   ├─ stores/                auth.store (zustand)
   ├─ types/                 enums (đồng bộ với Prisma), kiểu dữ liệu API
   ├─ components/ui|common   shadcn/ui + component dùng chung
   └─ features/<tính năng>/  api.ts · hooks.ts (react-query) · schemas.ts (zod) · components/ · pages/
```

## Quy ước

- **Mỗi tính năng có một folder** ở cả hai phía: `backend/src/modules/<x>` ↔ `frontend/src/features/<x>`.
- **Backend là ESM**: import tương đối phải có đuôi `.js`. Enum và model lấy từ `src/generated/prisma/*.js`.
- **Phân quyền**: mọi route mặc định cần JWT. Route công khai gắn `@Public()`, route theo vai trò gắn `@Roles(UserRole.X)`. Frontend có `RequireRole`, nhưng đó chỉ là lớp UX.
- **Đổi trạng thái RFQ** phải đi qua `RfqsService.transition()`. Hàm này kiểm tra `rfq-state-machine.ts` và khoá lạc quan bằng cột `version`. Client gửi kèm `version` đang thấy và nhận 409 nếu có người vừa đổi trước.
- **Ảnh**: upload qua `FilesInterceptor('images', …, imageUploadOptions)`. `ImageProcessingService` lưu 3 bản WebP (thumb 320, medium 800, large 1600). Frontend dùng `imageVariant(url, 'thumb')` cho trang danh sách. Đặt `STORAGE_DRIVER=cloudinary` kèm `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (và `CLOUDINARY_FOLDER`) để đẩy ảnh lên Cloudinary thay vì lưu cục bộ trong `uploads/`. Ảnh được chia thư mục theo loại và id: `vcraft/artworks/<id>`, `vcraft/workshops/<id>`, `vcraft/steps/<id>`, `vcraft/rfqs/<id>` (tài khoản cần ở chế độ Dynamic folders). Chạy `npm run build` rồi `npm run test:cloudinary` để kiểm tra kết nối. Ảnh tĩnh của website nằm ở `vcraft/artworks` và `vcraft/craft`, gọi qua `siteImage()` trong `frontend/src/lib/siteImage.ts`; repo và server không giữ file ảnh. DB đã seed từ trước cần chạy lại `npm run prisma:seed` để đổi `coverUrl` sang Cloudinary. Ảnh công đoạn và ảnh tham khảo RFQ là ảnh riêng tư: khi lưu cục bộ, chúng nằm ở `private-uploads/` (`PRIVATE_UPLOAD_DIR`) và chỉ đọc được qua API. Ảnh lưu bằng driver này không đọc được khi chuyển sang driver kia.
- **Dữ liệu server** dùng react-query (`features/<x>/hooks.ts`). Zustand chỉ giữ state phía client (phiên đăng nhập).
- **Sửa enum** ở `schema.prisma` thì nhớ sửa cả `frontend/src/types/enums.ts`.
- **Đổi schema DB**: sửa `schema.prisma` rồi chạy `npx prisma migrate dev --name <ten>`. Commit cả thư mục migration.

## Việc còn lại (đánh dấu `TODO` trong code)

Khung đã chạy được end-to-end. Phần đã làm: đăng nhập/đăng ký, xem triển lãm, xưởng, bản đồ, trang QR, duyệt xưởng, khoá tài khoản, upload ảnh xưởng. Các luồng nghiệp vụ chính còn để trống:

- `RfqsService.send` (gửi lời mời tới xưởng): DRAFT → SENT
- `BidsService.submit` (xưởng chào giá): SENT → BIDDING
- `AllocationsService.accept` (chọn bid, chia số lượng): BIDDING → ACCEPTED
- Form tạo lô / thêm công đoạn / upload ảnh minh chứng, sửa tác phẩm, soạn tin, cấp tài khoản, chọn toạ độ trên bản đồ

## Lệnh hay dùng

| | Backend | Frontend |
|---|---|---|
| Dev | `npm run start:dev` | `npm run dev` |
| Build | `npm run build` | `npm run build` |
| Test | `npm test` · `npm run test:e2e` (cần DB) | `npm test` |
| Lint | `npm run lint` | `npm run lint` |
| DB | `npm run prisma:migrate` · `npm run prisma:seed` · `npm run db:studio` | |
