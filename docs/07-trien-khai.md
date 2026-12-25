# Triển khai

## Trên máy cá nhân

```bash
docker compose -f docker-compose.app.yml up -d --build
```

Lệnh này dựng PostgreSQL, chạy migration, nạp dữ liệu mẫu rồi mở web ở cổng 8080. Đổi cổng bằng `APP_PORT` và `APP_URL` trong file `.env` cạnh `docker-compose.app.yml`:

```bash
APP_PORT=9000
APP_URL=http://localhost:9000
```

## Trên server

### 1. Tạo file `.env`

Đặt cạnh `docker-compose.app.yml`. Không commit file này.

```bash
APP_URL=https://ten-mien-cua-ban.vn
APP_PORT=127.0.0.1:8080
TRUST_PROXY_HOPS=2

POSTGRES_PASSWORD=mat-khau-chi-gom-chu-va-so
JWT_ACCESS_SECRET=chuoi-ngau-nhien-thu-nhat
JWT_REFRESH_SECRET=chuoi-ngau-nhien-thu-hai

ADMIN_EMAIL=email-cua-ban
ADMIN_PASSWORD=mat-khau-tam
```

Tạo chuỗi ngẫu nhiên: `openssl rand -hex 32`. Mật khẩu PostgreSQL chỉ dùng chữ và số, vì nó nằm trong một đường dẫn kết nối.

Khi `APP_URL` là tên miền thật:

- Ứng dụng **từ chối khởi động** nếu hai secret còn là giá trị mẫu hoặc giống nhau.
- Không tạo tài khoản mẫu. Chỉ có admin từ `ADMIN_EMAIL`, và phải đổi mật khẩu khi đăng nhập lần đầu.
- Bắt buộc dùng HTTPS.

### 2. Đặt HTTPS phía trước

Docker chỉ mở HTTP, nên cần một proxy lo chứng chỉ. Ví dụ với [Caddy](https://caddyserver.com), nội dung `Caddyfile`:

```
ten-mien-cua-ban.vn {
  reverse_proxy 127.0.0.1:8080
}
```

`TRUST_PROXY_HOPS` là số proxy đứng trước backend: 1 nếu chỉ có Nginx trong Docker, 2 nếu có thêm Caddy. Đặt sai thì giới hạn tần suất tính nhầm địa chỉ người dùng.

### 3. Chạy

```bash
docker compose -f docker-compose.app.yml up -d --build
docker compose -f docker-compose.app.yml logs -f api
```

Kiểm tra `https://ten-mien-cua-ban.vn/api/health` trả về thành công. Để cập nhật phiên bản, lấy code mới rồi chạy lại lệnh đầu. Migration tự chạy.

## Biến môi trường

Khi viết code, đặt trong `backend/.env` (mẫu: [`.env.example`](../backend/.env.example)). Khi dùng Docker, đặt trong `.env` ở thư mục gốc.

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `DATABASE_URL` | Kết nối PostgreSQL. Docker tự tạo | |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Khóa ký phiên đăng nhập, ít nhất 32 ký tự | |
| `CORS_ORIGIN` | Địa chỉ frontend được gọi API. Docker lấy từ `APP_URL` | `http://localhost:5173` |
| `FRONTEND_URL` | Địa chỉ ghi trong mã QR. Docker lấy từ `APP_URL` | `http://localhost:5173` |
| `PUBLIC_BASE_URL` | Địa chỉ ghi trong link ảnh khi lưu trên ổ đĩa. Docker lấy từ `APP_URL` | `http://localhost:3000` |
| `COOKIE_SAME_SITE` | Giữ `lax`. Chỉ đổi thành `none` khi frontend ở tên miền khác | `lax` |
| `TRUST_PROXY_HOPS` | Số proxy đứng trước backend | 0, Docker là 1 |
| `RATE_LOGIN`, `RATE_REGISTER`, `RATE_RFQ` | Số lần tối đa mỗi phút | 10 |
| `RATE_UPLOAD` | Số lần tải ảnh tối đa mỗi phút | 20 |
| `MAX_UPLOAD_MB` | Dung lượng mỗi ảnh, tối đa 10 | 10 |
| `STORAGE_DRIVER`, `CLOUDINARY_*` | Nơi lưu ảnh, xem bên dưới | `local` |
| `BANK_NAME`, `BANK_ACCOUNT_NUMBER`, `BANK_ACCOUNT_HOLDER` | Tài khoản nhận chuyển khoản. Thiếu một biến thì khách không thấy thông tin chuyển khoản | |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Admin đầu tiên | |
| `SEED_DEMO` | `true` để tạo tài khoản mẫu trên tên miền thật. Ai cũng biết mật khẩu mẫu, chỉ dùng cho bản demo | |

Mã QR chứa địa chỉ trong `FRONTEND_URL`. Đặt đúng tên miền **trước khi in mã**, vì mã đã in không đổi được.

## Lưu ảnh trên Cloudinary

Mặc định ảnh nằm trên ổ đĩa của server. Để dùng CDN:

1. Tạo tài khoản Cloudinary, chọn chế độ **Dynamic folders**.
2. Đặt `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Đủ ba biến thì ứng dụng tự chuyển sang Cloudinary.
3. Kiểm tra bằng `npm run test:cloudinary` trong `backend/`. Lệnh này tải ảnh thử lên tài khoản thật rồi xóa.

Đổi kho ảnh không chuyển ảnh cũ sang theo.

Dữ liệu từ phiên bản cũ có thể còn ảnh công đoạn hoặc ảnh RFQ ở chế độ công khai trên Cloudinary. `npm run images:migrate` liệt kê các ảnh đó, thêm `-- --apply` để chuyển sang riêng tư.

## Sao lưu

Cần sao lưu database và ba thư mục: `uploads`, `private-uploads`, `payment-receipts` (biên nhận thu tiền).

```bash
# Database
docker compose -f docker-compose.app.yml exec -T postgres pg_dump -U vcraft vcraft > vcraft.sql

# Ảnh và biên nhận
docker compose -f docker-compose.app.yml exec -T api tar czf - uploads private-uploads payment-receipts > files.tar.gz
```

Khôi phục vào một bản cài mới, trước khi có dữ liệu:

```bash
docker compose -f docker-compose.app.yml up -d postgres
docker compose -f docker-compose.app.yml exec -T postgres psql -U vcraft vcraft < vcraft.sql
docker compose -f docker-compose.app.yml up -d --build
docker compose -f docker-compose.app.yml exec -T api tar xzf - < files.tar.gz
```

Trên Windows, chạy các lệnh này trong Git Bash, vì PowerShell cũ làm hỏng dữ liệu khi dùng `>`.

`docker compose ... down -v` xóa toàn bộ dữ liệu. Hãy sao lưu trước.

## Lỗi hay gặp

| Hiện tượng | Nguyên nhân |
|---|---|
| Container `api` khởi động lại liên tục | Xem `logs api`. Thường do secret mẫu, hoặc `APP_URL` không dùng HTTPS |
| Đăng nhập xong tải lại trang thì mất phiên | Mở bằng HTTP trên tên miền thật, nên trình duyệt không lưu cookie |
| Ảnh, font hoặc bản đồ không hiện | Tên miền chưa có trong `frontend/security-headers.conf` |
| Lỗi 403 "Nguồn yêu cầu không được phép" | `CORS_ORIGIN` hoặc `APP_URL` khác địa chỉ đang mở |
| Migration dừng vì trùng mã giao dịch | Đối soát các đơn trùng, xem [03. Cơ sở dữ liệu](03-co-so-du-lieu.md#sửa-cấu-trúc) |
