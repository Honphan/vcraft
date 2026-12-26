# Nghiệp vụ

## Ba vai trò

**Nghệ nhân** (`ARTISAN`) có một xưởng.

- Tự đăng ký rồi chờ BQL duyệt, hoặc được BQL cấp tài khoản.
- Viết hồ sơ xưởng: câu chuyện gia đình, ảnh, vị trí, giờ đón khách, chứng nhận chất lượng.
- Đăng tranh, đặt giá, quản lý tồn kho.
- Tạo lô sản xuất, ghi từng công đoạn kèm ảnh, tải mã QR để dán lên tranh.
- Xử lý đơn mua lẻ, chào giá cho đơn sỉ và báo tiến độ.

**Khách mua** (`BUYER`)

- Xem tranh, xưởng, bản đồ, tin tức và quét mã QR mà không cần đăng nhập.
- Mua lẻ: thêm vào giỏ, đặt hàng, theo dõi đơn, yêu cầu hoàn tiền.
- Mua sỉ: gửi yêu cầu báo giá, so sánh các báo giá, chia số lượng cho nhiều xưởng.

**Ban quản lý** (`ADMIN`)

- Duyệt hoặc từ chối xưởng (từ chối phải ghi lý do), xác minh chứng nhận.
- Cấp, khóa và mở khóa tài khoản.
- Điều phối đơn sỉ: mời thêm xưởng, phân bổ thay khách, hủy khi có sự cố.
- Theo dõi đơn hàng, xử lý hoàn tiền, đăng tin cộng đồng.

## Quy tắc chính

- Chỉ xưởng **đã được duyệt và chủ xưởng không bị khóa** mới hiện công khai và nhận đơn.
- Trang truy xuất QR vẫn mở được khi xưởng bị khóa hoặc tranh đã lưu trữ, vì mã đã in ra không thu hồi được.
- Chứng nhận chỉ hiện công khai sau khi BQL xác minh.
- Tranh đã có đơn hàng hoặc lô sản xuất thì không xóa được, chỉ lưu trữ.
- Lô sản xuất chỉ đi tới: dự kiến → đang làm → hoàn thành.
- Tranh bật bán mới mua lẻ được. Tranh chưa bật bán chỉ đặt qua yêu cầu báo giá.

Các bước của đơn lẻ và đơn sỉ nằm ở [06. Đơn hàng và báo giá](06-don-hang-bao-gia.md).

## Đối chiếu với đề bài

| Yêu cầu | Trang trong ứng dụng |
|---|---|
| Hồ sơ xưởng: lịch sử, ảnh, chứng nhận | `/artisan/profile`, hiện ở `/workshops/:slug` |
| Đăng sản phẩm kèm nhật ký sản xuất | `/artisan/artworks`, `/artisan/batches` |
| Nghệ nhân nhận và phản hồi yêu cầu báo giá | `/artisan/invitations` |
| Xem sản phẩm theo xưởng, theo phân loại | `/workshops/:slug`, `/artworks` (lọc theo chủ đề) |
| Bản đồ làng nghề, ghim và popup, xưởng đang đón khách | `/map` |
| Tạo yêu cầu báo giá, gửi tới xưởng phù hợp | `/buyer/rfqs/new` |
| Duyệt và cấp tài khoản cho hộ gia đình | `/admin`, `/admin/users` |
| Tin tức cộng đồng | `/admin/news`, hiện ở `/news` |
| Mã QR cho mỗi lô, trang kể câu chuyện | `/trace/:batchCode` |
| Luồng trạng thái báo giá, khóa bản ghi | [06. Đơn hàng và báo giá](06-don-hang-bao-gia.md) |
| BQL phân bổ đơn lớn cho nhiều hộ | `/admin/rfqs` |
| Tải nhiều ảnh, tối ưu kích thước | Mỗi ảnh album lưu 3 cỡ WebP, xem [02. Kiến trúc](02-kien-truc.md#ảnh) |

### Tiêu chí chấm điểm

| Tiêu chí | Hệ số | Xem ở đâu |
|---|---|---|
| Chức năng | 0,35 | Bảng trên |
| Giao diện đẹp, responsive, có bản sắc | 0,2 | Trang chủ, triển lãm, trang truy xuất |
| Thiết kế logic, dễ dùng | 0,1 | [Kịch bản demo](08-kiem-thu.md#kịch-bản-demo) |
| Hiệu năng, tải từng phần bằng JSON | 0,1 | [Kiến trúc: tốc độ](02-kien-truc.md#tốc-độ) |
| Phong cách lập trình | 0,05 | [Kiến trúc](02-kien-truc.md) |
| Xử lý nhập liệu | 0,05 | [Kiến trúc: kiểm tra dữ liệu](02-kien-truc.md#kiểm-tra-dữ-liệu-nhập) |
| An ninh | 0,05 | [Bảo mật](05-bao-mat.md) |
| Định tuyến URL | 0,05 | `frontend/src/app/router.tsx`, đường dẫn dùng tên như `/artworks/dam-cuoi-chuot` |
| Thao tác CSDL hướng đối tượng | 0,05 | Prisma, xem [Cơ sở dữ liệu](03-co-so-du-lieu.md) |

## Chưa làm

- Quên mật khẩu qua email. Hiện tại BQL cấp tài khoản mới, hoặc người dùng tự đổi khi còn nhớ mật khẩu cũ.
- Cổng thanh toán. Khách chuyển thẳng vào tài khoản của xưởng, xưởng tự đối soát và xác nhận bằng tay.
- Chạy nhiều bản backend cùng lúc, vì bộ đếm giới hạn tần suất nằm trong bộ nhớ của từng bản.
