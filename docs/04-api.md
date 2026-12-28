# API

Mọi đường dẫn bắt đầu bằng `/api`. Dữ liệu gửi và nhận là JSON, trừ các API tải ảnh dùng `multipart/form-data`.

- **Thử trực tiếp:** chạy backend rồi mở <http://localhost:3000/api/docs> (Swagger, chỉ có khi `NODE_ENV` là `development` hoặc `test`).
- **Bản mô tả đầy đủ:** [`openapi.yaml`](openapi.yaml), import được vào Postman.

## Gọi API cần đăng nhập

1. `POST /api/auth/login` trả về `accessToken`.
2. Gửi kèm header `Authorization: Bearer <accessToken>` trong các request sau.
3. Token hết hạn sau 15 phút. Gọi `POST /api/auth/refresh` để lấy token mới.

`refresh` và `logout` dùng cookie do trình duyệt tự gửi và cần header `X-Vcraft-Session: 1`. Chi tiết ở [05-bao-mat.md](05-bao-mat.md).

## Quy ước

| Chủ đề | Quy ước |
|---|---|
| Phân trang | Gửi `?page=1&limit=20` (`limit` tối đa 100). Nhận `{ items, meta: { total, page, limit, totalPages } }` |
| Tìm kiếm | `?search=dam cuoi` tìm được "Đám cưới", không phân biệt dấu và hoa thường |
| Tiền | Chuỗi có hai số lẻ, ví dụ `"150000.00"`. Không dùng số thực để tránh sai số |
| Thời gian | ISO 8601, giờ UTC. Frontend tự đổi sang giờ Việt Nam |
| ID | UUID. Trang công khai dùng `slug` cho đường dẫn dễ đọc |
| Trường lạ | Bị từ chối với lỗi 400, không bỏ qua trong im lặng |

### Tải ảnh

| Loại ảnh | Tên trường | Số ảnh mỗi lần | Ai xem được |
|---|---|---|---|
| Tác phẩm, xưởng | `images` | 10 | Mọi người |
| Công đoạn sản xuất | `images` | 6 | Mọi người, khi lô được công khai |
| Bìa tin tức | `image` | 1 | Mọi người |
| Chứng nhận | `image` | 1 | Công khai sau khi BQL xác minh |
| Tham khảo cho RFQ | `image` | 1 | Khách, BQL và xưởng được mời |

Ảnh phải là JPEG, PNG hoặc WebP, không phải ảnh động, tối đa 10 MB. Cạnh ngắn tối thiểu 400 px, cạnh dài tối đa 6000 px, tổng tối đa 20 triệu điểm ảnh.

### Tạo đơn hàng

`POST /api/orders` bắt buộc có header `Idempotency-Key`, là một chuỗi tự sinh cho mỗi lần đặt. Nếu mạng lỗi, hãy gửi lại **với cùng key**: server trả về đơn đã tạo thay vì tạo đơn thứ hai. Dùng lại key cho giỏ hàng khác sẽ nhận lỗi 409.

### Sửa yêu cầu báo giá

RFQ có trường `version`. Khi đổi trạng thái hay chọn báo giá, gửi kèm `version` đang thấy. Nếu người khác vừa sửa, server trả 409 và client cần tải lại dữ liệu.

## Khi có lỗi

```json
{ "statusCode": 409, "code": "OUT_OF_STOCK", "message": "Tác phẩm không còn đủ tồn kho" }
```

`message` là tiếng Việt để hiện cho người dùng, và có thể là một mảng khi nhiều trường cùng sai. `code` chỉ có ở những lỗi mà frontend cần xử lý riêng.

| HTTP | Nghĩa |
|---|---|
| 400 | Dữ liệu gửi lên không hợp lệ |
| 401 | Chưa đăng nhập hoặc token hết hạn |
| 403 | Đã đăng nhập nhưng không có quyền |
| 404 | Không tồn tại, hoặc không phải của bạn |
| 409 | Xung đột với trạng thái hiện tại, cần tải lại dữ liệu |
| 413, 415 | Ảnh quá lớn, sai định dạng |
| 429 | Gọi quá nhanh, thử lại sau số giây trong header `Retry-After` |
| 500 | Lỗi server. Phản hồi có `requestId` để tìm trong log |

| `code` | Khi nào |
|---|---|
| `OUT_OF_STOCK` | Không đủ hàng |
| `ORDER_STATE_CONFLICT` | Đơn đã chuyển sang trạng thái khác |
| `IDEMPOTENCY_CONFLICT` | Dùng lại `Idempotency-Key` cho nội dung khác |
| `PASSWORD_CHANGE_REQUIRED` | Phải đổi mật khẩu tạm trước |

