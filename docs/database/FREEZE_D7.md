# Biên bản ERD/API — D7

**Ngày lập: 05/12/2026 (Asia/Bangkok).** Phạm vi: hồ sơ tuần 1 của TV2, từ D1 đến D7. Nhánh làm việc `Huyen/db-design`, commit nền `983dfa94b6a997739891508fd32f842c762ca921`. Các thay đổi thiết kế đang ở working tree, chưa có commit bàn giao hoặc PR được tạo bởi tác vụ này.

**Trạng thái: đã chuẩn bị snapshot kỹ thuật để review Freeze; chờ TV1/TV3 xác nhận nhóm.** Biên bản này ghi các quyết định thiết kế đã thống nhất giữa artifact, không tự ghi nhận chữ ký, kết quả chạy API hoặc phê duyệt merge. Sau khi reviewer xác nhận, ghi commit bàn giao và link PR vào mục 6.

## 1. Phiên bản bàn giao

| Artifact | Phiên bản/phạm vi |
|---|---|
| [Schema Prisma](../../backend/prisma/schema.prisma) | Snapshot schema **1.0.0**: 16 model, 155 scalar, 21 FK, 12 enum. Order 22 scalar, OrderItem 6. Giữ generator `prisma-client` ESM và output của repo. |
| [ERD nguồn](ERD-v1.drawio), [PDF](ERD-v1.pdf), [ghi chú](ERD_NOTES.md) | **ERD v1, revision D6/D7**; 7 trang, đủ 16 bảng. 22 đường vẽ tương ứng 21 FK vì một quan hệ tham chiếu lặp. |
| [API contract](../api/API_CONTRACT.md) | **v0.4**; inventory 57 operation baseline và hợp đồng đích D6 được ghi riêng. |
| [OpenAPI Orders](../api/openapi-orders.yaml) | OpenAPI **3.0.3**, contract **0.4.0**, 12 operation Orders **planned**. |
| [Workflow](WORKFLOW.md), [RBAC](../security/RBAC.md), [security cases](../security/SECURITY_CHECKLIST.md) | D1 theo baseline; phần D6 là đích triển khai, giữ mã G1–G6. 64 ca D1 và 45 ca D6 chưa chạy. |
| [Quyết định D6](D6_DECISIONS.md), [upload](../api/UPLOAD_SPEC.md), [locking](TRANSACTION_LOCKING.md) | Chính sách đã chốt ở mức thiết kế; dùng làm điều kiện triển khai và nghiệm thu Tuần 2. |
| [Prisma/migration](PRISMA_SETUP.md) | Init giữ nguyên; thêm migration Orders và migration D6, tổng 3 SQL theo thứ tự. |
| [Kết quả kiểm tra](VALIDATION_D6_D7.md), [manifest](FREEZE_MANIFEST.json) | Bằng chứng source/SQL tạm/PDF và SHA-256 của artifact bàn giao. |
| [Checklist tuần 1](WEEK1_TASKS.md), [mô tả PR](../PR_DESCRIPTION.md) | Trạng thái bàn giao và nội dung chuẩn bị để tạo PR. |

Manifest xác định chính xác bytes của snapshot, gồm schema, migration, ERD/PDF, contract và tài liệu liên quan. Manifest không chứa chính nó, biên bản này hoặc mô tả PR để tránh phụ thuộc checksum vòng. SHA-256 manifest được ghi ở mục 7 sau lượt kiểm tra cuối. Thay artifact trong manifest phải cập nhật hash, chạy lại kiểm tra liên quan và yêu cầu reviewer xác nhận snapshot mới.

## 2. Các quyết định được khóa trong thiết kế

| Chủ đề | Quyết định Freeze đề xuất |
|---|---|
| Phạm vi và quyền | 16 bảng theo yêu cầu, giữ quy ước repo. BUYER chủ RFQ accept kèm phân bổ; ADMIN chỉ dùng quyền được khai báo, không có quyền kế thừa mọi route. |
| RFQ | Giữ enum/đồ thị repo; aggregate RFQ dùng khóa và CAS/version, bao gồm sửa nháp, submit/withdraw bid và tiến độ allocation. Nháp đích D6 thêm version. |
| Checkout và tiền | Một xưởng/đơn; giá lấy từ DB, snapshot Decimal; shippingFee **30.000 VND/đơn mới**; totalAmount gồm phí. Tạo PENDING và trừ tồn trong cùng transaction. |
| Idempotency | Bắt buộc Idempotency-Key theo buyer; SHA-256 payload chuẩn hóa. Tạo mới 201, replay khớp 200, khác payload 409; không trừ kho lại. |
| Thời hạn | PENDING UNPAID hết hạn sau **24 giờ** và hoàn kho một lần. CONFIRMED BANK_TRANSFER UNPAID sau **48 giờ từ confirmedAt** cần rà soát thủ công, không tự hủy. |
| Thanh toán | COD ghi thực thu tại DELIVERED; BANK_TRANSFER ghi tại CONFIRMED sau đối soát thực tế, rồi mới PROCESSING. ARTISAN owner xác nhận qua action riêng; replay PAID hợp lệ giữ paidAt. Không tích hợp tự động ngân hàng/hoàn tiền. |
| Hủy | BUYER: PENDING; ARTISAN owner: PENDING/CONFIRMED; ADMIN: trước DELIVERED qua route riêng và có lý do. Mọi hủy thường chỉ UNPAID, gửi expectedStatus; CANCELLED replay 200, không hoàn kho lần hai. SHIPPING cần ADMIN kiểm tra khả năng thu hồi trước xử lý. |
| Upload và privacy | 5 MiB/ảnh, 5 ảnh/request; tổng workshop/artwork 10, step 6, RFQ 1. MIME thực/decode, 400–6000 px mỗi chiều, ≤20 MP. Cloudinary private và backend gate cho proof/reference; cleanup/reconciliation bền vững. |
| Tương thích dữ liệu | Migration D6 giữ shippingFee=0 và tổng lịch sử của đơn cũ; default mới 30000. Không suy deadline/key/payment timestamp cho legacy. Không thêm bảng thứ 17. |

