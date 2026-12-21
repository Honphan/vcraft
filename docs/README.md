# Hồ sơ thiết kế vCraft tuần 1

**TV1 tích hợp giao diện** · [Danh sách API theo 9 màn hình](api/TV1_API_HANDOFF.md) · [OpenAPI hiện tại](api/openapi.yaml) · [Báo cáo kiểm thử backend](testing/BACKEND_TEST_REPORT.md)

Ngày cập nhật: **05/12/2026**. D1 đối chiếu nghiệp vụ và quyền truy cập tại commit `983dfa94b6a997739891508fd32f842c762ca921`; hồ sơ D2–D7 giữ **16 bảng** trên nhánh làm việc `Huyen/db-design`. Nguồn chuẩn là [schema Prisma](../backend/prisma/schema.prisma), [thiết kế database](database/DB_DESIGN.md) và [ERD nguồn](database/ERD-v1.drawio). [Biên bản D7](database/FREEZE_D7.md) ghi snapshot kỹ thuật, kết quả kiểm tra và phần review nhóm còn chờ xác nhận.

Thiết kế tuần 1 giữ generator ESM, enum và hành vi của 14 bảng cũ trong repo, bổ sung `orders`, `order_items`, `saleEnabled` và `stockQuantity` từ ZIP. Backend hiện đã triển khai Orders, gửi RFQ, chào giá và chấp nhận báo giá. Khi tích hợp, dùng tài liệu bàn giao TV1 ở trên.

## Tài liệu bàn giao

| Tài liệu | Nội dung và cách sử dụng |
|---|---|
| [Nghiệp vụ và luồng người dùng](database/WORKFLOW.md) | Phạm vi D1, ba vai trò, trạng thái tài khoản và xưởng, luồng RFQ, các quyết định xử lý khác biệt với ZIP. |
| [Ma trận RBAC và quyền sở hữu](security/RBAC.md) | Quyền theo endpoint, điều kiện sở hữu tài nguyên, phạm vi dữ liệu công khai và các giới hạn thực thi của baseline. |
| [Kịch bản kiểm tra RBAC và IDOR](security/SECURITY_CHECKLIST.md) | Dữ liệu chuẩn bị, thao tác của người dùng A/B, kết quả kỳ vọng và các trường hợp cần kiểm chứng khi triển khai. |
| [Thiết kế database](database/DB_DESIGN.md) | 16 bảng, 21 khóa ngoại, quan hệ, enum, mặc định và ràng buộc DB/service. |
| [ERD v1 nguồn](database/ERD-v1.drawio), [PDF](database/ERD-v1.pdf) và [ghi chú đối chiếu](database/ERD_NOTES.md) | Sơ đồ 7 trang, 16 bảng/155 scalar, quy ước nullable/default/FK; Order 22 field sau D6. |
| [Tích hợp Prisma](database/PRISMA_SETUP.md) | Giữ generator/config hiện có, migration tăng dần và các bước kiểm tra trước khi áp dụng DB. |
| [API contract](api/API_CONTRACT.md) và [OpenAPI Orders](api/openapi-orders.yaml) | Danh mục endpoint, quyền truy cập, dữ liệu gửi và phản hồi của đơn mua trực tiếp. |
| [Quyết định D6](database/D6_DECISIONS.md) | Phí 30.000 VND, hạn PENDING 24h, đối soát chuyển khoản 48h, thanh toán thủ công, quyền hủy và metadata legacy. |
| [Upload](api/UPLOAD_SPEC.md) | Giới hạn ảnh, private gate, Cloudinary, quota và cleanup/reconciliation. |
| [Transaction/locking](database/TRANSACTION_LOCKING.md) | RFQ aggregate CAS, stock, idempotency, cancel/payment/expiry và thứ tự khóa. |
| [Kết quả kiểm tra](database/VALIDATION_D6_D7.md) | Prisma, OpenAPI/ERD, SQL trên PGlite tạm; phân biệt bằng chứng tĩnh với kiểm thử runtime chưa chạy. |
| [Biên bản D7](database/FREEZE_D7.md) và [manifest](database/FREEZE_MANIFEST.json) | Phiên bản schema/ERD/API, checksum và danh sách reviewer cần xác nhận. |
| [Nội dung PR](PR_DESCRIPTION.md) | Tiêu đề và description chuẩn bị sẵn, không đồng nghĩa PR đã tạo. |

[Checklist tuần 1](database/WEEK1_TASKS.md) ghi trạng thái từng đầu ra. Schema D6 giữ 16 bảng và generator của repo. [Migration Orders](../backend/prisma/migrations/20261205000100_add_direct_orders/migration.sql) và [migration chính sách D6](../backend/prisma/migrations/20261205000200_d6_order_policy/migration.sql) nối tiếp init; không sửa lịch sử 14 bảng. Ba SQL đã được replay trên DB tạm trong bộ nhớ, chưa áp lên database dự án.

## Các quyết định đã chốt cho D1

