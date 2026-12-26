# Kiến trúc

```mermaid
flowchart LR
  B[Trình duyệt<br/>React] -->|"/api, /uploads"| N[Nginx<br/>hoặc Vite khi dev]
  N --> A[Backend<br/>NestJS]
  A --> D[(PostgreSQL)]
  A --> S[Kho ảnh<br/>ổ đĩa hoặc Cloudinary]
```

Frontend và backend là hai dự án riêng, chỉ trao đổi qua API JSON.

## Thư mục

```
backend/
├─ prisma/            schema.prisma, migrations/, seed.ts, data/ (xưởng mẫu dạng JSON)
├─ src/
│  ├─ config/         đọc và kiểm tra biến môi trường
│  ├─ common/         phân quyền, xử lý lỗi, phân trang, tiện ích
│  ├─ storage/        xử lý và lưu ảnh
│  └─ modules/        mỗi nghiệp vụ một thư mục
└─ test/              test chạy với database thật

frontend/src/
├─ app/               router, providers
├─ layouts/           khung trang công khai và trang quản lý
├─ components/        ui (shadcn) và common (dùng chung)
├─ features/          mỗi nghiệp vụ một thư mục
├─ lib/               gọi API, định dạng tiền và ngày
├─ stores/            phiên đăng nhập, giỏ hàng
└─ types/             kiểu dữ liệu của API
```

Hai bên đặt tên giống nhau: `backend/src/modules/rfqs` đi với `frontend/src/features/rfqs`.

## Một request đi qua đâu

Ví dụ nghệ nhân sửa giá tranh, `PATCH /api/artworks/:id`:

1. **Guard** kiểm tra lần lượt: token hợp lệ, đã đổi mật khẩu tạm, không gọi quá nhanh, đúng vai trò.
2. **Pipe** kiểm tra dữ liệu theo DTO. Sai thì trả lỗi 400.
3. **Controller** nhận dữ liệu và gọi service, không chứa nghiệp vụ.
4. **Service** kiểm tra tranh có thuộc xưởng của người này không, rồi ghi database qua Prisma.
5. **Filter** đổi mọi lỗi thành JSON cùng một dạng, không lộ chi tiết bên trong.

Ở frontend, trang gọi hook trong `queries.ts` hoặc `api.ts` của feature. TanStack Query giữ dữ liệu và tải lại phần bị ảnh hưởng sau mỗi thay đổi, không tải lại cả trang.

## Thêm một tính năng

1. **Database:** sửa `schema.prisma`, chạy `npm run prisma:migrate`.
2. **Backend:** trong `modules/<tên>/` viết DTO, service, controller. Đặt `@Roles(...)` hoặc `@Public()` cho từng API. API không có hai nhãn này vẫn yêu cầu đăng nhập.
3. **Quyền sở hữu:** service phải lọc theo người dùng hiện tại, vì `@Roles` chỉ kiểm tra vai trò.
4. **Test:** viết `*.spec.ts` cạnh file, thêm e2e nếu liên quan tới quyền hoặc tiền.
5. **Frontend:** thêm kiểu vào `types/api.ts`, hàm gọi API, trang, rồi khai báo trong `app/router.tsx`.
6. **Tài liệu:** chạy `npm run openapi` để cập nhật danh sách API.

## Kiểm tra dữ liệu nhập

Frontend kiểm tra bằng zod để báo lỗi ngay trên form. Backend kiểm tra lại bằng class-validator, vì request có thể gửi thẳng không qua giao diện. Database có thêm ràng buộc cuối cùng, ví dụ tồn kho không âm.

## Ảnh

Backend xử lý mọi ảnh bằng sharp trước khi lưu: kiểm tra nội dung thật của file, xoay đúng chiều, đổi sang WebP. Thông tin kèm theo ảnh như vị trí chụp cũng bị bỏ đi.

| Loại | Lưu gì | Ai xem được |
|---|---|---|
| Tác phẩm, xưởng, bìa tin tức | 3 cỡ: 320, 800 và 2000 px | Mọi người |
| Công đoạn sản xuất, tham khảo cho RFQ | 1 bản, kho riêng tư | Chỉ qua API có kiểm tra quyền |

Có hai kho ảnh, chọn bằng `STORAGE_DRIVER`: `local` lưu trên ổ đĩa, `cloudinary` dùng CDN. Code nghiệp vụ chỉ gọi `StorageProvider` nên không cần biết đang dùng kho nào.

## Tốc độ

- Danh sách dùng ảnh nhỏ và phân trang.
- Mỗi trang là một file JavaScript riêng, chỉ tải khi mở.
- TanStack Query giữ kết quả, quay lại trang cũ không phải chờ.
- Nginx nén dữ liệu và cho trình duyệt giữ file tĩnh một năm.

## Việc chạy nền

Mỗi phút backend tự làm ba việc:

- Hủy đơn quá hạn và trả hàng về kho.
- Hoàn tất biên nhận thu tiền còn dang dở, nếu server dừng đột ngột.
- Thử xóa lại ảnh Cloudinary chưa xóa được (chỉ khi dùng Cloudinary).
