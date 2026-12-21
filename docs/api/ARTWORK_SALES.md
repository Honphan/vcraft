# Quản lý giá và tồn kho tranh

Phần này triển khai trong module `backend/src/modules/artworks`, dùng các cột `displayPrice`, `saleEnabled`, `stockQuantity` đã có. Không cần migration mới; database vẫn phải được áp đầy đủ các migration hiện có, gồm CHECK tồn kho không âm.

## API và quyền truy cập

Các đường dẫn có prefix `/api`.

| API | Quyền và hành vi |
|---|---|
| `POST /artworks` | ARTISAN tạo tranh cho xưởng của mình; nhận thêm `saleEnabled`, tồn mặc định 0. |
| `PATCH /artworks/:id` | Chỉ ARTISAN sở hữu tranh sửa thông tin, giá, cờ bán; không nhận `stockQuantity`. |
| `PATCH /artworks/:id/inventory` | Chỉ ARTISAN sở hữu tranh; body `{ "delta": 10 }` để nhập thêm hoặc `{ "delta": -3 }` để xuất bớt. |
| `GET /artworks/:idOrSlug` | Public; hỗ trợ UUID lẫn slug cũ; chỉ trả tranh PUBLISHED thuộc xưởng APPROVED. |
| `GET /artworks` | Giữ lọc/phân trang hiện có; bổ sung `workshop.approvalStatus` trong kết quả. |
| `GET /artworks/mine` | ARTISAN xem tranh của xưởng mình, gồm cả nháp/lưu trữ và thông tin giá, cờ bán, tồn kho. |

Sai role trả 403; thiếu JWT ở mutation trả 401; không có xưởng hoặc tranh không thuộc xưởng của người gọi trả 404. ADMIN không được sửa giá/kho thay ARTISAN qua các endpoint này. Nghệ nhân vẫn có thể chuẩn bị thông tin tranh trước khi xưởng được duyệt; mua trực tiếp cần xưởng APPROVED.

## Giá và trạng thái bán

Ví dụ bật bán với giá mới:

```json
{ "displayPrice": 250000, "saleEnabled": true }
```

Service tính **giá và cờ bán hiệu lực sau cập nhật** bằng field request nếu có, hoặc giá trị đang lưu trong DB nếu field bị bỏ qua. Khi cờ bán hiệu lực là true, giá phải hữu hạn và >0; sai trả 400. Do đó chỉ gửi `saleEnabled: true` có thể dùng giá DB hợp lệ, và chỉ gửi `displayPrice: 0` khi tranh đang bán vẫn bị chặn. Có thể đồng thời tắt bán và xóa giá bằng `{ "saleEnabled": false, "displayPrice": null }`.

DTO giới hạn giá không âm, tối đa hai số lẻ và không vượt Decimal(14,2). `saleEnabled` phải là boolean; null/chuỗi không được chấp nhận. Giá trong response giữ cách serialize Decimal hiện có của Prisma.

## Điều chỉnh kho và thao tác đồng thời

`delta` phải là số nguyên khác 0, từ -2147483647 đến 2147483647. Không nhận số tồn tuyệt đối ở create/PATCH thông thường, vì số đó có thể đã cũ sau khi một người khác mua hàng.

Create, sửa giá/cờ bán và điều chỉnh kho chạy trong transaction ReadCommitted. Service khóa xưởng theo owner, rồi khóa tranh thuộc xưởng, theo thứ tự **Workshop → Artwork** của đặc tả checkout. Kiểm tra giá cuối cùng diễn ra sau khi giữ khóa, tránh hai request cùng tạo ra cờ bán true với giá không hợp lệ.

Kho cập nhật bằng phép cộng `stockQuantity += delta` trong SQL. Giảm yêu cầu `stockQuantity >= -delta`; tăng yêu cầu `stockQuantity <= 2147483647 - delta`. Không đủ hàng hoặc vượt giới hạn trả 409 và rollback. Tồn trả về được đọc trong cùng transaction. API delta chưa có Idempotency-Key: frontend không tự gửi lại mutation khi lỗi mạng vì request trước có thể đã commit; cần tải lại tồn và kiểm tra trước khi điều chỉnh mới.

## Frontend và phần triển khai tiếp theo

Trong trang tác phẩm của xưởng, nghệ nhân có thể sửa giá/cờ bán và nhập delta kho. Giao diện chỉ cho mua trực tiếp khi tranh PUBLISHED, bật bán, tồn >0, giá >0 và xưởng APPROVED; tranh mẫu minh họa không phải hàng được xác nhận có thể mua. Đây là kiểm tra UX: checkout backend sau này vẫn phải đọc lại toàn bộ điều kiện dưới khóa.

Orders hiện mới có bộ khung. Giỏ không tự sinh mã đơn hoặc báo đặt thành công; cần hoàn thiện API Orders trước khi nhận đơn mua trực tiếp. Luồng yêu cầu báo giá RFQ vẫn sử dụng được ở mức triển khai hiện có.

Kiểm thử bằng mock/ValidationPipe chỉ xác minh nghiệp vụ, validation và guard. Cần PostgreSQL thật với nhiều kết nối để xác minh khóa và các race nhập/xuất kho, sửa giá/bật bán và checkout đồng thời.