Các giới hạn, payload/error cụ thể và thuật toán chuẩn hóa nằm trong tài liệu tương ứng; bảng này không thay contract. [Hướng dẫn D6 được cung cấp](https://chatgpt.com/share/6b13a773-43ac-83ec-ab95-e93cda025f71) đã được đối chiếu: giữ BUYER accept, route `/workshops/me/images`, mã gap G1–G6 và phân công TV1 frontend/TV3 backend/TV2 database. Thêm confirmedAt để mốc 48 giờ ổn định, tách khỏi updatedAt.

## 3. Kết quả kiểm tra và điều kiện review

- Prisma 7.10.1 format/validate đạt; giữ nguyên scalar cũ, enum cũ và generator so với commit nền.
- OpenAPI/YAML, local refs, enum, public DTO, example và các input sai đã được kiểm tĩnh; 12 operation Orders chưa đăng ký runtime.
- Ba SQL migration đã replay trên PGlite 0.3.14 trong bộ nhớ: 16 bảng/21 FK, giữ phí/tổng legacy, default phí mới, unique key theo buyer và smoke rollback đạt. Cấu trúc cuối tương đương SQL Prisma sinh từ schema.
- ERD XML và PDF 7 trang được đối chiếu; kết quả kiểm trực quan cuối được ghi tại [VALIDATION_D6_D7](VALIDATION_D6_D7.md).
- Liên kết nội bộ và diff whitespace được kiểm ở lượt bàn giao cuối. Chi tiết và giới hạn từng phép kiểm nằm trong báo cáo, không thay bằng chứng API/DB dự án.

Không áp migration lên database dự án; chưa chạy build/e2e, API/RBAC/IDOR, concurrency, private delivery hoặc worker thật. Ba RFQ handler send/submit/accept vẫn 501; Orders chưa có controller/module/service. Các ca trong checklist vẫn **Chưa chạy**. Những mục này chuyển sang triển khai Tuần 2, không được đổi thành Pass chỉ vì schema/contract đã hợp lệ.

## 4. Bàn giao triển khai và thay đổi sau snapshot

| Chủ sở hữu | Việc tiếp theo |
|---|---|
| TV1 — Frontend | Review form/response/error, fee/expiry, key checkout, CAS/version; xử lý private image URL và change-password flow khi backend có API. |
| TV3 — Backend | Review transaction/guard/DTO và migration; triển khai Orders, ba 501 RFQ, G1–G6, upload/private queue; chạy test PostgreSQL 16 và nghiệm thu các case đích. |
| TV2 — Database/tài liệu | Duy trì schema/ERD/migration/contract; cập nhật manifest và bằng chứng khi có thay đổi được review. |

Thay field/enum/FK, payload/status code, quyền/visibility, tiền/kho/thời hạn sau snapshot phải có thay đổi được mô tả trong PR, cập nhật các artifact liên quan và xác nhận TV1/TV3. Không sửa migration đã áp ở môi trường dùng chung; thêm migration tăng dần. Chưa merge hoặc áp DB chỉ dựa trên việc tồn tại biên bản này.

**Điều chỉnh chính sách sau snapshot D7:** với BANK_TRANSFER, buyer có 24 giờ từ lúc ARTISAN xác nhận đơn để thanh toán; sau hạn đó ARTISAN có thêm 48 giờ để ghi nhận khoản đã đối chiếu. Hết grace, worker tự hủy đơn CONFIRMED còn UNPAID và hoàn kho. Quy tắc hiện hành được mô tả trong [API contract](../api/API_CONTRACT.md), [D6 decisions](D6_DECISIONS.md) và [transaction locking](TRANSACTION_LOCKING.md); bảng Freeze ở mục 2 và manifest vẫn là hồ sơ lịch sử, không phải trạng thái approval mới.

## 5. Phần ngoài MVP

Cổng thanh toán và xác minh ngân hàng tự động, hoàn tiền/đổi trả tự động, carrier/tracking, malware scan chuyên dụng, audit nâng cao và load test/alert nâng cao được hoãn. Kiểm quyền, magic/decode ảnh, quota, private gate, durable cleanup/receipt tối thiểu, stock và CAS vẫn bắt buộc khi triển khai; không dùng mục hoãn để bỏ qua chúng.

## 6. Xác nhận và liên kết bàn giao

| Nội dung | Trạng thái/bằng chứng |
|---|---|
| Chuẩn bị hồ sơ kỹ thuật TV2 | Đã chuẩn bị theo yêu cầu người dùng; bằng chứng tại báo cáo và manifest. |
| Review TV1 — frontend | **Chưa có xác nhận**; ghi người review, ngày và comment/PR sau khi nhận thực tế. |
| Review TV3 — backend | **Chưa có xác nhận**; ghi người review, ngày và comment/PR sau khi nhận thực tế. |
| Commit bàn giao | Chưa tạo; hiện là working tree trên commit nền nêu đầu biên bản. |
| PR và merge | Chưa tạo/merge; description đã chuẩn bị tại `docs/PR_DESCRIPTION.md`. |
| Freeze được nhóm xác nhận | **Chưa xác nhận**. Sau review, điền commit/PR và ngày chốt đúng snapshot, không ký thay reviewer. |

## 7. Dấu vân tay manifest

SHA-256: `562221ccd2befb85870ac264e343cc4a6298ebbf3a6571e78b142f878fd2124c`.
