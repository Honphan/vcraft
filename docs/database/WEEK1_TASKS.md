# Checklist nhiệm vụ Thành viên 2 — Tuần 1

**Cập nhật: 05/12/2026. Baseline D1: commit `983dfa9`, nhánh `Huyen/db-design`.** Khi ZIP khác repo, giữ actor, enum, quyền, generator và cấu trúc hiện có của repo; phần mua trực tiếp là mở rộng thiết kế, không phải hành vi API đã triển khai.

**Đầu ra tuần 1 là hồ sơ kỹ thuật sẵn sàng review.** Đặc tả D6 đã chốt ở mức thiết kế; D7 chuẩn bị hồ sơ review, không tự tạo chữ ký duyệt. Prisma format/validate và replay SQL in-memory là bằng chứng kỹ thuật có phạm vi riêng, không xác nhận DB dự án đã migrate hoặc API đã chạy. Đọc [WORKFLOW](WORKFLOW.md), [DB_DESIGN](DB_DESIGN.md), [D6_DECISIONS](D6_DECISIONS.md), [VALIDATION_D6_D7](VALIDATION_D6_D7.md), [FREEZE_D7](FREEZE_D7.md), [RBAC](../security/RBAC.md) và [checklist kiểm thử](../security/SECURITY_CHECKLIST.md).

## 1. Lịch và trạng thái bàn giao