> Phần còn lại ghi nhận lịch sử tuần 1. Mô tả lỗi 501 và bước phân bổ trong D1 đã được thay thế. Theo [API hiện tại](api/TV1_API_HANDOFF.md#admin), Buyer chọn báo giá rồi Admin phân bổ sản lượng.

| Chủ đề | Quyết định theo repo |
|---|---|
| Vai trò | Có ba vai trò `BUYER`, `ARTISAN`, `ADMIN`; khách chưa đăng nhập là trạng thái truy cập Public, không phải role thứ tư trong database. |
| Tự đăng ký | Public được đăng ký `BUYER` hoặc `ARTISAN`; BUYER được tạo ở trạng thái `ACTIVE`, ARTISAN ở trạng thái `PENDING`. Không tự đăng ký `ADMIN`. |
| Cấp tài khoản | ADMIN được cấp tài khoản qua API quản trị. Chính sách này tồn tại song song với tự đăng ký nghệ nhân chờ duyệt. |
| Xưởng | Một tài khoản nghệ nhân sở hữu tối đa một xưởng. Duyệt xưởng `APPROVED` kích hoạt chủ xưởng thành `ACTIVE`; từ chối xưởng không tự khóa tài khoản. |
| Quyền quản trị | ADMIN có các quyền được khai báo trong controller/service; không mặc định được dùng mọi API dành cho nghệ nhân hoặc buyer. |
| Đơn sỉ | BUYER tạo RFQ, mời xưởng, nhận bid, chọn một hoặc nhiều bid và phân bổ số lượng trong thao tác accept. Không tách thêm bước ADMIN phân bổ như ZIP. |
| Trạng thái | Giữ nguyên tên enum của repo, gồm `LOCKED`, `PLANNED`, `SENT`, `BIDDING`, `ACCEPTED`, `ASSIGNED`; không đổi sang các tên enum khác trong ZIP. |
| Phạm vi dữ liệu | Baseline D1 tại commit nền có 14 model. D2–D5 bổ sung hai bảng Orders, đưa schema hiện tại lên 16; các quyền API trong ma trận D1 vẫn phản ánh 57 thao tác đang có. |
| Quyền sở hữu | ID người thực hiện lấy từ JWT; tài nguyên con phải được kiểm tra cùng tài nguyên cha và chủ sở hữu. Chỉ biết UUID không tạo ra quyền truy cập. |
| Trạng thái triển khai | Gửi RFQ, nộp bid và accept/phân bổ có route nhưng service đang trả `501`. Quyền nghiệp vụ của ba bước được xác định theo controller, DTO và TODO của repo; chưa phải kết quả kiểm thử runtime. |

Nguồn đối chiếu: [đăng ký](../backend/src/modules/auth/auth.service.ts), [quản lý người dùng](../backend/src/modules/users/users.controller.ts), [duyệt xưởng](../backend/src/modules/workshops/workshops.service.ts), [accept và phân bổ](../backend/src/modules/allocations/allocations.controller.ts), [schema](../backend/prisma/schema.prisma).

## Nghiệm thu hồ sơ D1

- [x] Mô tả nhiệm vụ và phạm vi dữ liệu của cả ba vai trò.
- [x] Chốt đăng ký nghệ nhân chờ duyệt và quan hệ một nghệ nhân với một xưởng.
- [x] Xác định actor của các bước RFQ theo repo, kể cả những bước chưa cài đặt.
- [x] Có ma trận RBAC theo endpoint và điều kiện sở hữu tài nguyên.
- [x] Có kịch bản kiểm tra đọc, tạo, sửa, xóa, upload theo quyền của người dùng A/B.
- [x] Ghi rõ khác biệt giữa quy tắc nghiệp vụ, hành vi hiện tại và phần còn thiếu.

Các dấu hoàn thành trên xác nhận **nội dung hồ sơ D1 đã được lập**. Kết quả chạy kiểm thử được ghi riêng trong checklist bảo mật; D1 không xác nhận API đã vượt qua các kiểm thử đó hoặc nhóm đã ký duyệt.

## Bàn giao sang các ngày tiếp theo

| Giai đoạn | Phần cần tiếp tục |
|---|---|
| D2–D5 | Đã lập thiết kế 16 bảng, ERD và API contract; D6 cập nhật chính sách Orders và RFQ vào cùng bộ tài liệu. |
| D6 | Đã chốt schema, upload, locking/transaction, chính sách tiền/kho/thời hạn và ca nghiệm thu đích. |
| D7 | Đã chuẩn bị biên bản, manifest, bằng chứng kiểm tra, PDF và description PR; TV1/TV3 xác nhận review và merge còn chờ. |
| Triển khai | Hoàn thiện các service còn `501` và xử lý những giới hạn thực thi được ghi trong RBAC/checklist; cập nhật bằng chứng kiểm thử sau khi chạy. |

D1 hoàn thành hồ sơ theo baseline, D6 hoàn thành quyết định thiết kế. Bộ hồ sơ D7 đã sẵn review; chỉ ghi nhóm đã Freeze sau khi các reviewer xác nhận đúng phiên bản trong biên bản.
