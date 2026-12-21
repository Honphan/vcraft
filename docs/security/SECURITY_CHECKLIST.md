# Rà soát RBAC và quyền sở hữu

Kết quả áp dụng cho backend trong workspace. [Báo cáo test](../testing/BACKEND_TEST_REPORT.md) phân biệt kiểm thử HTTP, kiểm thử PostgreSQL và rà soát code. Các mô tả D1/D6 cũ lưu trong lịch sử Git ở `6602790`.

## Ma trận phân quyền

Dấu **chủ** yêu cầu tài nguyên thuộc người gọi hoặc xưởng mà người gọi sở hữu. Mọi quyền ghi còn phụ thuộc trạng thái và dữ liệu đầu vào. Admin chỉ dùng các thao tác được cấp rõ ràng.

| Chức năng | Buyer | Artisan | Admin | Kiểm tra |
|---|---|---|---|---|
| Checkout | Có | Không | Không | Đạt ORD-01, 02, 04, SEC-02 |
| Đọc đơn thuộc phạm vi | Chủ | Chủ | Chi tiết theo ID | Đạt ORD-03 |
| Đọc đơn người khác | Không | Không | Có | Đạt ORD-03, ngoài phạm vi trả 404 |
| Xác nhận, xử lý, giao đơn | Không | Chủ | Không | Đạt ORD-07 và kiểm thử trạng thái đơn |
| Hủy | Chủ, PENDING | Chủ, PENDING hoặc CONFIRMED | Thêm PROCESSING, SHIPPING, cần lý do | Đạt ORD-06, 07 và kiểm thử Admin |
| Xác nhận thanh toán | Không | Chủ | Không | Đạt kiểm thử COD, chuyển khoản và sai xưởng |
| Tạo RFQ | Có | Không | Không | Guard BUYER, fixture RFQ qua HTTP |
| Gửi báo giá | Không | Chủ xưởng được mời | Không | Đạt RFQ-01 và kiểm thử PostgreSQL |
| Chấp nhận báo giá | Chủ | Không | Không | Đạt RFQ-04, 05, 06 |
| Phân bổ sản lượng | Không | Không | Có | Đạt RFQ-06, kiểm tra cả kế hoạch đồng thời |
| Điều chỉnh tồn | Không | Chủ | Route admin riêng | Đạt SEC-02 và kiểm thử sai xưởng |
| Upload ảnh sản xuất | Không | Chủ | Có | Đạt UP-04 và kiểm thử gallery |

## Quy tắc đã kiểm tra

| Quy tắc | Kết quả | Bằng chứng |
|---|---|---|
| JWT bắt buộc trừ Public | Đạt | SEC-01 trả 401. JwtAuthGuard và RolesGuard chạy toàn cục |
| Tài khoản LOCKED | Đạt | SEC-03 khóa sau khi cấp token, checkout bị từ chối. Duyệt xưởng chỉ chuyển PENDING sang ACTIVE |
| Không cấp thêm quyền từ token cũ | Rà soát code | JwtStrategy đọc id, email, role và status hiện tại, từ chối khi tài khoản không còn hoặc role khác token |
| Quyền theo vai trò | Đạt | SEC-02 thử route quản trị với Buyer, Artisan và thử checkout với Artisan, Admin |
| Sở hữu đơn | Đạt | Truy vấn chi tiết lọc buyerId hoặc workshop.ownerId. Sai xưởng không xác nhận, thu tiền hoặc hủy được |
| Xưởng chưa duyệt | Đạt | SEC-04 từ chối bật bán và checkout. Không ghi đơn, không trừ tồn |
| Chặn thuộc tính thừa | Đạt | ORD-01 từ chối unitPrice ở cấp item, role và paymentStatus ở cấp đơn. ValidationPipe dùng whitelist, forbidNonWhitelisted, transform |
| RFQ và lời mời | Đạt | RFQ-01 đến RFQ-06. Chặn phân bổ trong body accept. Admin không thể tự accept hoặc bắt đầu khi chưa phân bổ |
| Tồn kho, idempotency, hoàn kho | Đạt | ORD-04 đến ORD-10. Kiểm tra lại đơn và số tồn sau cạnh tranh |
| Kiểm tra file, quyền upload, bù trừ | Đạt | UP-01 đến UP-05. Dùng Sharp và PostgreSQL thật, thay kho ảnh bằng bộ nhớ |
| Truy xuất | Đạt | UP-04 trả 200 rồi 404 cho cùng URL. Service kiểm tra publicVisible, PUBLISHED và APPROVED |
| Bảo vệ ảnh RFQ | Kiểm thử service | Chủ RFQ, Admin hoặc xưởng được mời, hoạt động và đã duyệt ở trạng thái cho phép. GET dùng URL API, không đưa chữ ký vào phản hồi |
| Giới hạn thông tin lỗi | Rà soát code | Filter loại exception.meta. Lỗi upload trả thông báo chung. Tác vụ dọn ảnh ghi mã tác vụ thay vì secret |
| Swagger | Đạt | Kiểm tra UI, JSON, YAML trong chế độ test. Cả ba route trả 404 khi cấu hình production |

## Phạm vi và giới hạn

- Tài khoản Artisan PENDING vẫn có thể đăng nhập để lập hồ sơ xưởng. Quyền bán và chào giá còn có điều kiện nghiệp vụ riêng.
- JWT được kiểm tra lại khi bắt đầu request. Việc khóa tài khoản không hủy giao dịch đã bắt đầu. Đăng xuất thu hồi refresh token, không tạo danh sách thu hồi từng access token.
- Các bài E2E không gửi ảnh tới tài khoản Cloudinary thực. Cần duy trì volume hàng đợi và kiểm kê các URL cũ khi triển khai. Không đưa file .env, token hay dữ liệu người thật vào báo cáo.
- [Hợp đồng API](../api/API_CONTRACT.md) và [cơ chế khóa](../database/TRANSACTION_LOCKING.md) mô tả điều kiện chi tiết từng thao tác.
