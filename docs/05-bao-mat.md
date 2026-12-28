# Bảo mật

## Đăng nhập

| | Access token | Refresh token |
|---|---|---|
| Dùng để | Gọi API | Lấy access token mới |
| Sống bao lâu | 15 phút | 7 ngày |
| Lưu ở đâu | Bộ nhớ của trang web | Cookie `HttpOnly`, JavaScript không đọc được |

- Mỗi lần làm mới, server cấp refresh token mới. Token cũ chỉ còn dùng được 30 giây, để các tab mở cùng lúc không bị đăng xuất.
- Mỗi request đều đọc lại tài khoản từ database. Khóa tài khoản có hiệu lực ngay, không chờ token hết hạn.
- Đổi mật khẩu sẽ đăng xuất mọi thiết bị khác.
- Tài khoản do BQL cấp phải đổi mật khẩu tạm trước khi dùng chức năng khác.
- Mật khẩu lưu bằng bcrypt. Đăng nhập sai luôn báo giống nhau, không cho biết email có tồn tại hay không.

## Phân quyền

Mỗi API qua hai lớp:

1. **Vai trò**, khai báo bằng `@Roles(...)` ở controller.
2. **Quyền sở hữu**, kiểm tra trong service. Dữ liệu của người khác thường trả về 404 để không lộ là nó tồn tại.

Bảng dưới tóm tắt quyền. "Của mình" nghĩa là chỉ trên dữ liệu thuộc về tài khoản đó.

| Việc | Khách vãng lai | Khách mua | Nghệ nhân | BQL |
|---|:-:|:-:|:-:|:-:|
| Xem triển lãm, bản đồ, tin, truy xuất QR | ✓ | ✓ | ✓ | ✓ |
| Sửa hồ sơ xưởng, tranh, lô sản xuất | | | Của mình | |
| Chỉnh tồn kho | | | Của mình | ✓ |
| Đặt mua lẻ | | ✓ | | |
| Xem đơn lẻ | | Của mình | Của mình | ✓ |
| Xác nhận đơn, gắn lô sản xuất, giao hàng, xác nhận đã nhận tiền | | | Của mình | |
| Yêu cầu hoàn tiền | | Của mình | | ✓ |
| Duyệt, chuyển xưởng và hoàn tất hoàn tiền | | | | ✓ |
| Gửi biên lai hoàn tiền | | | Khi BQL đã chuyển | |
| Tạo, sửa, gửi RFQ | | Của mình | | |
| Mời thêm xưởng | | | | ✓ |
| Chào giá | | | Khi được mời | |
| Chọn báo giá, phân bổ, bắt đầu sản xuất | | Của mình | | ✓ |
| Xác nhận đã nhận hàng sỉ | | Của mình | | |
| Duyệt xưởng, xác minh chứng nhận, tài khoản, tin tức | | | | ✓ |

Quyền của từng API nằm trong [danh sách API](04-api.md#danh-sách-api).

## Các lớp bảo vệ khác

| Nguy cơ | Cách chặn |
|---|---|
| Trang web khác gửi request thay người dùng (CSRF) | Kiểm tra `Origin`, cookie `SameSite`, header `X-Vcraft-Session` khi làm mới và đăng xuất |
| Chèn mã độc vào trang (XSS) | React tự xử lý ký tự đặc biệt, Content-Security-Policy chỉ cho chạy script của trang |
| SQL injection | Prisma truyền tham số riêng, không ghép chuỗi |
| Gửi thừa trường, ví dụ tự đặt `role` | Từ chối trường không khai báo trong DTO. Đăng ký không nhận vai trò `ADMIN` |
| Dò mật khẩu, spam | Giới hạn số lần đăng nhập, đăng ký, tải ảnh và tạo RFQ trong mỗi phút |
| File giả ảnh | Đọc nội dung thật của file, giới hạn dung lượng và kích thước, luôn mã hóa lại |
| Lộ ảnh riêng tư | Ảnh công đoạn, ảnh RFQ và ảnh hoàn tiền nằm ngoài thư mục công khai, chỉ đọc qua API |
| Lộ liên hệ và tài khoản của xưởng | `PrismaService` ẩn sẵn các cột này. Số điện thoại chỉ trả cho khách có đơn hoặc đã chọn báo giá, tài khoản chỉ hiện khi đơn chuyển khoản đang chờ tiền |
| Lộ tài khoản nhận tiền hoàn của khách | Xưởng chỉ thấy khi BQL đã chuyển yêu cầu và đang chờ xưởng trả tiền |
| Lộ lô sản xuất đang ẩn | Khách chỉ thấy lô gắn với đơn khi xưởng đã công khai lô đó |
| Lộ thông tin khách mua sỉ | Xưởng chỉ thấy tên và email của khách sau khi khách chọn báo giá của mình |
| Lộ thông tin qua lỗi | Lỗi 500 chỉ trả `requestId`. Log không ghi nội dung request hay token |
| Triển khai với secret mẫu | Trên tên miền thật, ứng dụng từ chối khởi động |

Danh sách tên miền được phép tải ảnh, font và bản đồ nằm ở [`frontend/security-headers.conf`](../frontend/security-headers.conf). Khi thêm dịch vụ ngoài, phải bổ sung vào đó, nếu không trình duyệt sẽ chặn.

## Khi viết API mới

- [ ] Có `@Roles` hoặc `@Public`, hoặc cố ý cho mọi tài khoản đã đăng nhập.
- [ ] Service lọc theo chủ sở hữu, không tin ID gửi lên.
- [ ] DTO có giới hạn độ dài và khoảng giá trị cho mọi trường.
- [ ] Không trả về trường nội bộ như mã băm mật khẩu, khóa kho ảnh hay tài khoản ngân hàng của xưởng.
- [ ] Có test với tài khoản khác cùng vai trò, để chắc họ không xem được dữ liệu của nhau.
