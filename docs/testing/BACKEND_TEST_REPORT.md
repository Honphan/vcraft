# Báo cáo kiểm thử backend vCraft

**Kết quả ngày 22/12/2026 theo giờ Việt Nam** · 25/25 ca bắt buộc đạt, không có ca backend thất bại. Bộ E2E còn có 7 ca bổ sung về health, đăng ký, JWT, Swagger, xưởng khác, hủy bởi Admin và duyệt xưởng sau khóa tài khoản.

## Môi trường và phạm vi

- Windows, Node 24.22.0, npm 11.19.1, Vitest 4.1.12, NestJS Express, Supertest, Prisma và PostgreSQL 16.16. Dùng database riêng `vcraft_test`, không dùng database phát triển.
- Mỗi file E2E tạo schema ngẫu nhiên `e2e_*`, áp dụng các migration và kiểm tra current_schema. [Bộ test PostgreSQL](../../backend/test/orders.postgres.spec.ts) dùng schema `orders_pg_test_*`, hai connection có PID khác nhau và một connection điều phối khóa để kiểm tra các transaction thực sự chồng lấn. Số schema thử nghiệm còn lại sau khi chạy là 0.
- [Thiết lập E2E](../../backend/test/e2e-context.ts) nạp AppModule, global guards, DTO và ValidationPipe thật. JWT được ký bằng khóa thử với ID người dùng đã lưu. Bộ test PostgreSQL hiện có còn đăng nhập qua HTTP. Prisma không bị mock. Thay storage bằng Map để đếm số file đã lưu và đã xóa, dùng thư mục tạm cho biên nhận. Không gọi Cloudinary thật trong đợt E2E này.
- Kiểm thử ORD-10 đặt expiresAt trong quá khứ và gọi worker thật hai lần. Không chờ 24 giờ. UP-05 sử dụng CHECK constraint tạm trên bảng ảnh trong schema riêng và gỡ bằng finally.

## Kết quả lệnh

| Lệnh trong backend | Kết quả quan sát |
|---|---|
| `npm run test` với ORDERS_TEST_DATABASE_URL | 17 file đạt, 377 ca đạt, 1 bỏ qua, 22,91 giây |
| `npm run test:e2e` với TEST_DATABASE_URL | 7 file đạt, 32 ca đạt, 30,45 giây |
| `npm run build` | Nest build thành công |
| `npm run lint` và `npx tsc -p tsconfig.json --noEmit` | Đạt |
| `npm run openapi` | Build và xuất 79 thao tác, 30 schema. Sáu thao tác multipart. Swagger UI, JSON và YAML trả 200 khi test và 404 ở cấu hình production |

Sau khi áp dụng cả 6 migration trên vcraft_test, bản build NestJS chạy ở cổng 3000 trả 200 cho `/api/health`, `/api/docs`, `/api/docs-json` và `/api/docs-yaml`. Bản JSON có 65 thao tác yêu cầu Bearer JWT trong tổng số 79. Backend thử nghiệm đã dừng sau khi kiểm tra.

Ca bị bỏ qua dùng React với `ORDERS_TEST_UI=1`, nằm ngoài phạm vi backend. Các thông báo lỗi chủ động tạo khi kiểm thử rollback, retry hoặc dọn ảnh không phải lỗi của test runner.

## Đơn mua trực tiếp

[Đơn hàng](../../backend/test/orders.e2e-spec.ts) · [Đơn hàng đồng thời](../../backend/test/orders-concurrency.e2e-spec.ts)

| ID | Kết quả | Bằng chứng kiểm tra |
|---|---|---|
| ORD-01 | Đạt | 400 khi gửi unitPrice trong item hoặc role và paymentStatus ở cấp đơn. 0 đơn, tồn 10 |
| ORD-02 | Đạt | Số lượng −1 trả 400. Không có đơn, tồn 10 |
| ORD-03 | Đạt | Buyer khác và chủ xưởng khác nhận 404. Chủ đơn, chủ xưởng và Admin nhận 200. Đọc lại đúng buyerId và workshopId |
| ORD-04 | Đạt | Mua 11 khi còn 10 trả 409. Không tạo đơn, không trừ kho |
| ORD-05 | Đạt | Hai Buyer, hai khóa, một sản phẩm cuối. HTTP 201 và 409. Số đơn tăng đúng 1, ID khớp phản hồi thắng, một dòng số lượng 1, tồn 0 |
| ORD-06 | Đạt | Mua 2 đưa tồn 10 xuống 8. Hai request hủy cùng trả 200, một đơn CANCELLED, tồn 10 |
| ORD-07 | Đạt | Hủy và xác nhận cùng lúc cho 200 và 409. Kiểm tra CANCELLED với tồn 10 hoặc CONFIRMED với tồn 8 theo request thắng |
| ORD-08 | Đạt | Cùng khóa, cùng body cho 201 rồi 200 với phản hồi giống nhau. Một đơn, tồn 8 |
| ORD-09 | Đạt | Một trong hai tranh hết hàng trả 409. Không lưu đơn hay dòng hàng, hai số tồn giữ nguyên 10 và 0 |
| ORD-10 | Đạt | Hai lần quét đơn quá hạn cho CANCELLED, UNPAID và tồn đúng 10 |

