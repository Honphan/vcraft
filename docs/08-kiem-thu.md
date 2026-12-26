# Kiểm thử và demo

## Chạy test

| Lệnh | Kiểm tra gì | Cần database |
|---|---|:-:|
| `npm test` trong `backend/` | Logic của từng service | Không |
| `npm run test:e2e` trong `backend/` | Gọi API thật: phân quyền, đơn hàng, báo giá, thao tác đồng thời | Có |
| `npm test` trong `frontend/` | Form, giỏ hàng, các trang chính | Không |

Khi mở pull request, GitHub Actions tự chạy lint, build và toàn bộ test ([`ci.yml`](../.github/workflows/ci.yml)).

### Test cần database

Test dùng database riêng, không đụng tới dữ liệu đang phát triển. Tên database phải kết thúc bằng `_test`. Tạo một lần:

```bash
docker compose up -d
docker exec vcraft-postgres createdb -U vcraft vcraft_test
```

Rồi chạy trong `backend/`:

```bash
# macOS, Linux, Git Bash
TEST_DATABASE_URL=postgresql://vcraft:vcraft@localhost:5432/vcraft_test npm run test:e2e
```

```powershell
# PowerShell
$env:TEST_DATABASE_URL = 'postgresql://vcraft:vcraft@localhost:5432/vcraft_test'
npm run test:e2e
```

Mỗi file test tự tạo schema tạm và xóa khi xong. Để chạy thêm nhóm test đơn hàng trên PostgreSQL thật, đặt `ORDERS_TEST_DATABASE_URL` cùng giá trị rồi chạy `npm test`.

## Kịch bản demo

Khoảng 15 phút. Dùng ba cửa sổ trình duyệt riêng cho ba tài khoản, mật khẩu `Vcraft@123`.

**Chuẩn bị**

- Chạy bằng Docker và mở thử mọi trang trước giờ thi.
- Để quét QR bằng điện thoại, điện thoại phải mở được địa chỉ trong mã. `localhost` không dùng được, nên cần bản đã đưa lên server. Nếu không có, nhập mã lô ở trang `/trace`.
- Tài khoản nhận tiền của các xưởng mẫu là số giả, quét mã QR sẽ báo không tìm thấy. Muốn demo quét thật thì đổi trong **Hồ sơ xưởng**.

**1. Khách tham quan** (không đăng nhập, 3 phút)

1. Trang chủ, triển lãm, lọc theo chủ đề, tìm "dam cuoi" không dấu.
2. Trang xưởng: câu chuyện gia đình và chứng nhận.
3. Bản đồ: bấm ghim để xem thông tin và giờ đón khách.
4. `/trace/DH-2026-001`: quá trình làm ra bức tranh.

**2. Nghệ nhân** (`nghenhan1@vcraft.vn`, 3 phút)

1. Đăng tranh mới, tải nhiều ảnh, đặt giá và tồn kho.
2. Tạo lô sản xuất, thêm công đoạn kèm ảnh, tải mã QR. Hoàn thành lô thì nhật ký khóa lại.
3. Thêm chứng nhận. Chuyển sang `admin@vcraft.vn` để xác minh.

**3. Mua lẻ** (3 phút)

1. `buyer@vcraft.vn` thêm tranh vào giỏ và đặt hàng.
2. Nghệ nhân thấy số đơn mới ở menu, rồi xác nhận, chuẩn bị và giao hàng.
3. Nếu chọn chuyển khoản: mã VietQR hiện ngay sau khi đặt, nghệ nhân nhập mã giao dịch để xác nhận đã nhận tiền.

**4. Đơn sỉ** (5 phút, phần quan trọng nhất)

1. Khách tạo yêu cầu 5.000 bức trong một tháng rồi gửi đi.
2. Hai nghệ nhân chào giá, mỗi người 3.000 bức.
3. BQL mở **Điều phối đơn sỉ**, chia 3.000 và 2.000. Thử chia quá số đã chào để thấy hệ thống từ chối.
4. Bắt đầu sản xuất. Hai xưởng báo hoàn thành, khách xác nhận đã nhận.

**5. Ban quản lý** (1 phút)

Từ chối một xưởng kèm lý do, xem xưởng gửi duyệt lại. Đăng một tin cộng đồng.

## Câu hỏi có thể gặp

| Câu hỏi | Trả lời ngắn | Chi tiết |
|---|---|---|
| Hai người cùng mua bức cuối thì sao? | Khóa bản ghi, người đến sau nhận thông báo hết hàng | [06](06-don-hang-bao-gia.md#khi-nhiều-người-thao-tác-cùng-lúc) |
| Vì sao không lưu token trong localStorage? | Mã độc trong trang đọc được localStorage, còn cookie `HttpOnly` thì không | [05](05-bao-mat.md#đăng-nhập) |
| Làm sao để tải nhanh khi có hàng trăm tranh? | Ảnh nhỏ WebP, phân trang, tải từng phần | [02](02-kien-truc.md#tốc-độ) |
| Đổi sang database khác được không? | Truy cập qua Prisma. Các câu khóa bản ghi và migration đang viết cho PostgreSQL nên cần sửa lại | [03](03-co-so-du-lieu.md) |
| Người dùng sửa ID trên URL thì sao? | Service kiểm tra chủ sở hữu, không chỉ vai trò | [05](05-bao-mat.md#phân-quyền) |
