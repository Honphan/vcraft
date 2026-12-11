# Cơ sở dữ liệu vCraft

Rà soát ngày **11/12/2026**, theo source `770dab7`. Nguồn chuẩn là [schema Prisma](../backend/prisma/schema.prisma), [migration SQL](../backend/prisma/migrations/) và [ERD](erd.drawio) ([PDF](erd.pdf)). Tài liệu giải thích trách nhiệm bảng và ràng buộc; kiểu, cột và enum chi tiết tra schema/ERD.

PostgreSQL 16 có **16 bảng, 21 khóa ngoại**. `orders`/`order_items` mới có schema và migration, chưa có module/API checkout. RFQ có khung ứng dụng nhưng send, submit bid và accept/phân bổ vẫn trả **501**. State machine, actor và transaction nằm trong [workflows.md](workflows.md); quyền và các gap nằm trong [security.md](security.md).

## 1. Mỗi bảng dùng làm gì

| Bảng / model Prisma | Trách nhiệm |
|---|---|
| `users` / User | Danh tính, mật khẩu băm, vai trò, trạng thái và yêu cầu đổi mật khẩu. |
| `auth_sessions` / AuthSession | Phiên refresh, token băm, hạn dùng và dấu thu hồi; không lưu refresh token thô. |
| `workshops` / Workshop | Hồ sơ xưởng, chủ sở hữu, xét duyệt, vị trí và thông tin tham quan. |
| `workshop_images` / WorkshopImage | Ảnh gallery của xưởng và thứ tự hiển thị. |
| `artworks` / Artwork | Mẫu tranh trưng bày; giá, cờ cho phép bán và tồn phục vụ thiết kế mua trực tiếp. |
| `artwork_images` / ArtworkImage | Gallery của mẫu tranh; tách khỏi ảnh minh chứng sản xuất. |
| `production_batches` / ProductionBatch | Lô sản xuất của một mẫu tranh, tiến độ và mã dùng để truy xuất QR. |
| `production_steps` / ProductionStep | Các mốc nhật ký thuộc một lô sản xuất. |
| `production_step_images` / ProductionStepImage | Ảnh minh chứng của từng công đoạn; quyền đọc phụ thuộc chuỗi parent. |
| `rfqs` / Rfq | Yêu cầu đặt riêng của buyer và version kiểm soát cập nhật đồng thời. |
| `rfq_invitations` / RfqInvitation | Xưởng được mời xem và báo giá cho một RFQ. |
| `bids` / Bid | Báo giá, năng lực số lượng và thời gian thực hiện của một xưởng cho RFQ. |
| `order_allocations` / OrderAllocation | Phần việc RFQ được phân cho một bid đã chọn; không thuộc đơn mua trực tiếp. |
| `orders` / Order | Đơn mua trực tiếp của một buyer tại một xưởng; lưu snapshot phí, tổng và dấu vết xử lý. |
| `order_items` / OrderItem | Mẫu tranh, lượng và snapshot đơn giá/thành tiền của từng dòng đơn trực tiếp. |
| `news_posts` / NewsPost | Tin cộng đồng do ADMIN đăng, gồm nháp và thời điểm công bố. |

## 2. Quan hệ và chính sách xóa

Mỗi xưởng có đúng một owner; một user sở hữu tối đa một xưởng. Xưởng có nhiều tranh, tranh có nhiều lô, lô có nhiều công đoạn. RFQ có nhiều lời mời/bid; mỗi bid có tối đa một allocation. Order có một buyer, một xưởng và nhiều item; điều kiện **ít nhất một item** thuộc service, không do FK bảo đảm.

Bảng sau liệt kê đủ **21 FK** theo chiều con → cha. `Cascade` xóa bản ghi con; `Restrict` chặn xóa cha đang được tham chiếu; `SetNull` giữ bản ghi con và bỏ liên kết optional. Mọi FK hiện dùng `ON UPDATE CASCADE`.

