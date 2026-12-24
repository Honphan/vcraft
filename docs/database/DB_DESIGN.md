# Thiết kế cơ sở dữ liệu D2–D6 — vCraft Đông Hồ

**Ngày rà soát/cập nhật:** 09/12/2026 (Asia/Bangkok), đối chiếu source tại `02e202d`. **Nguồn chuẩn:** [backend/prisma/schema.prisma](../../backend/prisma/schema.prisma) và [các migration](../../backend/prisma/migrations/). Thiết kế D2–D6 mở rộng nền `983dfa9` trên nhánh `Huyen/db-design` từ 14 lên **16 model**, giữ generator và phần cũ của repo. D6 bổ sung chính sách Orders theo [quyết định D6](D6_DECISIONS.md); [biên bản D7](FREEZE_D7.md) và manifest là snapshot lịch sử ngày 05/12, không phải checksum của lần cập nhật này hoặc bằng chứng đã áp migration lên database dự án.

**Bổ sung sau review PR #4 (07/12/2026):** [ràng buộc số](NUMERIC_CONSTRAINTS.md)
được triển khai bằng migration mới: tồn kho không âm, mọi quantity phải dương,
giá/tiền không âm và không phải `NaN`. Giá trưng bày vẫn nullable; tồn và tiền 0
được giữ theo nghiệp vụ. Hồ sơ Freeze D7 vẫn ghi phiên bản lịch sử riêng.

Đọc cùng [workflow D1 và thiết kế D2–D5](WORKFLOW.md), [RBAC](../security/RBAC.md), [checklist D1](../security/SECURITY_CHECKLIST.md), [hướng dẫn Prisma](PRISMA_SETUP.md), [ERD chỉnh sửa được](ERD-v1.drawio) và [ghi chú ERD](ERD_NOTES.md). RBAC D1 ghi nhận baseline ứng dụng tại commit nền; hai model mới mở rộng cấu trúc dữ liệu, chưa bổ sung nghiệp vụ runtime.

## 1. Phạm vi 16 model, 7 nhóm

| Nhóm | Model → bảng PostgreSQL | Trách nhiệm |
|---|---|---|
| Tài khoản | User → `users`; AuthSession → `auth_sessions` | Danh tính, role/status và phiên refresh. |
| Làng nghề | Workshop → `workshops`; WorkshopImage → `workshop_images` | Hồ sơ xưởng, owner/approver, tọa độ và ảnh. |
| Trưng bày | Artwork → `artworks`; ArtworkImage → `artwork_images` | Mẫu tranh, ảnh, giá; thêm cờ bán và số lượng tồn. |
| Truy xuất | ProductionBatch → `production_batches`; ProductionStep → `production_steps`; ProductionStepImage → `production_step_images` | Lô in, công đoạn, ảnh minh chứng và mã lô dùng trong QR. |
| Mua trực tiếp | Order → `orders`; OrderItem → `order_items` | Đơn theo một xưởng và snapshot giá/số lượng; mới ở tầng dữ liệu. |
| Đặt riêng/báo giá | Rfq → `rfqs`; RfqInvitation → `rfq_invitations`; Bid → `bids`; OrderAllocation → `order_allocations` | Yêu cầu đặt riêng, mời xưởng, chào giá và chia phần việc. |
| Nội dung | NewsPost → `news_posts` | Tin cộng đồng do admin đăng. |

Model dùng PascalCase, field camelCase; `@map`/`@@map` ánh xạ về snake_case. Mọi ID giữ `@default(uuid()) @db.Uuid`. Timestamp giữ DateTime/TIMESTAMP(3) của repo: createdAt có default now, updatedAt dùng `@updatedAt` và không thêm default DB; `Rfq.requiredDate` giữ `@db.Date`. Giá là Decimal(14,2), tọa độ Decimal(9,6).

### Đối chiếu từng model với schema hiện tại

Tổng **155 scalar field, 21 FK, 12 enum**. Scalar bao gồm cột FK và enum, không tính relation field. Mọi bảng có primary key `id`; bảng dưới liệt kê unique ngoài PK và index không unique theo tên field Prisma. Kiểu/nullability/default chi tiết lấy từ schema, FK và CHECK được tách ở mục 4–5.

