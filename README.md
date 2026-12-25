# vCraft

Triển lãm số cho **làng tranh dân gian Đông Hồ**. Mỗi xưởng có một không gian để kể chuyện nghề, trưng bày và bán tranh, công khai quá trình làm tranh qua mã QR, và cùng nhau nhận các đơn sỉ lớn.

Đây là bài tập lớn môn INT3306, Phát triển ứng dụng web ([đề bài](docs/vCraft.pdf)).

## Chạy trong 5 phút

Chỉ cần cài [Docker](https://docs.docker.com/get-docker/), không cần Node.js hay file `.env`:

```bash
docker compose -f docker-compose.app.yml up -d --build
```

Mở <http://localhost:8080>. Lần đầu build mất vài phút. Dữ liệu mẫu được nạp sẵn.

| Vai trò | Email | Làm được gì |
|---|---|---|
| Ban quản lý | `admin@vcraft.vn` | Duyệt xưởng, điều phối đơn sỉ, hoàn tiền, đăng tin |
| Nghệ nhân | `nghenhan1@vcraft.vn` đến `nghenhan4@vcraft.vn` | Đăng tranh, ghi nhật ký sản xuất, bán hàng, chào giá |
| Khách mua | `buyer@vcraft.vn` | Mua tranh, tạo yêu cầu báo giá |

Mật khẩu chung: `Vcraft@123`. Xem thử trang truy xuất nguồn gốc: <http://localhost:8080/trace/DH-2026-001>.

Dừng: `docker compose -f docker-compose.app.yml down`. Thêm `-v` để xóa luôn dữ liệu.

## Chạy để viết code

Cần Node.js 24 và Docker.

```bash
# Database
docker compose up -d

# Backend: http://localhost:3000/api, tài liệu API ở /api/docs
cd backend
cp .env.example .env
npm install
npx prisma migrate dev
npm run prisma:seed
npm run start:dev
```

Mở terminal thứ hai:

```bash
# Frontend: http://localhost:5173
cd frontend
npm install
npm run dev
```

## Lệnh hay dùng

Chạy trong `backend/` hoặc `frontend/`.

| Việc | Backend | Frontend |
|---|---|---|
| Kiểm tra code | `npm run lint` | `npm run lint` |
| Test | `npm test`, `npm run test:e2e` | `npm test` |
| Build | `npm run build` | `npm run build` |
| Định dạng code | `npm run format` | |
| Tạo migration | `npm run prisma:migrate` | |
| Nạp lại dữ liệu mẫu | `npm run prisma:seed` | |
| Xem database | `npm run db:studio` | |
| Cập nhật tài liệu API | `npm run openapi` | |

`npm run test:e2e` cần một database riêng, xem [cách chuẩn bị](docs/08-kiem-thu.md#test-cần-database).

## Công nghệ

| Phần | Công nghệ |
|---|---|
| Backend | NestJS 12, Prisma 7, PostgreSQL 16 |
| Frontend | React 19, Vite, TanStack Query, Tailwind CSS 4, shadcn/ui, Leaflet |
| Chung | TypeScript, Vitest, Docker, GitHub Actions |

## Tài liệu

Bắt đầu từ [docs/README.md](docs/README.md). Người mới nên đọc [nghiệp vụ](docs/01-nghiep-vu.md) rồi tới [kiến trúc](docs/02-kien-truc.md).