| Bảng con / liên kết → bảng cha | Khi xóa cha |
|---|---|
| AuthSession.user → User | Cascade |
| NewsPost.author → User | Restrict |
| Workshop.owner → User | Restrict; owner duy nhất |
| Workshop.approvedBy → User | SetNull |
| WorkshopImage.workshop → Workshop | Cascade |
| Artwork.workshop → Workshop | Cascade |
| ArtworkImage.artwork → Artwork | Cascade |
| ProductionBatch.artwork → Artwork | Cascade |
| ProductionStep.batch → ProductionBatch | Cascade |
| ProductionStepImage.step → ProductionStep | Cascade |
| Rfq.buyer → User | Restrict |
| Rfq.artwork → Artwork | SetNull |
| RfqInvitation.rfq → Rfq | Cascade |
| RfqInvitation.workshop → Workshop | Cascade |
| Bid.rfq → Rfq | Cascade |
| Bid.workshop → Workshop | Cascade |
| OrderAllocation.bid → Bid | Cascade |
| Order.buyer → User | Restrict |
| Order.workshop → Workshop | Restrict |
| OrderItem.order → Order | Restrict |
| OrderItem.artwork → Artwork | Restrict |

FK OrderItem → Artwork giữ lịch sử kể cả đơn đã hủy. [ArtworksService.remove](../backend/src/modules/artworks/artworks.service.ts) hiện đổi P2003 thành **409**, giữ ảnh khi DB từ chối xóa; dùng `ARCHIVED` để ngừng trưng bày tranh đã có đơn. Không xóa item để vượt FK. Một thao tác Cascade nhiều tầng vẫn có thể bị FK Restrict ở nhánh khác chặn toàn bộ.

Cascade chỉ tác động DB, không xóa object local/Cloudinary. Xóa tranh hiện dọn ảnh gallery sau khi DB xóa thành công; dọn proof khi cascade và xóa công đoạn còn thiếu. Retry/bù trừ storage và quyền xóa được mô tả ở security/workflows.

## 3. DB bảo đảm gì, service phải kiểm gì

Mọi bảng có PK UUID. Prisma sinh `uuid()` ở client; SQL trực tiếp phải cấp ID. Schema dùng camelCase, ánh xạ sang snake_case bằng `@map`/`@@map`. Tiền dùng **Decimal(14,2)**, tọa độ Decimal(9,6); không dùng số thực để tính tiền. Timestamp giữ TIMESTAMP(3) của repo, `requiredDate` là DATE; `@updatedAt` được Prisma cập nhật, không phải trigger/default PostgreSQL.

| Ràng buộc tại DB | Ý nghĩa và giới hạn |
|---|---|
| NOT NULL, kiểu, precision và enum | Giới hạn dữ liệu lưu; enum không thực thi thứ tự chuyển trạng thái hoặc phân quyền. |
| Unique email, refreshTokenHash, các slug, batchCode, orderCode | Chặn trùng danh tính/định danh; service vẫn phải sinh mã và xử lý tranh chấp unique. |
| Unique Workshop.ownerId | Mỗi user tối đa một xưởng; không tự kiểm user có role ARTISAN. |
| Unique storage key tại từng bảng ảnh | Chặn trùng key trong bảng đó; không tạo quyền truy cập hoặc private delivery. |
| Unique `(rfqId,workshopId)` ở invitation và bid; unique allocation.bidId | Mỗi xưởng một lời mời/bid mỗi RFQ; mỗi bid tối đa một phần phân bổ. |
| Unique `(orderId,artworkId)` | Một mẫu tranh xuất hiện tối đa một dòng mỗi đơn. |
| Unique `(buyerId,idempotencyKey)` | Chặn tạo hai đơn cùng buyer/key; PostgreSQL vẫn cho nhiều NULL phục vụ legacy. Không tự so fingerprint/replay. |

