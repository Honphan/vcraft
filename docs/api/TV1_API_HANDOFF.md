# vCraft · Bàn giao API cho TV1

**Phạm vi** · 9 màn hình, đối chiếu với backend tại commit `082ff58`. Các đường dẫn trong bảng đã bao gồm `/api`. Khi chạy local, ghép với `http://localhost:3000`. Nếu client đã có base URL kết thúc bằng `/api`, bỏ phần đó ở đầu đường dẫn.

| Thành phần giao diện | API cần tích hợp |
|---|---|
| [1. Chi tiết sản phẩm](#san-pham) | Đọc tranh theo ID hoặc slug, giá, trạng thái bán, tồn kho và ảnh |
| [2. Checkout](#checkout) | Tạo đơn, gửi lại an toàn khi mất phản hồi |
| [3. Đơn hàng Buyer](#buyer) | Danh sách, chi tiết, hủy đơn |
| [4. Dashboard Artisan](#artisan) | Quản lý đơn, thanh toán, giao hàng, tồn kho và tiến độ sản xuất |
| [5. Đặt làm riêng](#rfq) | Tạo, sửa, gửi yêu cầu báo giá (RFQ), chọn xưởng |
| [6. Báo giá](#bid) | Xem lời mời, gửi, rút và chấp nhận báo giá |
| [7. Dashboard Admin](#admin) | Phân bổ sản lượng, bắt đầu sản xuất, xác nhận giao RFQ |
| [8. Truy xuất QR](#qr) | Lấy mã QR, đọc lô và hiển thị ảnh công đoạn |
| [9. Quản lý ảnh](#anh) | Upload multipart, xóa ảnh album, thay và đọc ảnh mẫu RFQ |

**Quy ước tích hợp**

- Hàng ghi “Công khai” không cần token. Các hàng còn lại dùng `Authorization: Bearer <accessToken>`. Thay phần trong `{...}` bằng ID thật. Các ID là UUID, trừ slug và mã lô.
- Gửi JSON cho thao tác ghi, trừ upload dùng `FormData`. Không gửi thêm thuộc tính ngoài DTO. Phản hồi trả trực tiếp, không bọc trong `data`. Danh sách phân trang trả `{items, meta: {page, limit, total, totalPages}}`.
- Khi gặp 401, kiểm tra phiên đăng nhập. Với 403, kiểm tra vai trò. Với 404, tài nguyên có thể đã bị ẩn hoặc nằm ngoài phạm vi người gọi. Khi gặp 409, tải lại trạng thái, tồn kho hoặc phiên bản trước khi cho người dùng thử lại.
- [Swagger local](http://localhost:3000/api/docs) mở khi chạy backend ở môi trường phát triển. Có thể nhập [openapi.yaml](openapi.yaml) vào Postman. Xem thêm [hợp đồng API](API_CONTRACT.md) và [kết quả kiểm thử](../testing/BACKEND_TEST_REPORT.md).

<a id="san-pham"></a>
## 1. Trang chi tiết sản phẩm

| API | Quyền | Dữ liệu dùng trên giao diện |
|---|---|---|
| `GET /api/artworks/{idOrSlug}` | Công khai | `id`, `workshopId`, `title`, `displayPrice`, `saleEnabled`, `stockQuantity`, `coverUrl`, `images[]`, `workshop`, `batches[]` |

Chỉ bật nút mua khi `saleEnabled` là true, giá dương và còn hàng. Dùng `id` của tranh cho checkout, kể cả khi mở trang bằng slug. Dùng `batches[].batchCode` để mở trang truy xuất. Backend chỉ trả tranh PUBLISHED của xưởng APPROVED.

<a id="checkout"></a>
## 2. Trang checkout

| API | Quyền | Kết quả |
|---|---|---|
| `POST /api/orders` | Buyer | 201 tạo đơn mới. 200 trả đơn đã tạo khi gửi lại cùng khóa và nội dung |

Tạo một `Idempotency-Key` cho mỗi lần người dùng quyết định mua, có thể dùng `crypto.randomUUID()`. Nếu mất phản hồi, gửi lại **cùng khóa và cùng nội dung**. Không tạo khóa mới cho mỗi lần thử lại. Mỗi đơn chỉ chứa tranh của một xưởng.

```http
POST /api/orders
Authorization: Bearer <buyerToken>
Idempotency-Key: demo-checkout-001
Content-Type: application/json

{
  "receiverName": "Nguyễn Minh",
  "receiverPhone": "0900000000",
  "deliveryAddress": "Hà Nội",
  "paymentMethod": "COD",
  "items": [
    { "artworkId": "4f54bd8e-9cb3-45f9-86fc-42bc46af8524", "quantity": 2 }
  ]
}
```

Thay UUID minh họa bằng ID thật. Có thể thêm `note`. Hai phương thức thanh toán là `COD` và `BANK_TRANSFER`. Server tính giá và phí giao hàng. Không gửi `buyerId`, `unitPrice`, `paymentStatus` hoặc `role`. Dùng `id` để điều hướng, `orderCode` để hiển thị, `shippingFee` và `totalAmount` từ phản hồi để hiển thị tiền. Nếu gặp 409 với `OUT_OF_STOCK`, cập nhật lại giỏ hàng.

<a id="buyer"></a>
## 3. Trang đơn hàng Buyer

| API | Thao tác của Buyer |
|---|---|
| `GET /api/orders/mine` | Xem danh sách của mình. Query tùy chọn `page`, `limit`, `status` |
| `GET /api/orders/{id}` | Xem chi tiết và `items[]`. Dùng ID đơn, không dùng mã hiển thị |
| `POST /api/orders/{id}/cancel` | Hủy khi PENDING và UNPAID. Gửi `{"expectedStatus":"PENDING","reason":"Đổi ý"}`. Lý do tùy chọn |

Đơn PENDING chưa thanh toán có hạn 24 giờ. Dùng `expiresAt` để hiển thị thời hạn và đọc lại đơn khi hết giờ.

<a id="artisan"></a>
## 4. Dashboard Artisan

Các thao tác chỉ áp dụng cho xưởng của người đăng nhập. Bốn bước từ xác nhận đến giao xong không cần body.

| API | Khi nào sử dụng |
|---|---|
| `GET /api/artisan/orders` | Danh sách của xưởng, lọc bằng `page`, `limit`, `status` |
| `GET /api/orders/{id}` | Dùng chung API chi tiết với Buyer và Admin |
| `POST /api/artisan/orders/{id}/confirm` | PENDING chưa hết hạn → CONFIRMED |
| `POST /api/artisan/orders/{id}/process` | CONFIRMED → PROCESSING. Chuyển khoản phải được xác nhận PAID trước |
| `POST /api/artisan/orders/{id}/ship` | PROCESSING → SHIPPING |
| `POST /api/artisan/orders/{id}/deliver` | SHIPPING → DELIVERED |
| `POST /api/artisan/orders/{id}/payment` | Gửi `receivedAmount` bằng đúng `totalAmount`, dạng chuỗi hai chữ số thập phân. BANK_TRANSFER cần CONFIRMED và `reference`. COD cần DELIVERED |
| `POST /api/artisan/orders/{id}/cancel` | UNPAID và PENDING hoặc CONFIRMED. Gửi `expectedStatus` hiện tại và `reason` nếu có |
| `GET /api/artworks/mine` | Danh sách tranh của xưởng và tồn kho |
| `PATCH /api/artworks/{id}/inventory` | Gửi `{"delta":5}` để nhập thêm 5 bản hoặc số âm để giảm tồn |
| `GET /api/rfqs/{rfqId}/allocations` | Xem phần sản lượng được giao cho xưởng |
| `PATCH /api/allocations/{id}/status` | Gửi `{"status":"COMPLETED"}` khi hoàn thành phần việc đang sản xuất. Dùng ID phân bổ |

<a id="rfq"></a>
## 5. Trang đặt làm riêng

| API | Quyền và dữ liệu |
|---|---|
| `POST /api/rfqs` | Buyer tạo nháp với `{"title":"Tranh tặng khách","quantity":10}`. Có thể thêm `description`, `artworkId`, `requiredDate`, `deliveryAddress` |
| `GET /api/rfqs/mine` | Buyer xem danh sách yêu cầu của mình |
| `GET /api/rfqs/{id}` | Buyer sở hữu, Admin hoặc Artisan được mời xem chi tiết, lấy `status` và `version` |
| `PATCH /api/rfqs/{id}` | Buyer sửa nháp, gửi `version` và các trường cần đổi, ví dụ `{"version":0,"quantity":12}` |
| `GET /api/workshops` | Công khai. Lấy danh sách xưởng đã duyệt để chọn người nhận |
| `POST /api/rfqs/{id}/send` | Buyer gửi bản DRAFT với `{"version":1,"workshopIds":["<workshopId>"]}`. Bỏ hẳn `workshopIds` nếu muốn tự chọn xưởng phù hợp |

**Luôn lấy version mới nhất.** Tạo nháp trả version 0. Sửa nháp, cập nhật ảnh mẫu, gửi lời mời và các thay đổi báo giá đều có thể tăng version. Sau khi sửa ảnh, dùng version vừa nhận để gửi RFQ. Các số version trong ví dụ chỉ để minh họa.

<a id="bid"></a>
## 6. Trang báo giá

| API | Quyền và thao tác |
|---|---|
| `GET /api/rfqs/invited` | Artisan xem các RFQ mời xưởng mình |
| `POST /api/rfqs/{rfqId}/bids` | Artisan được mời gửi `{"unitPrice":150000,"offeredQuantity":10,"leadDays":3}`, có thể thêm `message` |
| `GET /api/bids/mine` | Artisan xem báo giá đã gửi, RFQ và phân bổ nếu có |
| `PATCH /api/bids/{id}/withdraw` | Artisan rút báo giá SUBMITTED khi RFQ còn mở. Không gửi body |
| `GET /api/rfqs/{rfqId}/bids` | Buyer sở hữu so sánh các báo giá |
| `POST /api/rfqs/{rfqId}/accept` | Buyer sở hữu gửi `{"version":2,"bidIds":["<bidId>"]}` khi RFQ ở BIDDING |

Buyer chỉ chọn báo giá. Không gửi `items` hoặc `allocatedQuantity` vào API accept. Sau khi chọn, RFQ chuyển sang ACCEPTED để Admin phân bổ.

<a id="admin"></a>
## 7. Dashboard Admin

**Cần có sẵn `rfqId`.** API hiện tại chưa có route cho Admin liệt kê toàn bộ RFQ. Nếu màn hình cần danh sách chờ phân bổ, đây là phần cần bổ sung. Không dùng `/api/rfqs/mine` cho Admin.

| API | Quyền và thao tác |
|---|---|
| `GET /api/admin/rfqs/{rfqId}/accepted-bids` | Admin lấy `version`, `quantity`, `bids[].id`, `workshopId`, `offeredQuantity` và phân bổ hiện có |
| `POST /api/admin/rfqs/{rfqId}/allocations` | Admin gửi `{"version":3,"items":[{"bidId":"<bidId>","allocatedQuantity":10}]}`. Mỗi bid đã chọn xuất hiện đúng một lần. Tổng phải khớp RFQ và không vượt năng lực từng xưởng |
| `GET /api/rfqs/{rfqId}/allocations` | Admin hoặc Buyer sở hữu xem tiến độ tất cả phần việc |
| `PATCH /api/rfqs/{id}/status` | Admin hoặc Buyer sở hữu gửi `version` và `status`. Chuyển IN_PRODUCTION khi đã phân bổ đủ, DELIVERED khi mọi phần việc COMPLETED. Có thể CANCELLED trước khi sản xuất |
| `GET /api/orders/{id}` | Admin tra cứu đơn mua trực tiếp theo ID |
| `POST /api/admin/orders/{id}/cancel` | Hủy đơn UNPAID từ PENDING, CONFIRMED, PROCESSING hoặc SHIPPING. Bắt buộc có `expectedStatus` và `reason` |
| `PATCH /api/admin/artworks/{id}/inventory` | Admin điều chỉnh tồn bằng `delta` nguyên khác 0 |

**Hai luồng giao hàng khác nhau.** Admin xác nhận giao RFQ qua `PATCH /api/rfqs/{id}/status`. Với đơn mua trực tiếp, chỉ Artisan sở hữu được gọi thao tác `deliver` ở mục 4.

<a id="qr"></a>
## 8. Trang truy xuất QR

| API | Quyền và kết quả |
|---|---|
| `GET /api/batches/{id}/qr` | Artisan sở hữu lấy ảnh PNG theo UUID của lô. QR mở trang giao diện `/trace/{batchCode}` |
| `GET /api/public/trace/{batchCode}` | Công khai. Lấy thông tin lô, tranh, xưởng, các công đoạn và `steps[].images[]` |
| `GET /api/v1/trace/images/{imageId}` | Công khai có điều kiện. Trả WebP theo ID ảnh. Có thể dùng trực tiếp `steps[].images[].url` với host của API |

Lô phải công khai, tranh PUBLISHED và xưởng APPROVED. Khi API trả 404, hiển thị thông báo không còn dữ liệu công khai. Không lưu URL Cloudinary hoặc tái sử dụng ảnh đã ẩn.

<a id="anh"></a>
## 9. Form quản lý ảnh

| API | Quyền | Trường và giới hạn |
|---|---|---|
| `POST /api/workshops/me/images` | Artisan sở hữu | `images`, tối đa 10 ảnh/xưởng |
| `POST /api/admin/workshops/{id}/images` | Admin | `images`, cùng hạn mức xưởng |
| `POST /api/artworks/{id}/images` | Artisan sở hữu hoặc Admin | `images`, tối đa 10 ảnh/tranh |
| `POST /api/batches/{id}/steps/{stepId}/images` | Artisan sở hữu hoặc Admin | `images`, tối đa 6 ảnh/công đoạn |
| `DELETE /api/workshops/me/images/{imageId}` | Artisan sở hữu | 204, không đọc JSON |
| `DELETE /api/artworks/{id}/images/{imageId}` | Artisan sở hữu | 204, không đọc JSON |
| `POST /api/rfqs/{id}/reference-image` | Buyer sở hữu nháp | `image`, thêm 1 ảnh khi chưa có |
| `PUT /api/rfqs/{id}/reference-image` | Buyer sở hữu nháp | `image`, thay ảnh hiện có |
| `DELETE /api/rfqs/{id}/reference-image` | Buyer sở hữu nháp | Trả `referenceImageUrl: null` cùng version mới |
| `GET /api/rfqs/{id}/reference-image` | Buyer sở hữu, Admin hoặc xưởng được mời đủ điều kiện | Trả WebP. Tải kèm Bearer JWT và đọc bằng `response.blob()` |

Mỗi lần gửi tối đa 5 file cho album. Mỗi file tối đa 5 MiB, JPEG/PNG/WebP tĩnh, mỗi chiều 400–6000 px và tối đa 20 MP. Lặp lại tên trường `images` cho từng file. RFQ dùng `image` số ít. Để trình duyệt tự đặt `Content-Type` và multipart boundary.

```js
const form = new FormData();
for (const file of files) form.append('images', file);
const response = await fetch(`${apiOrigin}/api/artworks/${artworkId}/images`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${accessToken}` },
  body: form,
});
if (!response.ok) throw new Error(`Upload thất bại (HTTP ${response.status})`);
const images = await response.json();
```

Upload xưởng trả hồ sơ kèm ảnh. Upload tranh và công đoạn trả danh sách ảnh. Thao tác ghi ảnh RFQ trả `{id, referenceImageUrl, version}`. Hiện chưa có API xóa riêng từng ảnh công đoạn. Xem [đặc tả upload](UPLOAD_SPEC.md) để xử lý lỗi 413, 415 và 422.