| Model | Số scalar | Unique ngoài PK | Index không unique |
|---|---:|---|---|
| User | 9 | email | — |
| AuthSession | 7 | refreshTokenHash | userId |
| Workshop | 15 | ownerId; slug | approvalStatus |
| WorkshopImage | 6 | cloudinaryPublicId | workshopId |
| Artwork | 15 | slug | workshopId; status |
| ArtworkImage | 6 | cloudinaryPublicId | artworkId |
| ProductionBatch | 10 | batchCode | artworkId |
| ProductionStep | 8 | — | batchId |
| ProductionStepImage | 6 | cloudinaryPublicId | stepId |
| Rfq | 16 | — | buyerId; status |
| RfqInvitation | 4 | (rfqId, workshopId) | workshopId |
| Bid | 10 | (rfqId, workshopId) | workshopId |
| OrderAllocation | 6 | bidId | — |
| Order | 22 | orderCode; (buyerId, idempotencyKey) | (buyerId, createdAt); (workshopId, status); (status, expiresAt) |
| OrderItem | 6 | (orderId, artworkId) | artworkId |
| NewsPost | 9 | slug | authorId; (isPublished, publishedAt) |

## 2. Phần mở rộng mua trực tiếp

Artwork thêm `saleEnabled Boolean @default(false)` và `stockQuantity Int @default(0)`. Giữ displayPrice nullable; tranh cũ không tự thành hàng đang bán. Thêm inverse relations `User.orders`, `Workshop.orders`, `Artwork.orderItems`; chúng không tạo thêm cột trong ba bảng đó. Giữ `User.ownedWorkshop` của repo.

### Order — 22 scalar field

| Field | Kiểu/ràng buộc |
|---|---|
| id | UUID, primary key, default uuid(). |
| orderCode | String bắt buộc, varchar(40), unique; schema không tự sinh mã. |
| buyerId, workshopId | UUID bắt buộc, FK lần lượt tới User và Workshop. |
| receiverName | String bắt buộc, varchar(160). |
| receiverPhone | String bắt buộc, varchar(30); kiểu DB chưa xác thực định dạng điện thoại. |
| deliveryAddress | String bắt buộc, varchar(400). |
| note | String nullable, text. |
| shippingFee | Decimal(14,2), default 30000 cho đơn mới; migration giữ phí đơn trước D6 là 0. |
| totalAmount | Decimal(14,2) bắt buộc; service tính sum(lineTotal)+shippingFee, DB không tự cộng. |
| status | OrderStatus, default PENDING. |
| paymentMethod | PaymentMethod, default COD. |
| paymentStatus | PaymentStatus, default UNPAID. |
| expiresAt | DateTime nullable cho legacy; service cấp hạn PENDING 24 giờ, rồi đặt lại thành hạn thanh toán BANK_TRANSFER 24 giờ từ lúc xưởng xác nhận. |
| idempotencyKey | varchar(128) nullable cho legacy; checkout mới bắt buộc có key, unique theo buyerId. |
| requestFingerprint | char(64) nullable cho legacy; SHA-256 canonical request, metadata nội bộ. |
| confirmedAt | DateTime nullable; mốc xưởng xác nhận đơn và bắt đầu hạn chuyển khoản 24 giờ; grace ghi nhận tiền kéo dài 48 giờ sau expiresAt. |
| paidAt | DateTime nullable; ghi khi ARTISAN xác nhận đủ tiền, giữ nguyên khi replay. |
| cancelledAt, cancelReason | DateTime/varchar(500) nullable; ghi một lần khi hủy, không sửa khi replay. |
| createdAt, updatedAt | DateTime theo quy ước repo. |

Relation fields buyer/workshop/items không tính vào 22 scalar field. Index: `(buyerId, createdAt)`, `(workshopId, status)`, `(status, expiresAt)`; unique orderCode và `(buyerId, idempotencyKey)`. PostgreSQL cho phép nhiều NULL key của legacy; service checkout mới bắt buộc key/fingerprint, không coi nullability phục vụ migration là quyền bỏ qua idempotency.

Order response không trả idempotencyKey/requestFingerprint: có 20 scalar công khai và items. `confirmedAt` là trường bổ sung ngoài bảy field được hướng dẫn liệt kê, để hạn thanh toán không phụ thuộc updatedAt. Không thêm model; OrderItem vẫn giữ 6 scalar field.

### OrderItem — 6 scalar field

| Field | Kiểu/ràng buộc |
|---|---|
| id | UUID, primary key, default uuid(). |
| orderId, artworkId | UUID bắt buộc, FK tới Order và Artwork. |
| quantity | Int bắt buộc, CHECK > 0 từ migration sau review PR #4. |
| unitPrice, lineTotal | Decimal(14,2) bắt buộc, snapshot giá; không phải generated columns. |