Default có ảnh hưởng nghiệp vụ: User ACTIVE nhưng AuthService chủ động đặt ARTISAN tự đăng ký thành PENDING; Workshop PENDING; Artwork DRAFT, tắt bán, tồn 0; Batch PLANNED và `publicVisible=true`; RFQ DRAFT/version0; Bid SUBMITTED; Allocation ASSIGNED; Order PENDING/COD/UNPAID; tin chưa công bố. Các default này không thay guard hay public gate, đặc biệt không chứng minh ảnh batch đã an toàn để công khai.

### 12 CHECK số liệu

[Migration numeric](../backend/prisma/migrations/20261207000100_numeric_constraints/migration.sql) áp CHECK cho mọi INSERT/UPDATE, kể cả SQL trực tiếp:

| Nhóm cột PostgreSQL | CHECK / số lượng |
|---|---|
| `artworks.stock_quantity` | `>= 0` — 1 CHECK. |
| `production_batches.quantity`, `rfqs.quantity`, `bids.offered_quantity`, `order_allocations.allocated_quantity`, `order_items.quantity` | Mỗi cột `> 0` — 5 CHECK. |
| `artworks.display_price`, `bids.unit_price`, `orders.shipping_fee`, `orders.total_amount`, `order_items.unit_price`, `order_items.line_total` | Mỗi cột `>= 0` và khác `NaN` — 6 CHECK; display_price vẫn cho NULL. |

Giá/tiền 0 hợp lệ ở DB để giữ tương thích; checkout phải yêu cầu giá bán **>0**. CHECK không tính thành tiền, không so tổng phân bổ và không thay transaction chống bán vượt tồn. Prisma schema chưa biểu diễn CHECK; phải giữ SQL migration và triển khai bằng Migrate, không dùng `db push` thay thế.

| Kiểm tra thuộc service | Trạng thái/phạm vi |
|---|---|
| JWT identity, role, ownership và chuỗi parent; user/xưởng được phép hoạt động; public visibility | Đã có một phần; các khoảng trống hiện hành xem security.md. FK chỉ chứng minh bản ghi tồn tại. |
| RFQ version/state, invitation trước bid, bid đúng RFQ; phân bổ không vượt offeredQuantity và tổng bằng yêu cầu | Change-status có CAS; send/submit/accept còn 501. Thiết kế khóa toàn RFQ aggregate xem workflows.md. |
| Checkout cùng xưởng, có item, tranh đang bán/đủ tồn; giá lấy DB, lineTotal và tổng cộng phí đúng | Planned; tạo Order/items và giảm tồn phải chung transaction. |
| Key/fingerprint bắt buộc cho checkout mới, payload chuẩn hóa, replay không trừ kho lại | Planned; unique DB là chốt chống trùng, service quyết định replay hay conflict. |
| Chuyển trạng thái, thanh toán, deadline, hủy/hoàn kho một lần và rollback | Planned cho Orders; không có trigger DB thực thi các chính sách này. |

## 4. Index phục vụ truy vấn nào

Unique/PK tự có index tương ứng. Các index thường được giữ theo schema; FK không tự tạo index cho mọi cột con.

| Index/nhóm index | Mục đích |
|---|---|
| AuthSession.userId; NewsPost.authorId | Tra phiên/tin theo user; hỗ trợ kiểm tham chiếu. |
| Workshop.approvalStatus; Artwork.workshopId/status | Duyệt xưởng, danh sách tranh theo xưởng/trạng thái. |
| WorkshopImage.workshopId; ArtworkImage.artworkId; ProductionBatch.artworkId; ProductionStep.batchId; ProductionStepImage.stepId | Đọc cây nội dung/ảnh theo parent và hỗ trợ xóa theo quan hệ. |
| Rfq.buyerId/status; RfqInvitation.workshopId; Bid.workshopId | Danh sách RFQ của buyer, trạng thái và việc được mời/báo giá của xưởng. |
| Order `(buyerId,createdAt)`, `(workshopId,status)`, `(status,expiresAt)`; OrderItem.artworkId | Lịch sử buyer, hàng đợi xưởng, quét hết hạn PENDING, tìm tranh đã có đơn. |
| NewsPost `(isPublished,publishedAt)` | Danh sách tin công khai theo thời điểm. |