## RFQ và phân bổ

[RFQ](../../backend/test/rfqs.e2e-spec.ts) · [RFQ đồng thời](../../backend/test/rfqs-concurrency.e2e-spec.ts)

| ID | Kết quả | Bằng chứng kiểm tra |
|---|---|---|
| RFQ-01 | Đạt | Xưởng không được mời nhận 403. RFQ vẫn SENT v1, chưa có bid |
| RFQ-02 | Đạt | Sửa bản đã gửi trả 409. Giữ 10 sản phẩm, SENT v1 |
| RFQ-03 | Đạt | Chỉ một trong sửa và gửi cùng v0 thành công. Đọc lại version 1, số lượng và số lời mời khớp bên thắng |
| RFQ-04 | Đạt | Rút thắng cho BIDDING và WITHDRAWN. Chọn thắng cho ACCEPTED ở cả RFQ và bid. Bên còn lại nhận 409. Cả hai kịch bản đều v3, chưa phân bổ |
| RFQ-05 | Đạt | Hai lần chấp nhận cùng v2 cho 201 và 409. Một bid ACCEPTED, v3, chưa có allocation |
| RFQ-06 | Đạt | Buyer không được tự chia số lượng. Admin chia 9 hoặc 11 cho yêu cầu 10 nhận 400, v3 không đổi. Chia 10 trả 201, v4, đúng một dòng. Không thể bắt đầu sản xuất trước khi phân bổ |

## Upload và bảo mật

[Ảnh](../../backend/test/upload.e2e-spec.ts) · [Quyền và trạng thái](../../backend/test/security.e2e-spec.ts)

| ID | Kết quả | Bằng chứng kiểm tra |
|---|---|---|
| UP-01 | Đạt | Dữ liệu giả dạng PNG trả 422, không sinh file, metadata hoặc ảnh bìa |
| UP-02 | Đạt | File 5 MiB + 1 byte trả 413, không sinh file hoặc metadata |
| UP-03 | Đạt | Upload vào tranh xưởng khác trả 404, không sinh file hoặc metadata |
| UP-04 | Đạt | Buyer bị từ chối 403, sai chủ 404, Admin upload 201. GET URL ảnh trả 200 no-store, rồi 404 sau khi ẩn lô. DB vẫn còn đúng một ảnh |
| UP-05 | Đạt | Ba biến thể đã ghi vào storage thử trước khi DB từ chối ghi. Sau bù trừ còn 0 file, 0 metadata, coverUrl null |
| SEC-01 | Đạt | Thiếu token nhận 401 |
| SEC-02 | Đạt | Buyer không được gọi API Admin. Artisan không được chỉnh kho qua API Admin. Admin chỉnh kho qua route riêng, tồn từ 10 về 9 |
| SEC-03 | Đạt | Token hoạt động trước khi khóa. Sau khi Admin khóa, checkout nhận 401, tồn 10 và 0 đơn. Duyệt xưởng không mở lại tài khoản LOCKED |
| SEC-04 | Đạt | Xưởng PENDING bật bán nhận 403, checkout nhận 409. Không sinh tranh mới hoặc đơn, tồn không đổi |

## Chạy lại

Dùng database PostgreSQL dành riêng cho test, tên kết thúc bằng `_test`, tài khoản có quyền tạo schema. Trong ví dụ dưới đây `VCRAFT_TEST_URL` là biến môi trường chứa URL của database này. Không chép chuỗi kết nối thật vào kho mã nguồn.

```powershell
Set-Location backend
$env:TEST_DATABASE_URL = $env:VCRAFT_TEST_URL
$env:ORDERS_TEST_DATABASE_URL = $env:TEST_DATABASE_URL
npm ci
npm run test
npm run test:e2e
npm run build
npm run lint
npm run openapi
```

Thiếu TEST_DATABASE_URL làm E2E dừng trước khi kết nối. Thiếu ORDERS_TEST_DATABASE_URL làm Vitest bỏ qua nhóm PostgreSQL tùy chọn trong lệnh test. CI cấu hình cả hai biến và kiểm tra chênh lệch giữa tài liệu commit và bản xuất từ Swagger.