Unique `(orderId, artworkId)` chặn trùng một mẫu tranh trong cùng đơn; index artworkId. Relation fields là order/artwork; item không có timestamp riêng.

### Enum thống nhất

| Enum | Giá trị |
|---|---|
| UserRole | ADMIN, ARTISAN, BUYER |
| UserStatus | PENDING, ACTIVE, LOCKED |
| WorkshopApproval | PENDING, APPROVED, REJECTED |
| ArtworkStatus | DRAFT, PUBLISHED, ARCHIVED |
| BatchStatus | PLANNED, IN_PROGRESS, COMPLETED |
| StepKind | WOODBLOCK_CARVING, PAPER_COATING, COLOR_PREPARATION, PRINTING, DRYING, FINISHING, OTHER |
| RfqStatus | DRAFT, SENT, BIDDING, ACCEPTED, IN_PRODUCTION, DELIVERED, CANCELLED |
| BidStatus | SUBMITTED, ACCEPTED, REJECTED, WITHDRAWN |
| AllocationStatus | ASSIGNED, IN_PRODUCTION, COMPLETED, CANCELLED |
| OrderStatus — mới | PENDING, CONFIRMED, PROCESSING, SHIPPING, DELIVERED, CANCELLED |
| PaymentMethod — mới | COD, BANK_TRANSFER |
| PaymentStatus — mới | UNPAID, PAID, REFUNDED |

Enum giới hạn tập giá trị; nó không tự thực thi phân quyền/state machine. Tích hợp enum mới vào DTO/frontend thuộc công việc nghiệp vụ mua trực tiếp, chưa được nhận là đã có API.

## 3. Nullability và default: giữ nền repo

| Phần dữ liệu | Quyết định trong schema thống nhất |
|---|---|
| User | role bắt buộc, không default; status=ACTIVE, mustChangePassword=false. AuthService chủ động đặt artisan tự đăng ký PENDING, không phải default của bảng. |
| AuthSession | revokedAt/deviceLabel nullable; expiresAt bắt buộc. |
| Workshop | story/address, latitude/longitude, visitingHours, approvedById/approvedAt nullable; visitingEnabled=false, approvalStatus=PENDING. Không bắt buộc address như ZIP. |
| Artwork | theme/story/paperType/technique/displayPrice/coverUrl nullable; status=DRAFT; saleEnabled=false, stockQuantity=0. Không bắt buộc theme như ZIP. |
| Các bảng ảnh | alt nullable; sortOrder=0; storage key và URL bắt buộc. |
| ProductionBatch | startedAt/completedAt nullable; status=PLANNED, publicVisible=true. Không đổi thành DRAFT/private như ZIP. |
| ProductionStep | description nullable; occurredAt bắt buộc; sortOrder=0, chưa unique `(batchId, sortOrder)`. |
| Rfq | artworkId/description/requiredDate/deliveryAddress/referenceImageUrl và sentAt/acceptedAt/deliveredAt nullable; status=DRAFT, version=0. Không siết description/requiredDate như ZIP. |
| Bid / OrderAllocation | Bid.message nullable, Bid.status=SUBMITTED; OrderAllocation.status=ASSIGNED. |
| NewsPost | publishedAt nullable, isPublished=false. |
| Order / OrderItem | Order.note, expiresAt, idempotencyKey, requestFingerprint, confirmedAt, paidAt, cancelledAt, cancelReason nullable; metadata checkout mới do service cấp như mục 2. OrderItem không có scalar nullable. |

Giữ tên enum repo thay vì SUSPENDED, batch DRAFT, PAPER_PREPARATION, RFQ SENT_TO_ARTISANS/ARTISANS_BIDDING/BUYER_ACCEPTED, Bid.SELECTED hoặc Allocation.PLANNED của ZIP. Không nhận thay đổi timestamptz, UUID DB-generated, nullability, default, FK/index của 14 model cũ trong lần mở rộng này.

## 4. Quan hệ và 21 khóa ngoại

Gồm **17 FK kế thừa và 4 FK mới**. Mỗi dòng là một FK vật lý; inverse relation không tăng số FK. Hành vi xóa nền repo giữ theo schema/migration hiện có.