| Ngày | Công việc theo lịch | Artifact trong repo | Mức hoàn thành và điều kiện nghiệm thu |
|---|---|---|---|
| **D1** | Nghiệp vụ 3 vai trò, RBAC và ownership/IDOR; một artisan tối đa một workshop | [WORKFLOW](WORKFLOW.md), [RBAC](../security/RBAC.md), [SECURITY_CHECKLIST](../security/SECURITY_CHECKLIST.md) | **Giữ baseline**: 57 operation và 64 case D1; phân biệt guard, owner, visibility và 3 handler 501. Không đổi các case thành Pass. |
| **D2** | Thiết kế bảng, PK/FK/UQ, cardinality, nullability và giới hạn dữ liệu | [Schema](../../backend/prisma/schema.prisma), [DB_DESIGN](DB_DESIGN.md), [PRISMA_SETUP](PRISMA_SETUP.md) | **Đã đồng bộ D6**: 16 model/21 FK, Order 22 scalar, OrderItem 6; giữ cấu trúc phần cũ. Prisma CLI 7.10.1 format/validate Pass; DB dự án chưa áp migration. |
| **D3** | Hoàn thiện ERD và đối chiếu schema | [ERD chỉnh sửa được](ERD-v1.drawio), [bằng chứng](VALIDATION_D6_D7.md) | **Có ERD và bản export 7 trang** bằng draw.io 32.7.4; cấu trúc theo schema. Kết quả kiểm nguồn/hình ảnh cuối cùng ghi riêng ở VALIDATION, không coi export là ký duyệt nhóm. |
| **D4** | API contract actor/route/payload/status/response/error | [API_CONTRACT v0.4](../api/API_CONTRACT.md), [OpenAPI Orders v0.4.0](../api/openapi-orders.yaml) | **Đã cập nhật hợp đồng**: 57 operation hiện hành giữ riêng; 12 operation Orders planned, không phải controller đã chạy. Có input/output/error/auth/pagination và policy D6; cần TV1/TV3 review. |
| **D5** | State RFQ/Orders, actor/guard/action/version/response | [WORKFLOW mục 6–9](WORKFLOW.md#6-rfq-chào-giá-và-phân-bổ-giữ-nghiệp-vụ-repo), [RBAC](../security/RBAC.md) | **Đã đồng bộ đích D6**: BUYER accept+phân bổ; RFQ aggregate CAS và đồng bộ allocation; Order giữ kho/idempotency/actor cancel/payment. Runtime vẫn có 3 RFQ handler 501 và chưa có Orders. |
| **D6** | Upload/private media, transaction/locking, chống overselling, retry/restock | [D6_DECISIONS](D6_DECISIONS.md), [UPLOAD_SPEC](../api/UPLOAD_SPEC.md), [TRANSACTION_LOCKING](TRANSACTION_LOCKING.md), [VALIDATION](VALIDATION_D6_D7.md) | **Đã có đặc tả và bằng chứng kỹ thuật**: phí 30k, mốc 24h/48h, idempotency, cancel/payment, G1–G6 và 45 case D6 Chưa chạy. Cả 3 SQL migration chạy trên PGlite 0.3.14 in-memory: 16 bảng/21 FK/22 field Order; chưa áp DB dự án hoặc chạy API tests. |
| **D7** | Hồ sơ review, phiên bản ERD/API và bàn giao | [FREEZE_D7](FREEZE_D7.md), [VALIDATION_D6_D7](VALIDATION_D6_D7.md), [chỉ mục](../README.md) | **Chuẩn bị review, chưa ký duyệt nhóm**: ghi artifact/version/bằng chứng và giới hạn; TV1 Frontend, TV3 Backend xác nhận thực tế. Không tự ghi commit/push/PR hoặc phê duyệt như đã xảy ra. |

## 2. Các quyết định giữ nguyên từ D1

- Public tự đăng ký BUYER hoặc ARTISAN; ARTISAN mới PENDING, không tự đăng ký ADMIN. Role và status độc lập; global JWT hiện chưa enforce user ACTIVE.
- ADMIN có quyền đúng các controller/service khai báo, không có override ngầm vào route BUYER/ARTISAN.
- **BUYER chủ RFQ chọn bid và phân bổ lượng trong cùng `/accept`**, không tách bước ADMIN phân bổ. ADMIN đọc RFQ theo ID và đổi target status được cấp; list bids của RFQ vẫn BUYER-only.
- Giữ enum hiện hành: RFQ SENT/BIDDING/ACCEPTED; Bid.ACCEPTED; Allocation.ASSIGNED và CANCELLED; giữ các enum khác theo repo. Không đưa tên enum khác từ ZIP vào schema mới.
- Giữ generator/UUID/timestamp/nullability và FK của phần cũ; thêm quan hệ Orders mới theo thiết kế. Batch publicVisible vẫn mặc định true. Schema chuẩn nằm trong `backend/prisma`, không tạo `apps/api` song song.
- `order_allocations` là phần việc từ bid của RFQ; **không phải** `order_items`. Đơn trực tiếp không phụ thuộc RFQ/bid.
- Tài liệu phải tách “đã có guard/owner/code”, “TODO 501”, “planned” và “đã chạy test”; không thay trạng thái này bằng nhau.

## 3. Hồ sơ đã chuẩn bị và việc còn lại

- [x] API v0.4: prefix `/api`, inventory 57 operation và actor/enum/response baseline giữ đúng repo; 12 Orders operation planned và route media/auth mới ghi riêng.
- [x] D6: một xưởng/đơn, server snapshot giá + phí 30000, giữ kho khi PENDING; header idempotency, replay 200/payload khác 409; CAS và restock một lần.
- [x] D6: PENDING UNPAID hết hạn 24h; CONFIRMED BANK UNPAID sau 48h rà soát thủ công; quyền buyer/artisan/admin cancel rõ ràng, PAID/REFUNDED không tự hủy/hoàn tiền.
- [x] D6: artisan owner xác nhận BANK khi CONFIRMED hoặc COD khi DELIVERED; amount khớp tổng, BANK reference bắt buộc, paidAt atomic; không tích hợp ngân hàng tự động.
- [x] D6: UPLOAD_SPEC chốt 5 MiB/5 file, quota/pixel/decode/private proxy, RFQ upload DRAFT+version, cleanup/reconciliation ngoài 16 bảng.
- [x] D6: RFQ aggregate CAS, owner/invitation, đồng bộ allocation; G1–G6 có owner và acceptance; 45 case D6 đều Chưa chạy.
- [x] Kiểm kỹ thuật đã ghi nhận: Prisma 7.10.1 format/validate; replay 3 SQL migration trên PGlite 0.3.14 in-memory cho 16 bảng/21 FK/22 field Order. Không áp DB dự án.
- [x] Hồ sơ D7: biên bản, manifest SHA-256, PDF 7 trang, báo cáo kiểm tra và description PR đã chuẩn bị; kiểm tra liên tài liệu/render ghi tại VALIDATION_D6_D7.
- [ ] TV1/TV3 review artifact cuối và ghi xác nhận vào FREEZE_D7; điền commit/PR khi có thực tế, không ký thay nhóm.
- [ ] Tuần 2: TV3 triển khai API/guard/transaction/upload/job và TV1 tích hợp UI; áp migration/seed/build trên môi trường được xác định rồi chạy API/RBAC/IDOR/concurrency.
- [ ] Chỉ chuyển từng case từ Chưa chạy sau khi có commit/môi trường/request/kết quả thực tế; kết quả PGlite hoặc schema hợp lệ không thay API test.

## 4. Bằng chứng và giới hạn hiện tại

| Loại bằng chứng | Ghi nhận |
|---|---|
| Hồ sơ D1 | Đã có workflow, RBAC và case IDOR theo baseline; không thay đổi các hạn chế runtime đã liệt kê. |
| Thiết kế D6 / ERD | Canonical schema 16 model/21 FK; Order 22 scalar, OrderItem 6. ERD export 7 trang; bằng chứng kiểm cuối theo [VALIDATION](VALIDATION_D6_D7.md). |
| API v0.4 | OpenAPI 3.0.3 v0.4.0 có 12 Orders operation planned; 57 hiện hành giữ nguyên. Hợp đồng có policy D6, chưa phải runtime hoặc xác nhận nhóm. |
| Prisma / SQL cô lập | CLI 7.10.1 format/validate **Pass**; 3 SQL migration replay thành công trên **PGlite 0.3.14 in-memory**, xác nhận 16 bảng/21 FK/22 field Order. **Chưa áp DB dự án, seed/build**; xem [PRISMA_SETUP mục 6](PRISMA_SETUP.md#6-kết-quả-kiểm-tra-source-ngày-05122026). |
| Test auth/RBAC/IDOR/RFQ/checkout/concurrency | **Chưa chạy**; các case thiết kế trong checklist không phải kết quả Pass. |
| Phê duyệt nhóm, commit/push/PR | **Chưa ghi nhận**; không ghi công việc dự kiến thành công việc đã thực hiện. |

## 5. Phân công phối hợp

- **TV1 (Frontend):** review field/query/response; triển khai giỏ một xưởng, fee server, Idempotency-Key, xử lý 409 và auth/mustChangePassword/private media theo contract. Không dùng mock checkout thành công làm bằng chứng ghi DB.
- **TV3 (Backend):** review và triển khai DTO/role/owner, ba handler RFQ 501, aggregate CAS, 12 Orders operation, stock/payment/cancel/expiry, upload private và receipt/cleanup bền vững theo policy đã chốt.
- **TV2 (DB/tài liệu):** duy trì schema/3 migration/ERD/state/API/RBAC, bằng chứng SQL cô lập và hồ sơ D7. Khi có xung đột hướng dẫn, ghi quyết định theo repo; không tự xác nhận DB triển khai hoặc phê duyệt thay TV1/TV3.

Khi artifact D6/D7 thay đổi, cập nhật trạng thái và bằng chứng ở đây cùng [WORKFLOW](WORKFLOW.md), [VALIDATION](VALIDATION_D6_D7.md) và [FREEZE_D7](FREEZE_D7.md). Hồ sơ sẵn review không đồng nghĩa đã ký duyệt, deploy hoặc hoàn thành kiểm thử runtime.
