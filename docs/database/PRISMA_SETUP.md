# Prisma 7 và migration mở rộng đến D6

**Ngày cập nhật:** 05/12/2026. Dùng cấu trúc `backend/` của repo, không dùng `apps/api/`. Nguồn chuẩn là [schema](../../backend/prisma/schema.prisma); phạm vi dữ liệu xem [DB_DESIGN.md](DB_DESIGN.md), [quyết định D6](D6_DECISIONS.md) và [bằng chứng D6–D7](VALIDATION_D6_D7.md).

Prisma CLI **7.10.1 format/validate Pass**. Cả **3 migration SQL đã chạy thành công trên PGlite 0.3.14 in-memory**, cho 16 bảng/21 FK/22 scalar Order. Đây là kiểm tra SQL cô lập, **chưa áp DB dự án**, chưa seed/build hoặc kiểm thử API/checkout/thanh toán. [Hồ sơ D7](FREEZE_D7.md) được chuẩn bị để review, không thay chữ ký duyệt thực tế của TV1 Frontend/TV3 Backend.

## 1. Giữ cấu hình hiện có

```text
backend/
  .env.example
  package.json
  package-lock.json
  prisma.config.ts
  prisma/
    schema.prisma
    seed.ts
    migrations/
  src/prisma/prisma.service.ts
```

[package.json](../../backend/package.json) đã khai báo Prisma/client/adapter-pg cùng dòng `^7.10.1`, pg, dotenv, tsx và các script Prisma. Dùng lockfile repo khi chuẩn bị dependencies; không cài lại Prisma mới nhất theo hướng dẫn dự án trắng của ZIP. Repo sử dụng Node.js 24 theo README/Dockerfile.

Giữ generator ESM:

```prisma
generator client {
  provider     = "prisma-client"
  output       = "../src/generated/prisma"
  moduleFormat = "esm"
}

datasource db {
  provider = "postgresql"
}
```

Không thay bằng `prisma-client-js` của ZIP: backend đang import `src/generated/prisma/client.js` và `enums.js`. Client là đầu ra generate, không sửa tay. [PrismaService](../../backend/src/prisma/prisma.service.ts) đã dùng `new PrismaPg({ connectionString })`; không tạo PrismaService thứ hai cho Order.

[prisma.config.ts](../../backend/prisma.config.ts) nạp dotenv/config, trỏ tới schema `prisma/schema.prisma`, migrations `prisma/migrations`, seed **`tsx prisma/seed.ts`**, lấy URL bằng `env('DATABASE_URL')`. Giữ mục seed mà config tối giản của ZIP không có.

## 2. Biến môi trường

Dùng [backend/.env.example](../../backend/.env.example) làm mẫu local. Giữ đầy đủ JWT, CORS, upload, public URL và frontend URL cùng DATABASE_URL; không thay bằng bản ZIP chỉ có chuỗi kết nối.

```dotenv
DATABASE_URL=postgresql://vcraft:vcraft@localhost:5432/vcraft?schema=public
```

Đây là cấu hình dev khớp [docker-compose.yml](../../docker-compose.yml); môi trường khác dùng giá trị tương ứng. Prisma config cần DATABASE_URL để nạp cấu hình kể cả khi chỉ validate/generate, không áp SQL. Không ghi credentials thật hoặc `.env` vào hồ sơ bàn giao.

## 3. Migration bổ sung từ nền 14 bảng

| Migration | Phạm vi |
|---|---|
| [20261201145203_init](../../backend/prisma/migrations/20261201145203_init/migration.sql) | Giữ nguyên lịch sử init 14 bảng. |
| [20261205000100_add_direct_orders](../../backend/prisma/migrations/20261205000100_add_direct_orders/migration.sql) | Thêm 3 enum, Artwork.saleEnabled/stockQuantity, orders/order_items, 5 unique/index và 4 FK Restrict. |
| [20261205000200_d6_order_policy](../../backend/prisma/migrations/20261205000200_d6_order_policy/migration.sql) | Thêm 8 scalar Order: shippingFee, expiresAt, idempotencyKey, requestFingerprint, confirmedAt, paidAt, cancelledAt, cancelReason; unique buyerId+key và index status+expiresAt. Không thêm bảng/FK. |
| [20261207000100_numeric_constraints](../../backend/prisma/migrations/20261207000100_numeric_constraints/migration.sql) | Sau review PR #4: CHECK tồn kho không âm, quantity dương, giá/tiền không âm và không phải NaN. Validate dữ liệu cũ trong transaction, không tự sửa dữ liệu. |