## 5. Prisma và lịch sử migration

Dùng Node.js 24, Prisma 7 và dependencies theo lockfile trong `backend/`. Generator `prisma-client`, output `../src/generated/prisma`, `moduleFormat="esm"`; không sửa client sinh ra hoặc đổi sang `prisma-client-js`. [PrismaService](../backend/src/prisma/prisma.service.ts) dùng chung `PrismaPg` từ `@prisma/adapter-pg`, lấy chuỗi kết nối qua ConfigService.

[prisma.config.ts](../backend/prisma.config.ts) nạp dotenv, lấy `DATABASE_URL`, trỏ schema/migrations và seed `tsx prisma/seed.ts`. Dùng [backend/.env.example](../backend/.env.example) cho local; không commit `.env` hoặc credential thật. CLI cần biến DATABASE_URL để nạp config kể cả validate/generate không truy cập DB.

### Tích hợp trong NestJS

[PrismaModule](../backend/src/prisma/prisma.module.ts) là module global, export một PrismaService dùng chung và được import sau ConfigModule trong [AppModule](../backend/src/app.module.ts). ConfigModule nạp `DATABASE_URL` thành `databaseUrl`; PrismaService lấy giá trị đó để tạo adapter `PrismaPg`, gọi `$connect()` trong `onModuleInit()` và `$disconnect()` trong `onModuleDestroy()`. [main.ts](../backend/src/main.ts) đã bật shutdown hooks để đóng kết nối khi ứng dụng dừng. Các service nghiệp vụ inject PrismaService qua constructor.

