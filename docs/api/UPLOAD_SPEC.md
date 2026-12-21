# Upload và đọc ảnh

Dùng `multipart/form-data` và Bearer JWT. Gửi nhiều ảnh bằng cách lặp lại trường `images`, không thêm dấu ngoặc vuông. RFQ nhận một trường `image`. Multer lưu trong bộ nhớ và từ chối trường văn bản. Không truyền ownerId, public_id hoặc URL do client tạo.

| Phương thức và đường dẫn | Quyền | Trường | Tổng số ảnh |
|---|---|---|---|
| POST /api/workshops/me/images | Artisan sở hữu | images | 10 |
| POST /api/admin/workshops/{id}/images | Admin | images | 10 |
| POST /api/artworks/{id}/images | Artisan sở hữu hoặc Admin | images | 10 |
| POST /api/batches/{id}/steps/{stepId}/images | Artisan sở hữu hoặc Admin, công đoạn phải thuộc đúng lô | images | 6 |
| POST /api/rfqs/{id}/reference-image | Buyer sở hữu bản DRAFT chưa có ảnh | image | 1 |
| PUT /api/rfqs/{id}/reference-image | Buyer sở hữu bản DRAFT đã có ảnh | image | 1 |

Mỗi lần gửi 1–5 ảnh, mỗi file tối đa 5 MiB (5 × 1024 × 1024 byte). Cấu hình `MAX_UPLOAD_MB` có thể hạ giới hạn. Sharp đọc nội dung và so sánh MIME. Chỉ nhận JPEG, PNG, WebP tĩnh. Mỗi chiều từ 400 đến 6000 pixel, tổng tối đa 20 triệu pixel. Ảnh lỗi giải mã không được ghi vào album.

## Ví dụ PowerShell

```powershell
$base = "http://localhost:3000/api"
curl.exe -H "Authorization: Bearer $env:ARTISAN_TOKEN" -F "images=@front.png" -F "images=@back.jpg" "$base/artworks/$env:ARTWORK_ID/images"
curl.exe -H "Authorization: Bearer $env:BUYER_TOKEN" -F "image=@sample.jpg" "$base/rfqs/$env:RFQ_ID/reference-image"
curl.exe -H "Authorization: Bearer $env:BUYER_TOKEN" "$base/rfqs/$env:RFQ_ID/reference-image" -o sample.webp
```

POST trả 201. Xưởng trả hồ sơ kèm danh sách ảnh. Tranh và công đoạn trả danh sách ảnh theo sortOrder. Thao tác thêm, thay hoặc gỡ ảnh RFQ trả `{id, referenceImageUrl, version}`. PUT và DELETE trả 200. Gỡ ảnh qua `DELETE /api/rfqs/{id}/reference-image`. Dùng version mới cho lần sửa hoặc gửi RFQ tiếp theo.

## Chuyển đổi và quyền đọc

- Sharp xoay theo EXIF và xuất WebP chất lượng 85 trong khung 2000 × 2000, giữ tỷ lệ, bỏ metadata và không phóng lớn. Ảnh xưởng và tác phẩm còn có bản thumb rộng tối đa 320 px, medium 800 px, chất lượng 80. Cột cloudinaryPublicId lưu mã bản large khi dùng Cloudinary. Ảnh đầu tiên làm bìa nếu tác phẩm chưa có bìa.
- Ảnh công đoạn và RFQ chỉ có một bản authenticated. Cần `STORAGE_DRIVER=cloudinary` cùng ba biến Cloudinary. Driver local chỉ phục vụ album công khai. Backend tạo URL ký ở phía máy chủ, giới hạn thời gian tải, từ chối redirect và stream WebP với `Cache-Control: private, no-store` cùng `X-Content-Type-Options: nosniff`.
- `GET /api/v1/trace/images/{imageId}` công khai khi lô publicVisible, tranh PUBLISHED và xưởng APPROVED. Kiểm tra ba điều kiện ở từng lần GET, kể cả sau khi quét QR. Không đủ điều kiện trả 404.
- `GET /api/rfqs/{id}/reference-image` yêu cầu JWT. Buyer chủ RFQ và Admin có quyền đọc. Artisan phải hoạt động, sở hữu xưởng được duyệt và được mời, RFQ thuộc SENT, BIDDING, ACCEPTED, IN_PRODUCTION hoặc DELIVERED. Thiếu JWT trả 401, ngoài phạm vi trả 404. URL từ API cần được gọi kèm token.
- Trước khi chuyển dữ liệu cũ, chạy `npm run prisma:deploy` rồi `npm run images:migrate` trong backend để kiểm kê. Sau khi xác nhận đúng tài khoản và dữ liệu, `npm run images:migrate -- --apply` chuyển ảnh hỗ trợ sang public_id mới và yêu cầu dọn bản cũ. Kiểm tra riêng URL ngoài hệ thống hoặc tệp local. Thay đổi đường dẫn DB không tự thu hồi bản đã tải xuống.

## Giao dịch và xử lý lỗi

Kiểm tra quyền sở hữu, quota rồi giải mã toàn bộ nhóm. Sau khi upload, transaction khóa đối tượng cha, kiểm tra lại quyền và số ảnh, tính sortOrder tiếp theo từ giá trị lớn nhất rồi ghi cả nhóm. Không giữ khóa lúc truyền ảnh. RFQ kiểm tra lại chủ sở hữu, DRAFT, version và sự tồn tại của ảnh dưới khóa.

Nếu một bước thất bại, backend thử xóa các bản vừa tạo, giữ lỗi chính và không xóa ảnh cũ của RFQ trước khi commit. Hàng đợi `cloudinary-cleanup` nằm ngoài thư mục public. Tác vụ được lưu trước khi xóa, thử lại khi khởi động và mỗi 60 giây. Kết quả ok hoặc not found kết thúc tác vụ. Cần duy trì volume và theo dõi lỗi ghi ổ đĩa. Tiến trình dừng đột ngột trước khi tạo tác vụ vẫn có thể để lại ảnh mồ côi.

| HTTP | Xử lý |
|---|---|
| 400 | Kiểm tra trường multipart, số file, kích thước và ảnh động |
| 401, 403, 404 | Kiểm tra JWT, vai trò và tài nguyên cha |
| 409 | Tải lại quota, version hoặc trạng thái trước khi thử lại |
| 413, 415, 422 | Giảm dung lượng, sửa MIME hoặc thay file không giải mã được |
| 500, 502, 503 | Kiểm tra DB, Cloudinary hoặc driver. Đọc lại album trước khi gửi lại vì upload không có Idempotency-Key |

Xem [ca UP-01 đến UP-05](../testing/BACKEND_TEST_REPORT.md) và [schema multipart](openapi.yaml).
