# Cơ sở dữ liệu

PostgreSQL 16, truy cập qua Prisma. Có **20 bảng**, định nghĩa trong [`schema.prisma`](../backend/prisma/schema.prisma).

## Sơ đồ

Sơ đồ chỉ ghi các cột quan trọng.

### Tài khoản và triển lãm

```mermaid
erDiagram
  users ||--o{ auth_sessions : "đăng nhập"
  users ||--o{ news_posts : "viết"
  users ||--o| workshops : "sở hữu"
  workshops ||--o{ workshop_images : ""
  workshops ||--o{ workshop_certificates : ""
  workshops ||--o{ artworks : "trưng bày"
  artworks ||--o{ artwork_images : ""
  artworks ||--o{ production_batches : "được làm trong"
  production_batches ||--o{ production_steps : "gồm"
  production_steps ||--o{ production_step_images : ""

  users {
    uuid id PK
    string email UK
    enum role
    enum status
    bool must_change_password
  }
  workshops {
    uuid owner_id FK, UK
    string slug UK
    enum approval_status
    string review_note
    string contact_phone
    string bank_bin
    string bank_account_number
    string bank_account_holder
    decimal latitude
    decimal longitude
  }
  workshop_certificates {
    string name
    string issuer
    datetime verified_at
  }
  artworks {
    string slug UK
    enum status
    decimal display_price
    bool sale_enabled
    int stock_quantity
  }
  production_batches {
    string batch_code UK
    int quantity
    enum status
  }
  production_steps {
    enum kind
    datetime occurred_at
  }
```

### Đơn sỉ

```mermaid
erDiagram
  users ||--o{ rfqs : "tạo"
  artworks |o--o{ rfqs : "mẫu"
  rfqs ||--o{ rfq_invitations : "gửi tới"
  workshops ||--o{ rfq_invitations : "được mời"
  rfqs ||--o{ bids : "nhận"
  workshops ||--o{ bids : "chào giá"
  bids ||--o| order_allocations : "được giao"

  rfqs {
    int quantity
    date required_date
    enum status
    int version
    string cancel_reason
  }
  bids {
    decimal unit_price
    int offered_quantity
    int lead_days
    enum status
  }
  order_allocations {
    uuid bid_id FK, UK
    int allocated_quantity
    enum status
  }
```

### Đơn lẻ

```mermaid
erDiagram
  users ||--o{ orders : "đặt"
  workshops ||--o{ orders : "bán"
  orders ||--|{ order_items : "gồm"
  artworks ||--o{ order_items : ""
  production_batches |o--o{ order_items : "xuất từ lô"
  orders ||--o{ order_refunds : "hoàn tiền"
  order_refunds ||--o{ order_refund_images : "ảnh"
  order_refunds ||--o{ refund_returns : "bị trả lại"
  refund_returns |o--o{ order_refund_images : "biên lai cũ"

  orders {
    string order_code UK
    decimal shipping_fee
    decimal total_amount
    enum status
    enum payment_status
    string payment_reference UK
    datetime expires_at
  }
  order_items {
    uuid batch_id FK
    int quantity
    decimal unit_price
    decimal line_total
  }
  order_refunds {
    enum status
    string reason
    string bank_account_number
    decimal amount
    string reference UK
    datetime resolved_at
  }
  order_refund_images {
    enum kind
    string storage_key UK
  }
  refund_returns {
    string reference
    string reason
    datetime returned_at
  }
```

## Các bảng

| Nhóm | Bảng | Lưu gì |
|---|---|---|
| Tài khoản | `users` | Tài khoản của cả ba vai trò |
| | `auth_sessions` | Phiên đăng nhập, chỉ lưu mã băm của refresh token |
| | `news_posts` | Tin tức cộng đồng, mỗi bài một ảnh bìa |
| Triển lãm | `workshops` | Hồ sơ xưởng, số điện thoại và tài khoản nhận tiền. Mỗi nghệ nhân một xưởng |
| | `workshop_images` | Ảnh xưởng |
| | `workshop_certificates` | Chứng nhận chất lượng |
| | `artworks` | Tranh, giá và tồn kho |
| | `artwork_images` | Ảnh tranh |
| Truy xuất | `production_batches` | Lô sản xuất, mỗi lô một mã QR |
| | `production_steps` | Từng công đoạn và thời gian |
| | `production_step_images` | Ảnh minh chứng |
| Đơn sỉ | `rfqs` | Yêu cầu báo giá |
| | `rfq_invitations` | Xưởng nào được mời |
| | `bids` | Báo giá của xưởng |
| | `order_allocations` | Phần việc giao cho từng xưởng |
| Đơn lẻ | `orders` | Đơn mua của một khách tại một xưởng |
| | `order_items` | Tranh trong đơn, giữ giá lúc đặt và lô sản xuất xưởng xuất hàng |
| | `order_refunds` | Yêu cầu hoàn tiền, bước đang xử lý, tài khoản nhận tiền của khách và kết quả |
| | `order_refund_images` | Ảnh minh chứng của khách và biên lai của xưởng, lưu ở kho riêng tư |
| | `refund_returns` | Các lần BQL trả biên lai lại cho xưởng, chỉ BQL xem được |

`order_allocations` thuộc đơn sỉ, còn `orders` là đơn lẻ. Hai luồng này không liên quan tới nhau.

## Ràng buộc đáng nhớ

Database tự chặn các trường hợp sau, kể cả khi code có lỗi:

- Tồn kho và tiền không âm, số lượng lớn hơn 0.
- Mỗi nghệ nhân một xưởng. Mỗi xưởng một báo giá cho mỗi RFQ.
- Tài khoản nhận tiền của xưởng phải đủ ngân hàng, số tài khoản và tên chủ, hoặc trống cả ba.
- Một mã giao dịch chỉ xác nhận được một đơn.
- Mỗi đơn chỉ có một yêu cầu hoàn tiền đang chờ. Mỗi bước hoàn tiền phải có đủ người xử lý và thời gian tương ứng.
- Tài khoản nhận tiền hoàn của khách phải đủ ngân hàng, số tài khoản và tên chủ, hoặc trống cả ba.
- Không xóa được lô sản xuất đã gắn với đơn hàng.
- Cùng khách và cùng `Idempotency-Key` chỉ tạo được một đơn.
- Không xóa được tranh đã có lô sản xuất hoặc đơn hàng.

Tiền dùng kiểu `decimal(14,2)`. Hàm `fold_vietnamese` bỏ dấu để tìm kiếm "dam cuoi" ra "Đám cưới".

## Sửa cấu trúc

```bash
cd backend
# 1. Sửa prisma/schema.prisma
# 2. Tạo và áp dụng migration
npx prisma migrate dev --name ten_thay_doi
# 3. Commit cả schema.prisma và thư mục migration mới
```

- **Không sửa migration đã commit.** Cần thay đổi thì tạo migration mới.
- **Không dùng `prisma db push`.** Các ràng buộc số và hàm tìm kiếm chỉ nằm trong migration nên sẽ bị thiếu.
- Trên server dùng `npm run prisma:deploy`. Docker tự chạy lệnh này khi khởi động.
- Không ghi tên schema `public.` trong file SQL, vì test chạy trên schema riêng.
- Nếu migration `20261225000200_integrity` báo có mã giao dịch trùng, hãy đối soát các đơn đó trước rồi chạy lại. Migration cố ý không tự sửa dữ liệu tiền.
