# API backend vCraft

## Phiên đăng nhập và giới hạn yêu cầu

- `POST /api/auth/login` nhận JSON. Login và refresh trả `{user, accessToken}` với `Cache-Control: no-store`. Refresh token chỉ được gửi trong cookie HttpOnly `vcraft_refresh` có path `/api/auth`. Các API cần JWT vẫn dùng `Authorization: Bearer <accessToken>`.
- Refresh và logout cần cookie cùng header `X-Vcraft-Session: 1`. Gửi với `withCredentials: true` hoặc `credentials: 'include'`. Mỗi lần refresh thành công thay cookie. Cookie trước còn dùng được tối đa 30 giây, để người dùng tải lại trang liên tiếp không bị đăng xuất. Logout thu hồi phiên, cả các phiên đang trong 30 giây đó, và xóa cookie. Access token đã cấp còn hiệu lực đến khi hết hạn nếu tài khoản vẫn hợp lệ.
- Mặc định trong 60 giây mỗi IP có 10 lượt login. Mỗi tài khoản có 20 lượt upload dùng chung giữa các API ảnh và 10 lượt tạo hoặc gửi RFQ. Khi nhận 429, đọc `Retry-After` theo giây. Yêu cầu thất bại sau bước kiểm tra hạn mức cũng tính một lượt.
- Lỗi máy chủ trả `statusCode`, `message` và `requestId`. Dùng `requestId` để đối chiếu log máy chủ.

<!-- operations -->

| HTTP | Đường dẫn | Quyền | Dữ liệu | Thành công |
|---|---|---|---|---|
| GET | `/api/health` | Công khai | — | 200 |
| POST | `/api/auth/register` | Công khai | RegisterDto | 201 |
| POST | `/api/auth/login` | Công khai | LoginDto | 200 |
| POST | `/api/auth/refresh` | Cookie | — | 200 |
| POST | `/api/auth/logout` | Cookie | — | 204 |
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
| POST | `/api/rfqs/{id}/complete` | BUYER | VersionedDto | 200 |
| PATCH | `/api/rfqs/{id}/status` | BUYER, ADMIN | ChangeRfqStatusDto | 200 |
| POST | `/api/rfqs/{rfqId}/bids` | ARTISAN | CreateBidDto | 201 |
| GET | `/api/rfqs/{rfqId}/bids` | BUYER | — | 200 |
| GET | `/api/bids/mine` | ARTISAN | — | 200 |
| PATCH | `/api/bids/{id}/withdraw` | ARTISAN | — | 200 |
| POST | `/api/rfqs/{rfqId}/accept` | BUYER | AcceptBidsDto | 201 |
| PUT | `/api/rfqs/{rfqId}/selection` | BUYER | AllocateBidsDto | 200 |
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
| GET | `/api/orders/mine` | BUYER | — | 200 |
| GET | `/api/artisan/orders` | ARTISAN | — | 200 |
| GET | `/api/orders/{id}` | BUYER, ARTISAN, ADMIN | — | 200 |
| POST | `/api/artisan/orders/{id}/payment` | ARTISAN | ConfirmPaymentDto | 200 |
| POST | `/api/artisan/orders/{id}/confirm` | ARTISAN | — | 200 |
| POST | `/api/artisan/orders/{id}/process` | ARTISAN | — | 200 |
| POST | `/api/artisan/orders/{id}/ship` | ARTISAN | — | 200 |
| POST | `/api/artisan/orders/{id}/deliver` | ARTISAN | — | 200 |
| POST | `/api/orders` | BUYER | CreateOrderDto | 200, 201 |
| POST | `/api/orders/preview` | BUYER | PreviewCartDto | 200 |
| POST | `/api/orders/{id}/refunds` | BUYER, ADMIN | RefundReasonDto | 201 |
| GET | `/api/admin/orders/refunds` | ADMIN | — | 200 |
| POST | `/api/admin/orders/{id}/refunds/{refundId}/confirm` | ADMIN | ConfirmRefundDto | 200 |
| POST | `/api/admin/orders/{id}/refunds/{refundId}/reject` | ADMIN | RefundReasonDto | 200 |
| POST | `/api/orders/{id}/cancel` | BUYER | CancelOrderDto | 200 |
| POST | `/api/artisan/orders/{id}/cancel` | ARTISAN | CancelOrderDto | 200 |
| POST | `/api/admin/orders/{id}/cancel` | ADMIN | CancelOrderDto | 200 |

<!-- /operations -->
