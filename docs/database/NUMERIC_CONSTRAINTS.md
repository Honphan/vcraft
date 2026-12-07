# Ràng buộc số sau review PR #4

Ngày cập nhật: 07/12/2026. Migration
[`20261207000100_numeric_constraints`](../../backend/prisma/migrations/20261207000100_numeric_constraints/migration.sql)
bổ sung kiểm tra tại PostgreSQL cho mọi INSERT/UPDATE, kể cả SQL trực tiếp.
Các migration D1–D6 đã áp dụng được giữ nguyên.

| Dữ liệu | Ràng buộc |
|---|---|
| `artworks.stock_quantity` | `>= 0`; hết hàng vẫn được lưu với tồn bằng 0. |
| `production_batches.quantity`, `rfqs.quantity`, `bids.offered_quantity`, `order_allocations.allocated_quantity`, `order_items.quantity` | `> 0`; từ chối cả 0 và số âm. |
| `artworks.display_price` | Nullable; nếu có giá thì `>= 0` và không phải `NaN`. |
| `bids.unit_price`, `order_items.unit_price`, `order_items.line_total`, `orders.shipping_fee`, `orders.total_amount` | `>= 0` và không phải `NaN`. |

Giữ giá 0 tương thích DTO hiện tại và dữ liệu lịch sử; điều kiện giá bán trực tiếp
phải dương, tổng tiền bằng tổng dòng cộng phí, kiểm tồn và giảm/hoàn kho nguyên tử
vẫn thuộc nghiệp vụ checkout. Migration này không bổ sung module Orders.
Prisma schema chưa biểu diễn CHECK nên phải dùng migration, không dùng `db push`
để thay thế triển khai migration này.

## Kiểm tra dữ liệu cũ trước khi áp dụng

Chạy truy vấn chỉ đọc sau trên database đích để tìm bản ghi cần xử lý:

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

Nếu có dữ liệu vi phạm, xác minh và sửa theo hồ sơ nghiệp vụ trước khi deploy.
Không tự đổi tồn âm thành 0, đổi quantity thành 1 hoặc tính lại giá/tiền lịch sử.
Migration chạy trong một transaction: nếu bất kỳ bản ghi cũ nào vi phạm CHECK,
toàn bộ migration thất bại và rollback, không để lại một phần constraint.
Nếu Prisma ghi nhận migration thất bại, sau khi sửa dữ liệu dùng
`npx prisma migrate resolve --rolled-back 20261207000100_numeric_constraints`
rồi chạy lại `npm run prisma:deploy` từ `backend/`.

Với dữ liệu hợp lệ, chạy `npm run prisma:deploy` trong `backend/` với
`DATABASE_URL` đúng môi trường. Giá/tiền/số lượng hợp lệ được giữ nguyên.

## Regression test

[`numeric-constraints.spec.ts`](../../backend/test/numeric-constraints.spec.ts)
replay các migration trên PGlite 0.3.14 trong bộ nhớ, seed dữ liệu hợp lệ trước
migration mới, rồi kiểm số âm, quantity 0, `NaN`, giá trị biên, giá nullable,
INSERT và việc rollback toàn bộ khi dữ liệu cũ không hợp lệ. Test chạy mặc định
trong `npm test`, không đọc/kết nối `DATABASE_URL` và không cần Postgres riêng.

```sh
# Từ backend/, chỉ chạy regression migration:
npm test -- test/numeric-constraints.spec.ts
```

Ngày 07/12/2026: **39/39 ca đạt** trên PGlite 0.3.14. Đây là kiểm thử SQL thực
trên engine PostgreSQL trong bộ nhớ; chưa xác nhận triển khai lên PostgreSQL 16
của dự án, Prisma migration engine hoặc tranh khóa nhiều session.
