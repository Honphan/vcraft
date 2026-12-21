# vCraft Đông Hồ · API 1.0

Các đường dẫn bên dưới dùng prefix `/api`. Ví dụ checkout là `POST /api/orders`. Riêng ảnh truy xuất dùng `GET /api/v1/trace/images/{imageId}`. Client cũ cần đổi body chấp nhận báo giá và đường dẫn ảnh riêng tư trước khi triển khai.

- [OpenAPI toàn bộ backend](openapi.yaml) được tạo từ bản build NestJS bằng `npm run openapi` trong `backend`. [OpenAPI Orders](openapi-orders.yaml) mô tả riêng snapshot, mã lỗi và phản hồi của 12 thao tác đơn hàng.
- Swagger UI ở [localhost:3000/api/docs](http://localhost:3000/api/docs) khi phát triển. API tắt cả UI, JSON và YAML trong production.
- Gửi `Authorization: Bearer <accessToken>` trên route riêng tư. `x-roles` là danh sách vai trò được vào route. Service kiểm tra phạm vi tài nguyên và trạng thái sau đó. Quyền ADMIN chỉ áp dụng ở route được cấp.
- DTO dùng camelCase. Trường thừa bị từ chối với 400, kể cả trong `items[]` của checkout. Client không tự gán chủ sở hữu, giá mua, trạng thái thanh toán hay vai trò trong đơn.
- API trả entity hoặc mảng trực tiếp. Danh sách phân trang trả `{items, meta: {page, limit, total, totalPages}}`. Mặc định trang 1, 12 dòng, tối đa 100. ID là UUID trừ các tham số slug và mã lô. Các mốc thời gian dùng ISO 8601.
- Trả 401 khi JWT thiếu, không hợp lệ, sai vai trò hiện tại hoặc tài khoản đã khóa. Trả 403 khi vai trò không được phép. Đơn ngoài phạm vi người gọi trả 404. Xung đột phiên bản, tồn kho hay trạng thái trả 409. Lỗi có `statusCode`, `message` và có thể có `code` hoặc `error`.

## Mua trực tiếp

```http
POST /api/orders
Authorization: Bearer <buyerToken>
Idempotency-Key: demo-ord-001
Content-Type: application/json

{
  "receiverName": "Demo",
  "receiverPhone": "0900000000",
  "deliveryAddress": "Hà Nội",
  "paymentMethod": "COD",
  "items": [{"artworkId": "4f54bd8e-9cb3-45f9-86fc-42bc46af8524", "quantity": 2}]
}
```

Mỗi đơn gồm 1–20 tác phẩm khác nhau của một xưởng được duyệt, mỗi dòng 1–1000 bản. Tranh phải được xuất bản, bật bán và có giá dương. Server lấy giá trong PostgreSQL, cộng 30000.00 phí vận chuyển và trả tiền dưới dạng chuỗi có hai chữ số thập phân. Đơn mới có trạng thái `PENDING/UNPAID`. Giá và số lượng lưu theo từng dòng. Phản hồi ẩn khóa và dấu vân tay của request.

Khóa dài 1–128 ký tự thuộc tập `A-Za-z0-9._:-`, phân biệt hoa thường và riêng theo Buyer. Tạo mới trả 201. Gửi lại cùng nội dung chuẩn hóa trả 200 và đơn hiện có. Đổi nội dung dưới cùng khóa trả 409. Sau lỗi mạng hãy dùng lại khóa cũ cho cùng ý định mua.

| Thao tác | Điều kiện |
|---|---|
| Xem đơn | Buyer theo buyerId, Artisan theo ownerId của xưởng, Admin đọc chi tiết theo ID |
| Xác nhận, xử lý, vận chuyển, giao | Chủ xưởng đi tuần tự PENDING → CONFIRMED → PROCESSING → SHIPPING → DELIVERED. Body trống. Không xác nhận đơn quá hạn |
| Xác nhận thanh toán | Chủ xưởng gửi `receivedAmount` đúng tổng với hai chữ số thập phân. BANK_TRANSFER cần CONFIRMED và `reference` trước khi xử lý. COD cần DELIVERED |
| Hủy | Gửi `expectedStatus`. Buyer chỉ PENDING. Chủ xưởng thêm CONFIRMED. Admin thêm PROCESSING và SHIPPING, bắt buộc `reason`. Chỉ hủy đơn UNPAID. Gọi lại đúng phạm vi với đơn CANCELLED trả 200, không hoàn kho lần hai |
| Hết hạn | Worker quét khi khởi động và mỗi phút. PENDING chưa trả tiền quá 24 giờ được hủy và hoàn kho |

## RFQ, báo giá và phân bổ

1. Buyer tạo RFQ với `title` và `quantity`. RFQ bắt đầu ở DRAFT, version 0. Chỉ chủ sở hữu sửa nháp và gửi lời mời. Ví dụ gửi `{"version":0,"workshopIds":["<uuid>"]}`. Khi bỏ workshopIds, backend tìm xưởng đủ điều kiện theo tranh tham chiếu hoặc chủ đề. Lấy version mới nhất trước mỗi lần ghi.
2. Artisan được mời, đang hoạt động và có xưởng APPROVED gửi `{"unitPrice":150000,"offeredQuantity":10,"leadDays":3}`. Mỗi xưởng chỉ có một báo giá trên RFQ. Gửi đầu tiên chuyển SENT sang BIDDING. Chỉ chủ xưởng được rút báo giá SUBMITTED khi RFQ còn mở.
3. Buyer sở hữu gọi `POST /api/rfqs/{rfqId}/accept` với `{"version":2,"bidIds":["<bidUuid>"]}`. Chỉ chọn báo giá SUBMITTED thuộc RFQ. Tổng năng lực phải đủ. Mỗi xưởng đã chọn phải có thể nhận ít nhất một sản phẩm. RFQ chuyển ACCEPTED, các báo giá chưa rút còn lại chuyển REJECTED. Body cũ có `items` hoặc `allocatedQuantity` bị từ chối.
4. Admin đọc `GET /api/admin/rfqs/{rfqId}/accepted-bids` để có version, số lượng và các bid đã chọn. Gọi `POST /api/admin/rfqs/{rfqId}/allocations` với `{"version":3,"items":[{"bidId":"<bidUuid>","allocatedQuantity":10}]}`. Mỗi bid đã chọn xuất hiện đúng một lần, số lượng dương, không vượt năng lực và cộng đúng tổng. Trả 201 với `id, version, items`. Không cấp quyền accept cho Admin.
5. Buyer sở hữu hoặc Admin chuyển trạng thái với `{version,status}`. Chỉ vào IN_PRODUCTION khi phân bổ đủ và ở ASSIGNED. Artisan được cập nhật phần việc của xưởng mình. Chỉ chuyển DELIVERED khi mọi phần việc COMPLETED. Chỉ hủy từ DRAFT, SENT, BIDDING hoặc ACCEPTED. CAS thất bại trả 409, cần tải lại.
6. GET chi tiết RFQ và danh sách phân bổ yêu cầu JWT. Buyer chủ sở hữu và Admin xem toàn bộ. Artisan được mời chỉ thấy phần phân bổ của xưởng mình. [Ảnh RFQ và ảnh truy xuất](UPLOAD_SPEC.md) đi qua endpoint backend.

## Danh mục endpoint

Cột quyền nêu điều kiện ở guard. JWT còn có kiểm tra ownership trong service. Cột dữ liệu chỉ liệt kê body. Tham số đường dẫn, query và schema chi tiết có trong OpenAPI.

<!-- operations -->

| HTTP | Đường dẫn | Quyền | Dữ liệu | Thành công |
|---|---|---|---|---|
| GET | `/api/health` | Công khai | — | 200 |
| POST | `/api/auth/register` | Công khai | RegisterDto | 201 |
| POST | `/api/auth/login` | Công khai | LoginDto | 200 |
| POST | `/api/auth/refresh` | Công khai | RefreshTokenDto | 200 |
| POST | `/api/auth/logout` | Công khai | RefreshTokenDto | 204 |
| GET | `/api/auth/me` | JWT | — | 200 |
| GET | `/api/admin/users` | ADMIN | — | 200 |
| POST | `/api/admin/users` | ADMIN | CreateUserDto | 201 |
| PATCH | `/api/admin/users/{id}/status` | ADMIN | UpdateUserStatusDto | 200 |
| GET | `/api/workshops` | Công khai | — | 200 |
| GET | `/api/workshops/map` | Công khai | — | 200 |
| GET | `/api/workshops/me` | ARTISAN | — | 200 |
| POST | `/api/workshops/me` | ARTISAN | CreateWorkshopDto | 201 |
| PATCH | `/api/workshops/me` | ARTISAN | UpdateWorkshopDto | 200 |
| POST | `/api/workshops/me/images` | ARTISAN | images | 201 |
| DELETE | `/api/workshops/me/images/{imageId}` | ARTISAN | — | 204 |
| GET | `/api/workshops/{slug}` | Công khai | — | 200 |
| GET | `/api/admin/workshops` | ADMIN | — | 200 |
| POST | `/api/admin/workshops/{id}/images` | ADMIN | images | 201 |
| PATCH | `/api/admin/workshops/{id}/review` | ADMIN | ReviewWorkshopDto | 200 |
| GET | `/api/artworks` | Công khai | — | 200 |
| POST | `/api/artworks` | ARTISAN | CreateArtworkDto | 201 |
| GET | `/api/artworks/mine` | ARTISAN | — | 200 |
| GET | `/api/artworks/{idOrSlug}` | Công khai | — | 200 |
| PATCH | `/api/artworks/{id}` | ARTISAN | UpdateArtworkDto | 200 |
| DELETE | `/api/artworks/{id}` | ARTISAN | — | 204 |
| PATCH | `/api/artworks/{id}/inventory` | ARTISAN | AdjustArtworkInventoryDto | 200 |
| POST | `/api/artworks/{id}/images` | ARTISAN, ADMIN | images | 201 |
| DELETE | `/api/artworks/{id}/images/{imageId}` | ARTISAN | — | 204 |
| PATCH | `/api/admin/artworks/{id}/inventory` | ADMIN | AdjustArtworkInventoryDto | 200 |
| GET | `/api/batches` | ARTISAN | — | 200 |
| POST | `/api/batches` | ARTISAN | CreateBatchDto | 201 |
| GET | `/api/batches/{id}` | ARTISAN | — | 200 |
| PATCH | `/api/batches/{id}` | ARTISAN | UpdateBatchDto | 200 |
| GET | `/api/batches/{id}/qr` | ARTISAN | — | 200 |
| POST | `/api/batches/{id}/steps` | ARTISAN | CreateStepDto | 201 |
| PATCH | `/api/batches/{id}/steps/{stepId}` | ARTISAN | UpdateStepDto | 200 |
| DELETE | `/api/batches/{id}/steps/{stepId}` | ARTISAN | — | 204 |
| POST | `/api/batches/{id}/steps/{stepId}/images` | ARTISAN, ADMIN | images | 201 |
| GET | `/api/public/trace/{batchCode}` | Công khai | — | 200 |
| GET | `/api/v1/trace/images/{imageId}` | Công khai | — | 200 |
| POST | `/api/rfqs` | BUYER | CreateRfqDto | 201 |
| GET | `/api/rfqs/mine` | BUYER | — | 200 |
| GET | `/api/rfqs/invited` | ARTISAN | — | 200 |
| GET | `/api/rfqs/{id}` | JWT | — | 200 |
| PATCH | `/api/rfqs/{id}` | BUYER | UpdateRfqDto | 200 |
| GET | `/api/rfqs/{id}/reference-image` | BUYER, ADMIN, ARTISAN | — | 200 |
| POST | `/api/rfqs/{id}/reference-image` | BUYER | image | 201 |
| PUT | `/api/rfqs/{id}/reference-image` | BUYER | image | 200 |
| DELETE | `/api/rfqs/{id}/reference-image` | BUYER | — | 200 |
| POST | `/api/rfqs/{id}/send` | BUYER | SendRfqDto | 201 |
| PATCH | `/api/rfqs/{id}/status` | BUYER, ADMIN | ChangeRfqStatusDto | 200 |
| POST | `/api/rfqs/{rfqId}/bids` | ARTISAN | CreateBidDto | 201 |
| GET | `/api/rfqs/{rfqId}/bids` | BUYER | — | 200 |
| GET | `/api/bids/mine` | ARTISAN | — | 200 |
| PATCH | `/api/bids/{id}/withdraw` | ARTISAN | — | 200 |
| POST | `/api/rfqs/{rfqId}/accept` | BUYER | AcceptBidsDto | 201 |
| GET | `/api/admin/rfqs/{rfqId}/accepted-bids` | ADMIN | — | 200 |
| POST | `/api/admin/rfqs/{rfqId}/allocations` | ADMIN | AllocateBidsDto | 201 |
| GET | `/api/rfqs/{rfqId}/allocations` | JWT | — | 200 |
| PATCH | `/api/allocations/{id}/status` | ARTISAN | UpdateAllocationStatusDto | 200 |
| GET | `/api/news` | Công khai | — | 200 |
| GET | `/api/news/{slug}` | Công khai | — | 200 |
| GET | `/api/admin/news` | ADMIN | — | 200 |
| POST | `/api/admin/news` | ADMIN | CreateNewsDto | 201 |
| PATCH | `/api/admin/news/{id}` | ADMIN | UpdateNewsDto | 200 |
| DELETE | `/api/admin/news/{id}` | ADMIN | — | 204 |
| GET | `/api/orders/mine` | BUYER | — | 200 |
| GET | `/api/artisan/orders` | ARTISAN | — | 200 |
| GET | `/api/orders/{id}` | BUYER, ARTISAN, ADMIN | — | 200 |
| POST | `/api/artisan/orders/{id}/payment` | ARTISAN | ConfirmPaymentDto | 200 |
| POST | `/api/artisan/orders/{id}/confirm` | ARTISAN | — | 200 |
| POST | `/api/artisan/orders/{id}/process` | ARTISAN | — | 200 |
| POST | `/api/artisan/orders/{id}/ship` | ARTISAN | — | 200 |
| POST | `/api/artisan/orders/{id}/deliver` | ARTISAN | — | 200 |
| POST | `/api/orders` | BUYER | CreateOrderDto | 200, 201 |
| POST | `/api/orders/{id}/cancel` | BUYER | CancelOrderDto | 200 |
| POST | `/api/artisan/orders/{id}/cancel` | ARTISAN | CancelOrderDto | 200 |
| POST | `/api/admin/orders/{id}/cancel` | ADMIN | CancelOrderDto | 200 |

<!-- /operations -->

Xem [kiểm tra quyền](../security/SECURITY_CHECKLIST.md), [khóa giao dịch](../database/TRANSACTION_LOCKING.md) và [kết quả test](../testing/BACKEND_TEST_REPORT.md). Bản thiết kế trước thay đổi vẫn có trong Git ở commit `6602790`.