## Danh sách API

Cột **Quyền**: *Công khai* là không cần đăng nhập, *JWT* là mọi tài khoản đã đăng nhập, *Cookie* là cần cookie phiên.

Bảng này được sinh tự động từ code. Khi đổi API, chạy `npm run openapi` trong `backend/`, đừng sửa tay.

<!-- operations -->

| HTTP | Đường dẫn | Quyền | Dữ liệu | Thành công |
|---|---|---|---|---|
| GET | `/api/health` | Công khai | — | 200 |
| POST | `/api/auth/register` | Công khai | RegisterDto | 201 |
| POST | `/api/auth/login` | Công khai | LoginDto | 200 |
| POST | `/api/auth/refresh` | Cookie | — | 200 |
| POST | `/api/auth/logout` | Cookie | — | 204 |
| POST | `/api/auth/change-password` | JWT | ChangePasswordDto | 200 |
| GET | `/api/auth/me` | JWT | — | 200 |
| GET | `/api/admin/users` | ADMIN | — | 200 |
| POST | `/api/admin/users` | ADMIN | CreateUserDto | 201 |
| PATCH | `/api/admin/users/{id}/status` | ADMIN | UpdateUserStatusDto | 200 |
| GET | `/api/workshops` | Công khai | — | 200 |
| GET | `/api/workshops/map` | Công khai | — | 200 |
| GET | `/api/workshops/banks` | Công khai | — | 200 |
| GET | `/api/workshops/me` | ARTISAN | — | 200 |
| POST | `/api/workshops/me` | ARTISAN | CreateWorkshopDto | 201 |
| PATCH | `/api/workshops/me` | ARTISAN | UpdateWorkshopDto | 200 |
| POST | `/api/workshops/me/images` | ARTISAN | images | 201 |
| DELETE | `/api/workshops/me/images/{imageId}` | ARTISAN | — | 204 |
| PUT | `/api/workshops/me/bank-account` | ARTISAN | BankAccountDto | 200 |
| DELETE | `/api/workshops/me/bank-account` | ARTISAN | — | 200 |
| POST | `/api/workshops/me/resubmit` | ARTISAN | — | 200 |
| POST | `/api/workshops/me/certificates` | ARTISAN | CreateCertificateDto | 201 |
| PUT | `/api/workshops/me/certificates/{certificateId}/image` | ARTISAN | image | 200 |
| DELETE | `/api/workshops/me/certificates/{certificateId}` | ARTISAN | — | 204 |
| GET | `/api/workshops/{slug}` | Công khai | — | 200 |
| GET | `/api/admin/workshops` | ADMIN | — | 200 |
| POST | `/api/admin/workshops/{id}/images` | ADMIN | images | 201 |
| PATCH | `/api/admin/workshops/certificates/{certificateId}` | ADMIN | VerifyCertificateDto | 200 |
| PATCH | `/api/admin/workshops/{id}/review` | ADMIN | ReviewWorkshopDto | 200 |
| GET | `/api/artworks` | Công khai | — | 200 |
| POST | `/api/artworks` | ARTISAN | CreateArtworkDto | 201 |
| GET | `/api/artworks/mine` | ARTISAN | — | 200 |
| GET | `/api/artworks/mine/{id}` | ARTISAN | — | 200 |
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
| GET | `/api/public/trace/{batchCode}/qr` | Công khai | — | 200 |
| GET | `/api/v1/trace/images/{imageId}` | Công khai | — | 200 |
| POST | `/api/rfqs` | BUYER | CreateRfqDto | 201 |
| POST | `/api/rfqs/bulk` | BUYER | CreateRfqsDto | 201 |
| GET | `/api/rfqs/mine` | BUYER | — | 200 |
| GET | `/api/rfqs/invited` | ARTISAN | — | 200 |
| GET | `/api/rfqs/{id}` | JWT | — | 200 |
| PATCH | `/api/rfqs/{id}` | BUYER | UpdateRfqDto | 200 |
| GET | `/api/rfqs/{id}/reference-image` | BUYER, ADMIN, ARTISAN | — | 200 |
| POST | `/api/rfqs/{id}/reference-image` | BUYER | image | 201 |
| PUT | `/api/rfqs/{id}/reference-image` | BUYER | image | 200 |
| DELETE | `/api/rfqs/{id}/reference-image` | BUYER | — | 200 |
| POST | `/api/rfqs/{id}/send` | BUYER | SendRfqDto | 201 |
| POST | `/api/rfqs/{id}/complete` | BUYER | VersionedDto | 200 |
| PATCH | `/api/rfqs/{id}/status` | BUYER, ADMIN | ChangeRfqStatusDto | 200 |
| GET | `/api/admin/rfqs` | ADMIN | — | 200 |
| POST | `/api/admin/rfqs/{id}/invitations` | ADMIN | InviteWorkshopsDto | 201 |
| POST | `/api/rfqs/{rfqId}/bids` | ARTISAN | CreateBidDto | 201 |
| GET | `/api/rfqs/{rfqId}/bids` | BUYER, ADMIN | — | 200 |
| GET | `/api/bids/mine` | ARTISAN | — | 200 |
| PATCH | `/api/bids/{id}/withdraw` | ARTISAN | — | 200 |
| POST | `/api/rfqs/{rfqId}/accept` | BUYER | AcceptBidsDto | 201 |
| PUT | `/api/rfqs/{rfqId}/selection` | BUYER, ADMIN | AllocateBidsDto | 200 |
| GET | `/api/rfqs/{rfqId}/accepted-bids` | BUYER | — | 200 |
| POST | `/api/rfqs/{rfqId}/assignments` | BUYER | AllocateBidsDto | 201 |
| POST | `/api/rfqs/{rfqId}/allocations` | BUYER | AllocateWorkshopsDto | 201 |
| GET | `/api/rfqs/{rfqId}/allocations` | JWT | — | 200 |
| PATCH | `/api/allocations/{id}/status` | ARTISAN | UpdateAllocationStatusDto | 200 |
| GET | `/api/news` | Công khai | — | 200 |
| GET | `/api/news/{slug}` | Công khai | — | 200 |
| GET | `/api/admin/news` | ADMIN | — | 200 |
| POST | `/api/admin/news` | ADMIN | CreateNewsDto | 201 |
| PATCH | `/api/admin/news/{id}` | ADMIN | UpdateNewsDto | 200 |
| DELETE | `/api/admin/news/{id}` | ADMIN | — | 204 |
| PUT | `/api/admin/news/{id}/cover` | ADMIN | image | 200 |
| DELETE | `/api/admin/news/{id}/cover` | ADMIN | — | 200 |
| GET | `/api/orders/mine` | BUYER | — | 200 |
| GET | `/api/artisan/orders` | ARTISAN | — | 200 |
| GET | `/api/artisan/orders/refunds` | ARTISAN | — | 200 |
| GET | `/api/orders/{id}` | BUYER, ARTISAN, ADMIN | — | 200 |
| POST | `/api/artisan/orders/{id}/payment` | ARTISAN | ConfirmPaymentDto | 200 |
| POST | `/api/artisan/orders/{id}/confirm` | ARTISAN | — | 200 |
| POST | `/api/artisan/orders/{id}/process` | ARTISAN | — | 200 |
| POST | `/api/artisan/orders/{id}/ship` | ARTISAN | — | 200 |
| POST | `/api/artisan/orders/{id}/deliver` | ARTISAN | — | 200 |
| PATCH | `/api/artisan/orders/{id}/items/{itemId}/batch` | ARTISAN | AssignOrderItemBatchDto | 200 |
| POST | `/api/artisan/orders/{id}/refunds/{refundId}/submit` | ARTISAN | reference, images | 200 |
| POST | `/api/orders` | BUYER | CreateOrderDto | 200, 201 |
| POST | `/api/orders/preview` | BUYER | PreviewCartDto | 200 |
| POST | `/api/orders/{id}/refunds` | BUYER, ADMIN | reason, bankBin, bankAccountNumber, bankAccountHolder | 201 |
| GET | `/api/orders/{id}/refunds/{refundId}/images/{imageId}` | BUYER, ARTISAN, ADMIN | — | 200 |
| GET | `/api/admin/orders` | ADMIN | — | 200 |
| GET | `/api/admin/orders/refunds` | ADMIN | — | 200 |
| POST | `/api/admin/orders/{id}/refunds/{refundId}/forward` | ADMIN | ForwardRefundDto | 200 |
| POST | `/api/admin/orders/{id}/refunds/{refundId}/return-to-workshop` | ADMIN | RefundReasonDto | 200 |
| POST | `/api/admin/orders/{id}/refunds/{refundId}/confirm` | ADMIN | ConfirmRefundDto | 200 |
| POST | `/api/admin/orders/{id}/refunds/{refundId}/reject` | ADMIN | RefundReasonDto | 200 |
| POST | `/api/orders/{id}/cancel` | BUYER | CancelOrderDto | 200 |
| POST | `/api/artisan/orders/{id}/cancel` | ARTISAN | CancelOrderDto | 200 |
| POST | `/api/admin/orders/{id}/cancel` | ADMIN | CancelOrderDto | 200 |

<!-- /operations -->
