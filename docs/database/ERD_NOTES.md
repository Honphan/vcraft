# Ghi chú đối chiếu ERD v1

Nguồn chuẩn là [schema Prisma](../../backend/prisma/schema.prisma); sơ đồ chỉnh sửa được nằm ở [ERD-v1.drawio](ERD-v1.drawio), bản xem/in là [ERD-v1.pdf](ERD-v1.pdf). Bản thiết kế giữ 14 model hiện có của repo và mở rộng thêm `Artwork.saleEnabled`, `Artwork.stockQuantity`, `Order`, `OrderItem`; tổng 16 bảng. D6 bổ sung 8 trường chính sách vào Order, không thêm bảng. Schema/ERD không có nghĩa API mua trực tiếp đã được cài đặt hoặc migration đã áp lên database dự án.

## Cách đọc sơ đồ

- Giữ 7 trang; trang 01 có đủ 16 thẻ bảng, trang 02–06 có thể lặp bảng tham chiếu, trang 07 dành cho mua trực tiếp. Có 21 FK khác nhau; đường workshop → artwork xuất hiện ở hai trang nên tổng đường vẽ là 22. Không cộng đường lặp thành FK mới.
- `PK`, `FK`, `UQ` là khóa chính, khóa ngoại, duy nhất; `FK/UQ` có cả hai. `?` sau kiểu là nullable; không có `?` là bắt buộc. `vc(n)` = varchar(n). Các thẻ tham chiếu chỉ hiện một phần cột, không phải bảng khác.
- `uuid` mô tả kiểu cột. ID dùng `@default(uuid())` của Prisma, không mặc định `gen_random_uuid()` trong PostgreSQL. `timestamp` mô tả DateTime theo repo, không tự thêm `@db.Timestamptz`. `required_date` vẫn là `@db.Date`.
- `created_at` dùng `@default(now())`; `updated_at` dùng `@updatedAt` do Prisma cập nhật, không phải trigger DB hay `@default(now())` tự thêm. Giữ generator `prisma-client` ESM và output của repo.
- Quan hệ orders → order_items theo FK cho phép 0..N; tối thiểu một dòng hàng là invariant cần service/transaction. FK không tự đảm bảo cùng xưởng, giá server, tổng tiền, quyền, tồn kho hay chuyển trạng thái.

## Nullability và mặc định theo schema

Bảng dưới liệt kê mọi cột nullable; các scalar không được liệt kê đều bắt buộc. Mặc định `id=uuid()` áp dụng cho cả 16 bảng. Mặc định thời gian chỉ liệt kê theo quy tắc trên và các cột được ghi riêng.

| Bảng | Cột nullable | Mặc định khác id/timestamps |
|---|---|---|
| `users` | Không | `status=ACTIVE`, `must_change_password=false` |
| `auth_sessions` | `revoked_at`, `device_label` | Không |
| `news_posts` | `published_at` | `is_published=false` |
| `workshops` | `story`, `address`, `latitude`, `longitude`, `visiting_hours`, `approved_by_id`, `approved_at` | `visiting_enabled=false`, `approval_status=PENDING` |
| `workshop_images` | `alt` | `sort_order=0` |
| `artworks` | `theme`, `story`, `paper_type`, `technique`, `display_price`, `cover_url` | `sale_enabled=false`, `stock_quantity=0`, `status=DRAFT` |
| `artwork_images` | `alt` | `sort_order=0` |
| `production_batches` | `started_at`, `completed_at` | `status=PLANNED`, `public_visible=true` |
| `production_steps` | `description` | `sort_order=0` |
| `production_step_images` | `alt` | `sort_order=0` |
| `rfqs` | `artwork_id`, `description`, `required_date`, `delivery_address`, `reference_image_url`, `sent_at`, `accepted_at`, `delivered_at` | `status=DRAFT`, `version=0` |
| `rfq_invitations` | Không | `invited_at=now()` |
| `bids` | `message` | `status=SUBMITTED` |
| `order_allocations` | Không | `status=ASSIGNED` |
| `orders` | `note`, `expires_at`, `idempotency_key`, `request_fingerprint`, `confirmed_at`, `paid_at`, `cancelled_at`, `cancel_reason` | `shipping_fee=30000`, `status=PENDING`, `payment_method=COD`, `payment_status=UNPAID` |
| `order_items` | Không | Không |


## Enum chuẩn

Không đổi các giá trị repo thành enum của ZIP. Ba enum đơn trực tiếp là phần bổ sung.

| Enum Prisma | Giá trị |
|---|---|
| `UserRole` | `ADMIN`, `ARTISAN`, `BUYER` |
| `UserStatus` | `PENDING`, `ACTIVE`, `LOCKED` |
| `WorkshopApproval` | `PENDING`, `APPROVED`, `REJECTED` |
| `ArtworkStatus` | `DRAFT`, `PUBLISHED`, `ARCHIVED` |
| `BatchStatus` | `PLANNED`, `IN_PROGRESS`, `COMPLETED` |
| `StepKind` | `WOODBLOCK_CARVING`, `PAPER_COATING`, `COLOR_PREPARATION`, `PRINTING`, `DRYING`, `FINISHING`, `OTHER` |
| `RfqStatus` | `DRAFT`, `SENT`, `BIDDING`, `ACCEPTED`, `IN_PRODUCTION`, `DELIVERED`, `CANCELLED` |
| `BidStatus` | `SUBMITTED`, `ACCEPTED`, `REJECTED`, `WITHDRAWN` |
| `AllocationStatus` | `ASSIGNED`, `IN_PRODUCTION`, `COMPLETED`, `CANCELLED` |
| `OrderStatus` | `PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPING`, `DELIVERED`, `CANCELLED` |
| `PaymentMethod` | `COD`, `BANK_TRANSFER` |
| `PaymentStatus` | `UNPAID`, `PAID`, `REFUNDED` |