| Bảng con.field → bảng cha | Khi xóa cha |
|---|---|
| AuthSession.userId → User.id | Cascade |
| NewsPost.authorId → User.id | Restrict |
| Workshop.ownerId → User.id | Restrict; ownerId unique |
| Workshop.approvedById → User.id | SetNull; nullable |
| WorkshopImage.workshopId → Workshop.id | Cascade |
| Artwork.workshopId → Workshop.id | Cascade |
| ArtworkImage.artworkId → Artwork.id | Cascade |
| ProductionBatch.artworkId → Artwork.id | Cascade |
| ProductionStep.batchId → ProductionBatch.id | Cascade |
| ProductionStepImage.stepId → ProductionStep.id | Cascade |
| Rfq.buyerId → User.id | Restrict |
| Rfq.artworkId → Artwork.id | SetNull; nullable |
| RfqInvitation.rfqId → Rfq.id | Cascade |
| RfqInvitation.workshopId → Workshop.id | Cascade |
| Bid.rfqId → Rfq.id | Cascade |
| Bid.workshopId → Workshop.id | Cascade |
| OrderAllocation.bidId → Bid.id | Cascade; bidId unique |
| Order.buyerId → User.id — mới | Restrict |
| Order.workshopId → Workshop.id — mới | Restrict |
| OrderItem.orderId → Order.id — mới | Restrict |
| OrderItem.artworkId → Artwork.id — mới | Restrict |

User có 0..1 workshop; workshop có 0..N artwork; artwork có 0..N batch; batch có 0..N step. RFQ có 0..N invitation/bid; bid có 0..1 allocation. Order gắn đúng một buyer và một workshop. Về FK, order có thể có 0..N item; yêu cầu ít nhất một item phải kiểm tra ở nghiệp vụ.

FK `OrderItem.artworkId` bảo vệ lịch sử đơn: không xóa được tranh đã được tham chiếu, kể cả đơn đã hủy. [ArtworksService.remove](../../backend/src/modules/artworks/artworks.service.ts) hiện chuyển lỗi FK `P2003` thành HTTP 409 và chỉ dọn ảnh sau khi xóa DB thành công. ARTISAN có thể chuyển tranh sang `ARCHIVED` để ngừng trưng bày; không xóa OrderItem để vượt ràng buộc này.

## 5. Ràng buộc DB và kiểm tra service

| DB/schema đã biểu diễn | Điều DB/schema chưa tự bảo đảm |
|---|---|
| PK, kiểu dữ liệu, precision, nullability và enum. | Role buyer/owner/author, quyền người gọi; định dạng điện thoại; transition hợp lệ. |
| Unique email, Workshop.ownerId, các slug, batchCode, refreshTokenHash, storage key từng bảng ảnh. | Owner phải là ARTISAN; trạng thái user/xưởng; publication/approval khi public. |
| Unique invitation và bid `(rfqId, workshopId)`, allocation.bidId. | Invitation trước bid; bid đúng trạng thái; tổng phân bổ bằng quantity, không vượt offeredQuantity. Ba service send/submit/accept vẫn 501. |
| Order.orderCode và `(buyerId,idempotencyKey)` unique; OrderItem `(orderId,artworkId)` unique; 4 FK và index mới. | Key/fingerprint bắt buộc cho request mới, so sánh payload/replay; item cùng xưởng; ít nhất một item; tổng tiền đúng. |
| CHECK tồn >= 0, quantity > 0 và giá/tiền >= 0, loại NaN theo [migration sau review](NUMERIC_CONSTRAINTS.md); default cờ bán/tồn và trạng thái. | Giảm/hoàn kho nguyên tử, chống mua đồng thời, hủy idempotent, thanh toán có xác thực; không có trigger cho các quy tắc này. |

Giữ index nền repo, gồm Bid.workshopId và NewsPost.authorId; không thay toàn bộ bằng composite index của ZIP. Đối chiếu [schema](../../backend/prisma/schema.prisma) và [migration](../../backend/prisma/migrations/), không áp DDL độc lập song song với Prisma Migrate.

### 12 CHECK số liệu sau review PR #4

| Cột PostgreSQL | CHECK |
|---|---|
| `artworks.stock_quantity` | `>= 0`. |
| `production_batches.quantity`, `rfqs.quantity`, `bids.offered_quantity`, `order_allocations.allocated_quantity`, `order_items.quantity` | Mỗi cột `> 0`. |
| `artworks.display_price`, `bids.unit_price`, `orders.shipping_fee`, `orders.total_amount`, `order_items.unit_price`, `order_items.line_total` | Mỗi cột `>= 0` và khác `NaN`; riêng display_price vẫn cho phép NULL. |

Đây là CHECK trong SQL migration, không xuất hiện dưới dạng thuộc tính Prisma. Giá 0 được DB chấp nhận để tương thích dữ liệu/DTO; checkout bán trực tiếp vẫn phải kiểm `displayPrice > 0`. CHECK không tính `lineTotal`, không chứng minh tổng phân bổ hoặc thay thế transaction chống bán vượt tồn.