Cấu hình dùng generator ESM và driver adapter theo [Prisma ORM 7](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7#driver-adapters); giữ phiên bản đã cài trong lockfile, không cần khởi tạo lại schema hoặc đổi generator để tích hợp NestJS.

Môi trường dev chạy NestJS trên máy dùng `backend/.env`, kết nối PostgreSQL ở `localhost:5432`, database `vcraft`, khớp docker-compose.yml. Khi tạo môi trường mới, sao chép `.env.example` nếu chưa có `.env` rồi đặt JWT secrets riêng dài ít nhất 32 ký tự; không ghi đè cấu hình đang dùng. File `.env` được Git bỏ qua. Chạy NestJS từ `backend/` bằng `npm run start:dev`; `GET http://localhost:3000/api/health` thực hiện `SELECT 1` qua Prisma trước khi báo database up. Khi chạy toàn bộ bằng Docker Compose, API dùng host nội bộ `postgres:5432` do Compose cấp, không dùng localhost của container.

### Các migration đã có

| Migration, theo thứ tự | Thay đổi |
|---|---|
| [20261201145203_init](../backend/prisma/migrations/20261201145203_init/migration.sql) | 14 bảng nền. |
| [20261205000100_add_direct_orders](../backend/prisma/migrations/20261205000100_add_direct_orders/migration.sql) | Thêm Orders/items, enum, cờ bán và tồn; tổng 16 bảng/21 FK. |
| [20261205000200_d6_order_policy](../backend/prisma/migrations/20261205000200_d6_order_policy/migration.sql) | Phí snapshot, metadata thời hạn/thanh toán/hủy/idempotency, unique buyer/key và index quét hết hạn. |
| [20261207000100_numeric_constraints](../backend/prisma/migrations/20261207000100_numeric_constraints/migration.sql) | Thêm 12 CHECK trong một transaction, không sửa giá trị lịch sử. |

Migration D6 cấp **shippingFee=0 cho đơn cũ**, giữ nguyên totalAmount, rồi đặt **default 30000 cho đơn mới**. Deadline, key/fingerprint và dấu thời gian xử lý legacy vẫn nullable. Không suy deadline từ updatedAt, bịa fingerprint hoặc tự backfill dấu thanh toán. Service checkout mới phải cấp metadata bắt buộc; đơn legacy thiếu deadline không được worker tự hủy.

Các lệnh sau chạy từ `backend/`, trên DATABASE_URL đúng môi trường:

```powershell
npx prisma validate
npm run prisma:generate
npx prisma migrate status
```

Validate/generate kiểm schema/sinh client; status đọc tình trạng DB. Để phát triển thay đổi mới: sửa schema, tạo SQL để review bằng `npx prisma migrate dev --name mo_ta_thay_doi --create-only`, bổ sung SQL riêng nếu cần CHECK, rồi `npm run prisma:migrate` để áp lên DB dev. Không sửa migration đã áp lên môi trường dùng chung và không dùng migrate reset để triển khai.

Trên môi trường triển khai, sau khi kiểm SQL/dữ liệu và có bản sao lưu phù hợp, dùng `npm run prisma:deploy`, rồi `npx prisma migrate status`. Deploy chỉ áp migration đã commit, không tạo migration mới. `npm run prisma:seed` dành cho dữ liệu mẫu theo [seed.ts](../backend/prisma/seed.ts); hiện chưa tạo Orders/items, tranh mẫu không tự bật bán hay có tồn. Các lệnh ở đây là hướng dẫn, không xác nhận đã chạy trên DB dự án.

## 6. Kiểm dữ liệu cũ và phục hồi migration numeric

Trước khi áp migration thứ tư, chạy truy vấn **chỉ đọc** trên DB đích đã có ba migration trước:

```sql
SELECT 'artworks' AS table_name, id FROM artworks
WHERE stock_quantity < 0 OR display_price < 0 OR display_price = 'NaN'::numeric
UNION ALL
SELECT 'production_batches', id FROM production_batches WHERE quantity <= 0
UNION ALL
SELECT 'rfqs', id FROM rfqs WHERE quantity <= 0
UNION ALL
SELECT 'bids', id FROM bids
WHERE offered_quantity <= 0 OR unit_price < 0 OR unit_price = 'NaN'::numeric
UNION ALL
SELECT 'order_allocations', id FROM order_allocations WHERE allocated_quantity <= 0
UNION ALL
SELECT 'orders', id FROM orders
WHERE shipping_fee < 0 OR shipping_fee = 'NaN'::numeric
   OR total_amount < 0 OR total_amount = 'NaN'::numeric
UNION ALL
SELECT 'order_items', id FROM order_items
WHERE quantity <= 0 OR unit_price < 0 OR unit_price = 'NaN'::numeric
   OR line_total < 0 OR line_total = 'NaN'::numeric;
```

Nếu có vi phạm, xác minh và sửa theo hồ sơ nghiệp vụ; không tự ép tồn âm thành 0, quantity thành 1 hoặc tính lại tiền lịch sử. Numeric migration bọc BEGIN/COMMIT: một bản ghi sai làm rollback **toàn bộ** phần thêm CHECK, không để lại một phần constraint. Kiểm tình trạng DB và sửa nguyên nhân trước khi triển khai lại.

Nếu Prisma đã ghi nhận migration numeric thất bại và xác nhận transaction đã rollback, từ `backend/` chạy:

```powershell
npx prisma migrate resolve --rolled-back 20261207000100_numeric_constraints
npm run prisma:deploy
npx prisma migrate status
```

`resolve --rolled-back` chỉ cập nhật lịch sử Prisma; không tự sửa dữ liệu hoặc hoàn tác SQL. Không đánh dấu `--applied` để bỏ qua CHECK chưa cài.

## 7. Bằng chứng kiểm tra và giới hạn

[numeric-constraints.spec.ts](../backend/test/numeric-constraints.spec.ts) replay migration trên **PGlite 0.3.14 trong bộ nhớ**, seed dữ liệu hợp lệ trước CHECK rồi kiểm số âm/0/NaN, giá trị biên, giá nullable, INSERT, giữ tiền/lượng lịch sử và rollback khi dữ liệu cũ sai. Chạy lại bằng `npm test -- test/numeric-constraints.spec.ts` từ `backend/`; suite không kết nối DATABASE_URL.

Hồ sơ trước khi gộp ghi lần chạy ngày **09/12/2026: 39/39 đạt** trên PGlite. Lần thiết lập Prisma/NestJS ngày **11/12/2026**, source `766ef3c`, đã tạo môi trường local, xác nhận database trống rồi áp đủ bốn migration bằng `npm run prisma:deploy` lên container `vcraft-postgres` tại localhost:5432. Đọc catalog PostgreSQL **16.16** xác nhận **16 bảng nghiệp vụ, 21 FK, 12 CHECK**, ngoài bảng quản lý `_prisma_migrations`; `prisma migrate status` báo schema up to date.

Prisma **7.10.1** validate/generate và NestJS build đều đạt; `npm test` đạt **62/62** (gồm suite SQL trên PGlite). `npm run test:e2e` đạt **3/3** với PostgreSQL local: health thực hiện SELECT 1 qua Prisma, route bảo vệ thiếu token trả 401 và dữ liệu đăng ký sai trả 400. E2e khởi tạo rồi đóng ứng dụng trong test, không để API chạy nền; seed được chạy và kiểm riêng ở bước dưới.

### Seed dữ liệu local — 11/12/2026

Chạy `npm run prisma:seed` **hai lần tuần tự** trên database `vcraft` trong container `vcraft-postgres`, source `766ef3c`. Trước lượt đầu, các bảng dữ liệu mẫu đều trống và bốn migration đã áp dụng. Cả hai lượt kết thúc thành công (exit code 0).

| Bảng | Sau lượt 1 | Sau lượt 2 |
|---|---:|---:|
| users | 4 | 4 |
| workshops | 2 | 2 |
| artworks | 2 | 2 |
| production_batches | 2 | 2 |
| production_steps | 10 | 10 |
| news_posts | 1 | 1 |

Tổng **21 bản ghi**; mười bảng nghiệp vụ còn lại giữ 0. Snapshot của cả 16 bảng gồm số lượng, danh sách ID có sắp xếp và MD5 nội dung đầy đủ từng bảng (JSON theo thứ tự ID) giống nhau giữa hai lượt: không tạo trùng hoặc thay đổi dữ liệu đã seed, kể cả timestamps và password hash. Không xuất nội dung hash mật khẩu/token ra báo cáo.

**8 nhóm kiểm dữ liệu đạt:** user đúng role/ACTIVE; owner và approver xưởng đúng, xưởng APPROVED; artwork đúng xưởng/PUBLISHED/giá 150000/tắt bán/tồn 0; batch đúng artwork/COMPLETED/lượng 100/ngày; mỗi batch đủ năm step; kind/thứ tự/ngày công đoạn đúng; tin đã công bố do ADMIN đăng; không trùng email/slug/owner xưởng/batchCode hoặc cặp batch–sortOrder.

Kết quả chứng minh chạy lại seed **tuần tự trên database local này**. Seed dùng upsert với update rỗng và chỉ tạo steps khi batch chưa tồn tại; không tự sửa dữ liệu cũ bị chỉnh hoặc bổ sung step thiếu, chưa kiểm chạy nhiều tiến trình seed đồng thời. Không cần dữ liệu ở đủ 16 bảng để xác nhận seed mẫu hiện có; RFQ/bid/allocation/Orders và ảnh cần fixture riêng khi nghiệm thu nghiệp vụ.

Các kết quả local này chưa chứng minh triển khai production, nghiệp vụ Orders/RFQ, toàn bộ RBAC/IDOR, private media hoặc tranh khóa nhiều session. Những nhóm nghiệm thu còn thiếu được tập trung tại security/workflows; không đổi trạng thái cả nhóm chỉ từ smoke test hoặc migration thành công.