## Unique và quan hệ FK

- Mỗi bảng có PK `id`. Các cột unique riêng: users.email; auth_sessions.refresh_token_hash; workshops.owner_id/slug; artworks.slug; production_batches.batch_code; cloudinary_public_id ở ba bảng ảnh; news_posts.slug; order_allocations.bid_id; orders.order_code.
- Unique ghép: rfq_invitations(rfq_id, workshop_id), bids(rfq_id, workshop_id), order_items(order_id, artwork_id), orders(buyer_id, idempotency_key). Key nullable cho legacy; checkout mới phải cấp key/fingerprint ở service. Index orders(status, expires_at) phục vụ expiry. **ProductionStep không có UNIQUE(batch_id, sort_order)**; giữ `sort_order @default(0)` và index batchId của repo.
- `workshops.owner_id UNIQUE` tạo user → xưởng là 0..1; role ARTISAN là kiểm tra service. `order_allocations.bid_id UNIQUE` tạo bid → allocation là 0..1.
- `onDelete` có dấu “mặc định” dưới đây là hành vi mặc định Prisma cho relation bắt buộc (Restrict) hoặc optional (SetNull); các Cascade/SetNull/Restrict ghi rõ trong schema được giữ nguyên. Không đổi cascade của 14 model cũ sang Restrict theo ZIP. Các FK mới của Order/OrderItem dùng Restrict tường minh. `onUpdate` không khai báo trong schema, dùng mặc định Cascade của Prisma.

| # | Cột FK → bảng cha | Null | onDelete |
|---|---|---|---|
| 1 | `auth_sessions.user_id` → `users.id` | Không | Cascade |
| 2 | `news_posts.author_id` → `users.id` | Không | Restrict (mặc định) |
| 3 | `workshops.owner_id` → `users.id` | Không | Restrict (mặc định) |
| 4 | `workshops.approved_by_id` → `users.id` | Có | SetNull (mặc định) |
| 5 | `workshop_images.workshop_id` → `workshops.id` | Không | Cascade |
| 6 | `artworks.workshop_id` → `workshops.id` | Không | Cascade |
| 7 | `artwork_images.artwork_id` → `artworks.id` | Không | Cascade |
| 8 | `production_batches.artwork_id` → `artworks.id` | Không | Cascade |
| 9 | `production_steps.batch_id` → `production_batches.id` | Không | Cascade |
| 10 | `production_step_images.step_id` → `production_steps.id` | Không | Cascade |
| 11 | `rfqs.buyer_id` → `users.id` | Không | Restrict (mặc định) |
| 12 | `rfqs.artwork_id` → `artworks.id` | Có | SetNull |
| 13 | `rfq_invitations.rfq_id` → `rfqs.id` | Không | Cascade |
| 14 | `rfq_invitations.workshop_id` → `workshops.id` | Không | Cascade |
| 15 | `bids.rfq_id` → `rfqs.id` | Không | Cascade |
| 16 | `bids.workshop_id` → `workshops.id` | Không | Cascade |
| 17 | `order_allocations.bid_id` → `bids.id` | Không | Cascade |
| 18 | `orders.buyer_id` → `users.id` | Không | Restrict |
| 19 | `orders.workshop_id` → `workshops.id` | Không | Restrict |
| 20 | `order_items.order_id` → `orders.id` | Không | Restrict |
| 21 | `order_items.artwork_id` → `artworks.id` | Không | Restrict |


## Giới hạn kiểm chứng

XML 7 trang có đủ 16 bảng và **155 scalar khác nhau**, hiển thị **215 dòng cột** gồm bảng lặp/tham chiếu. Order có 22 cột, OrderItem 6; 12 enum, 21 FK duy nhất, 22 đường vẽ vì workshop→artwork lặp ở trang 07. Nullability/default/kiểu cột theo schema; D6 không thay FK cũ.

`shipping_fee` dùng default 30000 cho đơn mới. Migration D6 giữ phí 0 và totalAmount lịch sử cho đơn trước D6. `expires_at`, key/fingerprint và timestamp nullable phục vụ legacy; service cấp giá trị bắt buộc cho luồng mới, không tự suy dữ liệu cũ. Chi tiết ở [quyết định D6](D6_DECISIONS.md).

Kết quả xuất PDF, kiểm tra từng trang và giới hạn SQL/runtime được ghi tại [VALIDATION_D6_D7](VALIDATION_D6_D7.md). PDF cũ người dùng cung cấp ở `docs/ERD.drawio.pdf` được giữ nguyên; bản bàn giao mới dùng `docs/database/ERD-v1.pdf` xuất từ XML hiện hành. Biên bản và checksum artifact nằm ở [FREEZE_D7](FREEZE_D7.md).
