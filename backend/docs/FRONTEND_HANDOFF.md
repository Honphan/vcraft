# Bàn giao API cho frontend vCraft

Đối chiếu với `main` tại `3a99f81` (PR #17) và nhánh bảo mật. Dùng tiền tố `/api`. Xem [danh sách endpoint](API_CONTRACT.md) và [OpenAPI](openapi.yaml). Chạy `npm run openapi` trong backend để xuất lại hai tệp.

## Triển khai phiên đăng nhập

Triển khai frontend và backend cùng đợt. Người dùng phiên bản cũ cần đăng nhập lại một lần. Frontend xóa khóa `vcraft-auth`, chỉ lưu dấu hiệu có phiên `vcraft-session` và giữ JWT trong bộ nhớ. Tải lại trang sẽ gọi refresh trước khi hiển thị các trang cần đăng nhập. Xem [hợp đồng phiên](API_CONTRACT.md).

| Biến môi trường | Cấu hình |
| --- | --- |
| `CORS_ORIGIN` | Danh sách origin frontend cách nhau bằng dấu phẩy, gồm giao thức và cổng nếu có. Production yêu cầu khai báo cụ thể, ví dụ `https://shop.example.org,https://admin.example.org`. Không chấp nhận wildcard, đường dẫn hoặc HTTP ngoài loopback trong production. Compose dùng `APP_URL` khi không đặt riêng. |
| `COOKIE_SAME_SITE` | Mặc định `lax`. Có thể chọn `strict` hoặc `none`. Dùng `none` cho frontend khác site qua HTTPS. Cookie luôn có Secure trong production hoặc khi chọn `none`. |
| `TRUST_PROXY_HOPS` | Mặc định 0 khi gọi API trực tiếp, Compose dùng 1 vì đi qua Nginx. Chỉ tăng khi các proxy tin cậy kiểm soát địa chỉ chuyển tiếp và không thể truy cập API qua đường ngắn hơn. |
| `RATE_LOGIN`, `RATE_UPLOAD`, `RATE_RFQ` | Số lượt trong 60 giây. Bộ đếm riêng cho mỗi tiến trình API, đặt lại khi khởi động. Nếu chạy nhiều replica cần thêm hạn mức dùng chung ở gateway hoặc kho dữ liệu chung. |
| `MAX_UPLOAD_MB` | Số nguyên từ 1 đến 10 MiB mỗi ảnh. Chỉ nhận JPEG, PNG, WebP tĩnh. Server so khớp MIME với nội dung và giải mã trước khi lưu. |

Khi triển khai, dùng HTTPS và kiểm tra phản hồi đăng nhập có `Secure`, `HttpOnly`, `SameSite` như cấu hình. Kiểm tra tải lại trang. Sau logout, thử dùng lại cookie cũ phải nhận 401. Không ghi giá trị cookie vào log.

## Tình trạng tích hợp

| Giao diện trên main | Hợp đồng và điểm cần lưu ý |
| --- | --- |
| Quản lý tài khoản và tin tức | `POST /admin/users` nhận `email, fullName, role, temporaryPassword`. `POST /admin/news` và `PATCH /admin/news/:id` nhận `title, body, isPublished`. |
| Lô sản xuất và QR | `POST /batches`, `POST /batches/:id/steps`, `GET /batches/:id/qr` (PNG), `GET /public/trace/:batchCode`. Ảnh công đoạn dùng URL tương đối `/api/v1/trace/images/:imageId` cùng origin qua proxy. Lô ẩn, tranh chưa xuất bản hoặc xưởng chưa được duyệt trả 404, kể cả khi dùng lại URL ảnh cũ. |
| Form ảnh | Multipart `images` cho tranh, xưởng, công đoạn. JPEG, PNG hoặc WebP tĩnh, 400–6000 px mỗi chiều, tối đa 20 MP và 10 MiB mỗi tệp. Tối đa 10 ảnh/tranh, 10 ảnh/xưởng, 6 ảnh/công đoạn. UI chung vẫn chọn được 10 ảnh cho công đoạn. RFQ dùng trường `image`, 1 ảnh, đọc qua JWT. |
| Bán trực tiếp | Form trên main chưa có `saleEnabled` và điều chỉnh `stockQuantity`. Phải bật bán, đặt giá dương, có tồn, tranh PUBLISHED và xưởng APPROVED. Giỏ đã đặt mua qua API, có trang `/buyer/orders` và `/artisan/orders`. Chưa có giao diện hoàn tiền. |
| Chọn báo giá | Chủ RFQ lưu và sửa lựa chọn bằng `PUT /rfqs/:id/selection` với `{version, items: [{bidId, allocatedQuantity}]}`, sau đó PATCH status sang IN_PRODUCTION. Luồng tách bước dùng POST accept với bidIds rồi POST allocations với workshopId và allocatedQuantity. Chỉ chủ RFQ được xác nhận giao qua POST complete. |

## Giỏ hàng và thanh toán

1. Buyer gọi `POST /orders/preview` với `{items: [{artworkId, quantity}]}`, tối đa 200 dòng khác nhau. API đọc thông tin hiện tại, chưa tạo đơn hay trừ kho.
2. Hiển thị `checkoutGroups` theo xưởng, tối đa 20 dòng mỗi đơn. Mỗi nhóm có sẵn `subtotal`, `shippingFee`, `totalAmount`. Phí vận chuyển là 30.000đ mỗi đơn, miễn phí khi tiền tranh của đơn từ 1.000.000đ. Giữ lại `rfqItems` (gồm mẫu cục bộ như `art-01`) và `unavailable` (ẩn, thiếu tồn hoặc không tìm thấy). ID mẫu cục bộ chỉ dùng để hiển thị, không truyền làm UUID khi tạo RFQ.
3. Khi Buyer đồng ý, gửi `items` của từng nhóm cùng thông tin nhận hàng và `paymentMethod` tới `POST /orders`. Mỗi nhóm có một `Idempotency-Key` riêng, giữ khóa khi retry. Backend kiểm tra lại giá và kho dưới khóa. Chỉ xóa các mục đã đặt thành công khỏi giỏ.
4. Với `BANK_TRANSFER`, chỉ hiển thị tài khoản khi `bankTransfer.ready` là true. Dùng `bankTransfer.amount` gồm phí vận chuyển và `content` là mã đơn. Xưởng xác nhận đơn rồi đối soát thủ công, gọi `POST /artisan/orders/:id/payment` với `receivedAmount` dạng chuỗi hai số lẻ và `reference`. Mã chuyển khoản được lưu trong orders.payment_reference khi xác nhận thanh toán. Đơn chuyển khoản đã xác nhận vẫn dùng hạn expiresAt ban đầu. Hết hạn mà chưa ghi nhận thanh toán thì hệ thống ẩn thông tin chuyển khoản, hủy đơn và hoàn kho. COD ghi nhận sau khi giao.
5. Khi chưa thanh toán, dùng API hủy theo vai trò và `expectedStatus`. Đơn PAID đi qua quy trình hoàn tiền bên dưới.

## Hoàn toàn bộ tiền

| Thao tác | API | Dữ liệu |
| --- | --- | --- |
| Buyer sở hữu đơn hoặc Admin yêu cầu | `POST /orders/:id/refunds` | `{reason}` |
| Admin xem hàng đợi | `GET /admin/orders/refunds` | `page, limit, status` tùy chọn |
| Admin từ chối | `POST /admin/orders/:id/refunds/:refundId/reject` | `{reason}` |
| Admin xác nhận sau khi hoàn tiền thực tế | `POST /admin/orders/:id/refunds/:refundId/confirm` | `{refundedAmount: "130000.00", reference: "…", goodsReturned: true}` |

Lấy `refundId` từ `order.refund.id`. Đơn đang chờ tạm dừng xử lý. Từ chối cho phép tiếp tục đơn. Xác nhận yêu cầu đúng tổng tiền, mã giao dịch chưa dùng và `goodsReturned: true` nếu đang giao hoặc đã giao. Backend cập nhật CANCELLED, REFUNDED và hoàn kho trong một transaction. Khi nhận 409, tải lại chi tiết trước khi xử lý tiếp. Backend ghi nhận kết quả đối soát, không tự chuyển tiền.

## Cấu hình và kiểm thử

- Chạy `npm ci` và `npm run prisma:deploy` trước khi khởi động. Đặt `BANK_NAME`, `BANK_ACCOUNT_NUMBER`, `BANK_ACCOUNT_HOLDER` cho tài khoản thu chung. Thiếu một trường thì `ready` luôn false. Compose trên main chưa truyền ba biến này vào API.
- Với `STORAGE_DRIVER=local`, ảnh công đoạn và ảnh tham khảo RFQ nằm ở `PRIVATE_UPLOAD_DIR` (mặc định `private-uploads`), ngoài thư mục `/uploads` công khai.
- Đặt `STORAGE_DRIVER=cloudinary`, đủ ba biến `CLOUDINARY_*` theo `.env.example` và `MAX_UPLOAD_MB=10`. Ảnh công khai dùng URL HTTPS, ảnh riêng dùng API kiểm quyền. PostgreSQL lưu URL và khóa nội bộ để đọc, xóa hoặc dọn dẹp. Dữ liệu ảnh nằm trên Cloudinary. Rà soát ảnh cũ bằng `npm run images:migrate` trước khi cân nhắc `-- --apply`.
- Sau khi build backend, chạy `npm run test:cloudinary` để kiểm tra tài khoản trong môi trường hiện tại. Lệnh cần quyền ping, tải lên, đọc và xóa. Lệnh tạo hai ảnh WebP thử với khóa ngẫu nhiên trong thư mục `checks`, kiểm tra ảnh công khai, ảnh riêng tư và thư mục chứa ảnh rồi dọn từng ảnh. Không đưa `.env`, khóa hoặc URL đã ký vào Git.
- Khi triển khai container, gắn volume bền vững ngoài thư mục public cho `/app/payment-receipts` và `/app/cloudinary-cleanup`. Compose hiện tại đã gắn volume ảnh và `cloudinary-cleanup`, chưa gắn `payment-receipts`. Nginx trên main giới hạn toàn bộ request 100 MiB, nên chia lượt nếu 10 ảnh gần chạm 10 MiB mỗi ảnh cộng phần multipart.
- Dùng PostgreSQL riêng có tên kết thúc bằng `_test`. Đặt `TEST_DATABASE_URL` và `ORDERS_TEST_DATABASE_URL` trỏ tới DB này. Chạy `npm run lint`, `npm run openapi`, `npm test`, `npm run test:e2e`. Test HTTP dùng kho ảnh giả lập. Kiểm thử React checkout tùy chọn cần giao diện checkout chưa có trong main.