Inverse relations User.orders/Workshop.orders/Artwork.orderItems không thêm cột SQL. Không đổi enum, nullability, default, UUID, timestamp, FK/index của 14 model cũ để chạy theo ZIP; không cần backfill nhằm siết các trường optional cũ trong lần mở rộng này.

Migration numeric là phần bổ sung sau hồ sơ D6–D7. Xem [hướng dẫn kiểm dữ liệu cũ,
triển khai và regression test](NUMERIC_CONSTRAINTS.md) trước khi áp dụng. CHECK
không được biểu diễn trong Prisma schema; giữ SQL migration trong source control
và dùng `migrate deploy` để cài các constraint lên database đích.

Migration D6 thêm shippingFee=0 cho dữ liệu legacy rồi đổi default thành 30000 cho đơn mới, giữ totalAmount lịch sử. Các deadline/key/fingerprint/timestamp nullable nhằm giữ dữ liệu cũ; service mới phải cấp giá trị bắt buộc, không tự suy deadline hoặc fingerprint giả cho legacy. Order từ 14 scalar ở migration D2–D5 lên **22 scalar** sau D6; OrderItem vẫn 6.

Không sửa init thành script tạo 16 bảng; không áp DDL SQL tự quản lý song song với Prisma Migrate. Bằng chứng replay SQL in-memory ở mục 6 không có nghĩa các migration đã được áp lên datasource DATABASE_URL của dự án.

## 4. Kiểm tra source trước khi áp DB

Khi môi trường đã có dependencies và env phù hợp, có thể kiểm tra từ `backend/`:

```powershell
npx prisma validate
npx prisma format
npm run prisma:generate
npm run build
```

Các lệnh kiểm/format schema, sinh client đúng output và build backend; **không áp migration lên DB**. Đây là hướng dẫn tái kiểm tra; chỉ format/validate có kết quả Pass đã ghi nhận trong đợt D6, không suy rằng generate/build cũng đã chạy. Kết quả thực tế, commit và lỗi nếu có ghi riêng.

Đối chiếu source: 16 model ánh xạ 16 bảng, 21 relation có FK; Order/OrderItem có **22/6 scalar field**; generator/import ESM giữ nguyên; ba migration nối tiếp từ nền 14 bảng. API v0.4/OpenAPI 3.0.3 v0.4.0 có **12 Orders operation planned**; response không echo idempotencyKey/requestFingerprint. Các điều kiện DB/service phân biệt trong [DB_DESIGN.md](DB_DESIGN.md), [API contract](../api/API_CONTRACT.md) và [TRANSACTION_LOCKING](TRANSACTION_LOCKING.md).

Policy D6 phía service: giá snapshot + phí 30000, stock giảm khi tạo PENDING, idempotency theo buyer/key, CAS cancellation/restock một lần; PENDING UNPAID phải được xưởng xác nhận trong 24h. Khi xác nhận BANK_TRANSFER, buyer có 24h để thanh toán; xưởng có thêm 48h để ghi nhận tiền đã đối chiếu. Hết grace, worker tự hủy CONFIRMED BANK UNPAID và hoàn kho. COD chỉ được xác nhận đã thu khi DELIVERED; PAID/REFUNDED không auto-cancel/refund. Cột/default/enum trong DB không tự thực thi các điều kiện này.

## 5. Áp DB và seed là bước triển khai riêng

Chỉ thực hiện khi có yêu cầu áp DB trên môi trường đã xác định. Để áp các migration đã review trong repo, từ `backend/` dùng script sẵn có:

```powershell
npm run prisma:deploy
```

