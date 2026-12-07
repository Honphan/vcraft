# Kết quả kiểm tra hồ sơ D6–D7

**Ngày: 05/12/2026 (Asia/Bangkok).** Kiểm tra working tree trên `Huyen/db-design`, commit nền `983dfa94b6a997739891508fd32f842c762ca921`. Báo cáo này xác nhận tính nhất quán của source thiết kế và SQL trên môi trường cô lập; phần kiểm thử ứng dụng được ghi riêng bên dưới. [Kết quả có cấu trúc](validation-results.json) và [manifest bàn giao](FREEZE_MANIFEST.json) đi cùng [biên bản D7](FREEZE_D7.md).

## 1. Schema Prisma và giữ cấu trúc repo

| Phép kiểm đã chạy | Kết quả |
|---|---|
| Prisma **7.10.1** `format`, rồi `validate` | **Đạt**; schema hợp lệ. Validate dùng config cô lập, không đọc/ghi database dự án. |
| Đếm model/scalar/relation/enum | **16 model, 155 scalar, 21 FK, 12 enum**. Order 22 scalar, OrderItem 6. |
| So baseline Git với source hiện hành | Scalar và enum cũ giữ nguyên; generator `prisma-client`, output `../src/generated/prisma`, `moduleFormat=esm` giữ nguyên. |
| Unique/index D6 | Có unique `(buyerId,idempotencyKey)` và index `(status,expiresAt)`; cột nullable legacy và Decimal(14,2) theo thiết kế. |

CLI được ghim 7.10.1, chạy từ cache npm ngoài repo; không cập nhật package.json/lockfile hoặc cài dependency vào backend. Config kiểm tra chỉ trỏ schema cùng một URL giả `127.0.0.1:1`; validate và migrate diff từ schema không kết nối URL đó. Sau khi cài dependency dự án, lệnh chuẩn `npx prisma validate` từ thư mục backend được ghi ở [PRISMA_SETUP](PRISMA_SETUP.md).

## 2. SQL migration trong PostgreSQL tạm

Đã dùng **PGlite 0.3.14**, hai database tách biệt trong bộ nhớ, không truyền DATABASE_URL và không mount dữ liệu dự án. Replay theo thứ tự:

1. `20261201145203_init` — 14 bảng nền, giữ nguyên file.
2. `20261205000100_add_direct_orders` — mở rộng Artwork và thêm Orders/OrderItems.
3. `20261205000200_d6_order_policy` — thêm 8 cột Orders và hai index/unique mới.

| Phép kiểm SQL thực tế | Kết quả |
|---|---|
| Replay cả ba SQL và đọc catalog | **Đạt**: 16 bảng, 21 FK, 22 cột orders. |
| Chèn đơn trước D6 với totalAmount=100 rồi áp D6 | **Đạt**: totalAmount vẫn 100.00, shippingFee=0.00; deadline/key/fingerprint cũ null. |
| Chèn đơn sau D6, bỏ shippingFee trong INSERT | **Đạt**: default 30000.00. |
| Cùng buyer/key và buyer khác cùng key | **Đạt**: cùng buyer/key bị unique SQLSTATE 23505; buyer khác dùng cùng key được phép. |
| Smoke `BEGIN; UPDATE stock; ROLLBACK` | **Đạt**: stock khôi phục đúng giá trị trước transaction. Đây là SQL rollback cơ bản, không phải test checkout service. |
| So toàn bộ cấu trúc migration chain với SQL `prisma migrate diff --from-empty --to-schema … --script` | **Đạt**: cột/kiểu/nullable/default/độ dài/precision, PK/FK, index/unique và enum tương đương. Bỏ qua ordinal của cột vì ALTER ADD đặt cột mới cuối bảng. |

Đối chiếu cấu trúc dùng catalog `information_schema.columns`, `pg_constraint`, `pg_indexes` và `pg_enum` trên hai DB tạm: một DB từ migration chain, DB còn lại từ SQL Prisma sinh. Biến thể migration shippingFee=0 cho legacy rồi đặt default 30000 là chủ ý để không sửa tổng lịch sử; cấu trúc cuối vẫn khớp schema.

**Giới hạn:** PGlite không thay PostgreSQL 16 của dự án, Prisma migration engine, adapter-pg, connection pool hoặc hai session tranh khóa. Chưa chạy `migrate deploy/dev/status` lên database dự án. Kết quả unique và rollback SQL không chứng minh idempotency service, payment race, stock race, cleanup hoặc side effect ngoài DB đã đúng.

## 3. API contract và OpenAPI

Đã parse YAML bằng PyYAML 6.0.3 với kiểm key trùng; kiểm local ref và schema/example bằng jsonschema 4.26.0 (chuyển `nullable` OpenAPI 3.0 sang kiểu cho phép null khi kiểm JSON Schema).