## 6. Hai luồng và trạng thái triển khai

**Đặt riêng có khung ứng dụng:** BUYER tạo RFQ → mời xưởng → ARTISAN bid → **BUYER accept kèm phân bổ** → sản xuất/giao. Giữ state machine/quyền D1; ADMIN không thay BUYER accept/phân bổ. `RfqsService.send`, `BidsService.submit`, `AllocationsService.accept` còn trả **501**. Xem [workflow D1](WORKFLOW.md), [RBAC](../security/RBAC.md).

**Mua trực tiếp mới có thiết kế dữ liệu:** tranh niêm yết → Order/OrderItem theo một xưởng. Thay đổi này chưa thêm module orders, checkout API/service, state machine đơn, thanh toán hay UI đặt đơn. Kiểm tra dự kiến khi triển khai gồm PUBLISHED + APPROVED + saleEnabled, displayPrice dương, đủ tồn, tính giá tại server và transaction giảm tồn. Đây là yêu cầu tiếp theo, không phải bảo đảm runtime hiện có.

D6 chốt trừ kho khi tạo PENDING, hạn xác nhận PENDING 24 giờ, giỏ một xưởng/đơn, shippingFee snapshot 30.000 VND và totalAmount gồm phí. Khi xưởng xác nhận BANK_TRANSFER, buyer có 24 giờ để thanh toán và ARTISAN thêm 48 giờ để ghi nhận khoản đã đối chiếu; hết grace, worker tự hủy đơn CONFIRMED còn UNPAID và hoàn kho. BUYER hủy PENDING; ARTISAN hủy PENDING/CONFIRMED chưa trả tiền; ADMIN có action hủy riêng trước DELIVERED khi chưa trả tiền và phải ghi lý do. Hủy lặp trả đơn hiện tại, hoàn kho đúng một lần. BANK_TRANSFER chỉ PROCESSING sau PAID; ARTISAN xác minh chuyển khoản/COD thủ công, server ghi paidAt. Đơn PAID/REFUNDED không tự hủy/hoàn tiền. Xem chính xác điều kiện và CAS trong [TRANSACTION_LOCKING](TRANSACTION_LOCKING.md).

ADMIN phải kiểm tra thực tế trước khi hủy; riêng SHIPPING cần xác minh khả năng thu hồi hàng/hoàn tồn trước khi gọi action. Backend không tự xác minh thời điểm ngân hàng nhận tiền; ARTISAN xác nhận thủ công trong hạn thanh toán cộng grace. Thuế, khuyến mãi, tính phí theo địa lý, cổng thanh toán, tracking/carrier và hoàn tiền tự động ngoài MVP. OrderAllocation vẫn là phần việc RFQ, không phải Order mua trực tiếp.

## 7. Migration và bàn giao D7

Giữ nguyên init 14 bảng và [migration thêm Orders](../../backend/prisma/migrations/20261205000100_add_direct_orders/migration.sql); thêm [migration chính sách D6](../../backend/prisma/migrations/20261205000200_d6_order_policy/migration.sql). D6 thêm 8 cột vào Orders, không đổi số bảng/FK; migration bảo toàn totalAmount cũ và phí lịch sử 0, metadata cũ nullable, default phí mới 30000. Không tự backfill thời hạn hoặc thông tin thanh toán không có bằng chứng.

Source hiện tại có **4 migration SQL** theo thứ tự: init → add_direct_orders → d6_order_policy → [numeric_constraints ngày 07/12](../../backend/prisma/migrations/20261207000100_numeric_constraints/migration.sql). Migration thứ tư thêm 12 CHECK trong một transaction, không đổi số bảng/FK/field và không sửa giá trị lịch sử. Nếu dữ liệu cũ vi phạm thì toàn bộ migration rollback; rà soát và xử lý dữ liệu theo [NUMERIC_CONSTRAINTS](NUMERIC_CONSTRAINTS.md) trước khi deploy. Dùng Prisma Migrate để giữ các CHECK, không thay bằng `db push`.

[PRISMA_SETUP](PRISMA_SETUP.md) và [kết quả kiểm tra D6–D7](VALIDATION_D6_D7.md) phân biệt kiểm tra source/SQL tạm với database dự án. [Biên bản D7](FREEZE_D7.md) và manifest chốt artifact/checksum; xác nhận nhóm, commit/PR và triển khai có trạng thái riêng. Không coi planned API hoặc ca kiểm thử chưa chạy là chức năng đã hoàn tất.
