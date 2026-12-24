# docs(db): hoàn thiện thiết kế 16 bảng và hồ sơ D1–D7

## Vấn đề và kết quả

Repo nền có 14 model và ba bước RFQ còn 501; tài liệu ZIP dùng một số quyền, enum và quy ước khác repo. Thay đổi này hoàn thiện hồ sơ tuần 1 trên cấu trúc repo, giữ generator Prisma ESM và mở rộng lên 16 bảng để chuẩn bị mua trực tiếp. D6 chốt các chính sách còn thiếu; D7 ghi snapshot có checksum để frontend/backend review trước Freeze.

## Thay đổi

- D1: nghiệp vụ ba role, inventory 57 operation, RBAC/IDOR, quyền theo owner và các gap G1–G6. BUYER chủ RFQ accept kèm phân bổ theo repo.
- D2–D5: schema 16 model/21 FK; thêm Order/OrderItem, saleEnabled và stockQuantity; migration tăng dần, ERD nguồn/PDF 7 trang, workflow và API contract.
- D6: Order 22 scalar; thêm shippingFee, deadline, key/fingerprint và timestamp thanh toán/hủy/xác nhận. Phí đơn mới 30.000 VND; PENDING UNPAID có 24h để xưởng xác nhận, buyer có 24h để chuyển khoản sau xác nhận, rồi xưởng có thêm 48h để ghi nhận tiền đã đối chiếu. Quá grace, worker hủy đơn chưa trả và hoàn kho. Migration giữ phí 0/tổng cũ và metadata nullable cho legacy.
- D6: đặc tả stock transaction, canonical idempotency, CAS/lock RFQ, cancel hoàn kho một lần, payment thủ công; API contract v0.4/OpenAPI 0.4.0 với 12 operation Orders planned.
- D6: upload 5 MiB/ảnh, quota/dimension/decode, Cloudinary private/proxy gate và durable cleanup; đồng bộ RBAC và ca nghiệm thu đích.
- D7: biên bản ERD/API, báo cáo kiểm tra, manifest SHA-256 và checklist trạng thái. Xác nhận nhóm được ghi riêng, không ký thay reviewer.
- Bỏ qua `/tmp/` trong Git để công cụ xuất PDF, cache và ảnh render tạm không đi vào PR.

## Validation đã chạy

- Prisma 7.10.1 format/validate đạt; đối chiếu giữ generator, scalar và enum cũ.
- Kiểm tĩnh OpenAPI: YAML không key trùng, 138 local refs hợp lệ, 12 operation/16 schema, enum khớp Prisma, response 20 Order scalar công khai + items, example và input sai theo JSON Schema đạt.
- Replay ba SQL trên PGlite 0.3.14 trong bộ nhớ: 16 bảng/21 FK/22 cột Order, phí/tổng legacy được giữ, default phí mới 30000, unique key theo buyer và smoke rollback đạt. Metadata cấu trúc cuối khớp SQL sinh từ Prisma, bỏ qua thứ tự vật lý của cột được ALTER ADD.
- Đối chiếu ERD XML: 155 scalar, 215 dòng cột có lặp, 21 FK/22 đường vẽ. Xuất PDF 7 trang và kiểm trực quan từng trang.
- Kiểm liên kết tài liệu và whitespace diff ở lượt bàn giao cuối; chi tiết tại [VALIDATION_D6_D7](database/VALIDATION_D6_D7.md).

## Phạm vi review và phần tiếp theo

TV1 review UI/payload/error, TV3 review DTO/guard/transaction/migration. [Biên bản D7](database/FREEZE_D7.md) ghi các xác nhận còn chờ và [manifest](database/FREEZE_MANIFEST.json) xác định artifact của snapshot.

PR này chuẩn bị thiết kế và migration source; không bổ sung controller/service Orders, không thay ba RFQ handler 501 hoặc runtime LocalStorageProvider. Chưa áp migration lên PostgreSQL 16 dự án; chưa chạy build/e2e, service/API concurrency hoặc Cloudinary/queue thật. 64 ca D1 +45 ca D6 vẫn Chưa chạy. PGlite chỉ là kiểm SQL cô lập, không chứng minh khóa hoặc nghiệp vụ runtime.

Khi triển khai, áp hai migration mới theo thứ tự sau init; không sửa init. Kiểm migration trên DB thử nghiệm, chạy các case RBAC/IDOR/stock/cancel/payment/upload và cập nhật bằng chứng trước phát hành. Các API planned ngoài Orders (ảnh RFQ, proof gate, change-password) được mô tả trong API_CONTRACT, không nằm trong OpenAPI Orders.