| Phép kiểm tĩnh | Kết quả |
|---|---|
| Phiên bản và operation | OpenAPI 3.0.3, contract 0.4.0; **12 operation Orders**, operationId duy nhất, tất cả planned. |
| Local refs và path params | **138 refs** resolve được, placeholder ID có path parameter bắt buộc. |
| Schema và enum | **16 schema**; ba enum Orders khớp Prisma. Public Order =20 scalar +items, không có key/fingerprint; OrderItem=6 scalar. |
| Example và kiểm input sai | **8 example đạt**. Các ca schema từ chối giá/identity/key client, item field lạ, quantity 0/âm/lẻ/tràn Int, receiver trắng và money sai dấu/precision/range đạt. |
| Inventory source | **57 operation controller hiện hành**, khớp inventory baseline trong API_CONTRACT. Không cộng planned Orders/media/auth vào số này. |
| Ca bảo mật và namespace | Checklist giữ **64 ca D1 +45 ca D6 =109 ca**, ID duy nhất; trạng thái đều Chưa chạy. Case upload/locking cục bộ có namespace IMG/TX riêng. |

Các điều kiện phụ thuộc DB như cùng xưởng, quota, amount=total, BANK reference theo paymentMethod, fingerprint, quyền và race chỉ được đối chiếu trong contract; chưa được chứng minh bằng JSON Schema hoặc HTTP test. OpenAPI Orders không bao trùm route proof/reference/auth mới; những route đó được ghi trong API_CONTRACT/UPLOAD_SPEC/RBAC.

## 4. ERD nguồn và PDF

- XML có 7 trang, 16 bảng, 155 scalar duy nhất và 215 dòng field hiển thị gồm tham chiếu lặp; mọi field có metadata nullable khớp schema. 21 FK được biểu diễn bằng 22 đường vẽ.
- Xuất từ XML hiện hành bằng **draw.io Desktop 32.7.4 portable**, `-x -f pdf -a --crop -e`; không cài đặt ứng dụng hệ thống. Bản PDF có nhúng dữ liệu sơ đồ để mở lại bằng draw.io.
- Dùng Poppler render đủ **7 trang** ra PNG và kiểm trực quan từng trang: chữ tiếng Việt, cột, cardinality, đường quan hệ, header/footer và phần Order 22 field. Đã chỉnh nhãn quan hệ để không chồng chữ/cardinality hoặc bị card che.
- Bản bàn giao là [ERD-v1.pdf](ERD-v1.pdf), xuất từ [ERD-v1.drawio](ERD-v1.drawio). XML trong metadata PDF khớp source sau khi bỏ escape dấu ngoặc của exporter; text PDF có đủ 8 cột D6. PDF cũ `docs/ERD.drawio.pdf` do người dùng cung cấp được giữ nguyên, không thay bằng bản mới.

Hash XML/PDF cuối cùng ghi trong JSON kết quả và manifest. PDF đã kiểm hiển thị, không chỉ dựa vào trích text hoặc XML parse thành công.

## 5. Tài liệu và Git

Đã rà **369 liên kết tương đối/anchor, 93 bảng trong 17 file Markdown**, cùng whitespace diff; kết quả đạt. Không còn tham chiếu Order 14 field, API v0.3 hoặc chính sách “chờ D6” như thông tin hiện hành. Các nhắc D2 lịch sử hoặc baseline 14 bảng vẫn được giữ với ngữ cảnh rõ.

Working tree có thay đổi schema, hai migration mới, bộ tài liệu D1–D7 và PDF mới. Không sửa backend/src, frontend/src, package lock hoặc migration init trong tác vụ D6–D7. Không stage/commit/push/tạo PR; mô tả PR được chuẩn bị ở [PR_DESCRIPTION](../PR_DESCRIPTION.md). Manifest chỉ gồm artifact thiết kế, không gom file tạm hoặc PDF cũ người dùng đang chỉnh.

## 6. Chưa chạy và trách nhiệm nghiệm thu

| Hạng mục | Trạng thái/đầu việc tiếp theo |
|---|---|
| PostgreSQL 16 dự án, Prisma deploy, seed | Chưa áp/chạy; TV3 chạy trên DB thử nghiệm trước môi trường dùng chung. |
| Backend/frontend build, unit/e2e | Chưa chạy trong tác vụ thiết kế này; chạy khi tích hợp code/DTO/frontend. |
| HTTP RBAC/IDOR, ba RFQ 501, Orders | Chưa kiểm runtime; TV3 triển khai rồi chạy checklist, TV1 tích hợp UI. |
| Hai session tranh kho/accept/cancel/payment | Chưa chạy; cần PostgreSQL thật và kiểm rollback toàn aggregate/side effect. |
| Cloudinary private/proxy, queue/reconciliation | Chưa triển khai hoặc kiểm storage thật; không ghi Pass cho ca privacy/cleanup. |
| Review TV1/TV3 và phê duyệt Freeze | Chưa có xác nhận; điền bằng chứng thật ở biên bản D7 sau review. |

Kết quả trên hoàn thành bước kiểm tra hồ sơ kỹ thuật. TV2 giữ schema/ERD/contract đồng bộ; việc triển khai và nghiệm thu runtime nằm trong phạm vi Tuần 2 đã ghi tại [WEEK1_TASKS](WEEK1_TASKS.md).