`prisma:deploy` chạy `prisma migrate deploy` và **thay đổi DB dự án được cấu hình**. Chưa chạy trên datasource đó thì không ghi DB dự án đã có orders/order_items hoặc policy D6. Không tạo thêm migration init_vcraft theo hướng dẫn dự án trắng khi repo đã có init và hai migration mở rộng.

`npm run prisma:seed` dùng [seed.ts](../../backend/prisma/seed.ts) hiện có, tạo tài khoản/xưởng/tranh/lô/tin mẫu, chưa tạo Order/OrderItem. Hai field bán hàng mới dùng default false/0 nếu seed không ghi; seed không tự bật bán các tranh mẫu và không chứng minh checkout/thanh toán hoạt động.

Sau lần áp DB được giao riêng, ghi kết quả migration status, bảng/FK/unique/index và kiểm tra ứng dụng tương ứng. Các case mua đồng thời, giảm/hoàn kho, quyền cập nhật đơn/thanh toán và state machine đơn thuộc bước triển khai/kiểm thử tiếp theo; schema không thay thế kiểm tra service.

## 6. Kết quả kiểm tra source ngày 05/12/2026

Bảng dưới phân biệt kiểm source với **chạy SQL cô lập trên PGlite**, không gộp chúng thành bằng chứng triển khai DB/API. Bằng chứng và artifact cuối cùng ở [VALIDATION_D6_D7](VALIDATION_D6_D7.md).

| Kiểm tra đã thực hiện | Kết quả |
|---|---|
| Prisma CLI 7.10.1 `validate` với schema D6 | **Pass**; 16 model hợp lệ. Không áp SQL. |
| Prisma CLI 7.10.1 `format` | **Pass**; schema đã định dạng bằng đúng phiên bản. Không áp SQL. |
| So sánh schema trước/sau với commit nền `983dfa9` | Generator, datasource, enum và định nghĩa của 14 model cũ giữ nguyên; chỉ thêm các inverse relation và hai field bán hàng đã nêu. |
| Cấu trúc schema D6 | **16 model, 21 FK; Order 22 scalar, OrderItem 6**. Không có model thứ 17 cho queue/audit/idempotency. |
| Replay cả 3 migration SQL | **Pass trên PGlite 0.3.14 in-memory**: init → add_direct_orders → d6_order_policy chạy theo thứ tự, thu được 16 bảng/21 FK/22 field Order. Đây là DB tạm trong bộ nhớ, không phải DATABASE_URL của dự án. |
| Schema/migration policy | D6 bổ sung 8 field, unique buyerId+idempotencyKey và index status+expiresAt; fee legacy0/new30000, không sửa total lịch sử. SQL replay không chứng minh mọi guard/CAS/locking của service đã được cài. |
| ERD / bản export | ERD 7 trang; đã export bằng draw.io 32.7.4. Kết quả đối chiếu source và kiểm hình ảnh cuối cùng ghi trong VALIDATION_D6_D7; không tự suy export thành review bố cục Pass. |
| OpenAPI Orders / API inventory | Hợp đồng v0.4/OpenAPI 3.0.3 v0.4.0: **12 operation Orders planned**, tách khỏi **57 operation hiện hành**. Route Orders chưa có controller; RFQ send/bid/accept hiện vẫn 501. |
| Ví dụ request / liên kết / định dạng | Phạm vi và kết quả kiểm đặc tả cuối cùng theo VALIDATION_D6_D7. Không tái sử dụng số lượng ref/link của bản v0.3 làm bằng chứng cho bản v0.4. Không gọi API từ các ví dụ đặc tả. |

Các kiểm tra trên **đã chạy SQL trong PGlite in-memory**, nhưng **chưa chạy migrate deploy lên DB dự án, seed, build backend hoặc API/integration/concurrency test**. PGlite không xác nhận kết nối pg/PrismaPg, quyền DB môi trường triển khai hoặc các race transaction của backend. TV3 còn phải triển khai service và kiểm trên PostgreSQL của dự án; TV1 tích hợp UI/contract, TV2 đối chiếu migration/tài liệu. Hồ sơ kỹ thuật sẵn sàng review, chưa có xác nhận Freeze nhóm thay các thành viên trong [FREEZE_D7](FREEZE_D7.md).
