# Đơn hàng và báo giá

Có hai cách mua, độc lập với nhau:

| | Mua lẻ | Mua sỉ |
|---|---|---|
| Khi nào | Tranh có sẵn, đã bật bán | Số lượng lớn, làm theo yêu cầu |
| Giá | Cố định | Các xưởng chào giá |
| Số xưởng | Mỗi đơn một xưởng | Một yêu cầu chia cho nhiều xưởng |
| Bảng chính | `orders` | `rfqs`, `bids`, `order_allocations` |

## Mua lẻ

```mermaid
stateDiagram-v2
  state "Chờ xác nhận<br/>PENDING" as P
  state "Đã xác nhận<br/>CONFIRMED" as C
  state "Đang chuẩn bị<br/>PROCESSING" as R
  state "Đang giao<br/>SHIPPING" as S
  state "Đã giao<br/>DELIVERED" as D
  state "Đã hủy<br/>CANCELLED" as X
  [*] --> P: khách đặt, trừ kho
  P --> C: xưởng xác nhận đơn (COD)<br/>hoặc đã nhận tiền (chuyển khoản)
  C --> R: xưởng chuẩn bị
  R --> S: xưởng gửi hàng
  S --> D: giao thành công
  P --> X
  C --> X
  R --> X
  S --> X
  D --> X: chỉ khi hoàn tiền
```

### Đặt hàng

- Giỏ hàng có tranh của nhiều xưởng sẽ được tách thành nhiều đơn.
- Phí giao 30.000đ mỗi đơn, miễn phí khi tiền tranh từ 1.000.000đ.
- Giá được chốt lúc đặt. Xưởng đổi giá sau đó không ảnh hưởng đơn cũ.

### Thanh toán

| | Khi nhận hàng (COD) | Chuyển khoản |
|---|---|---|
| Khách trả tiền | Lúc nhận hàng | Ngay sau khi đặt, trong 24 giờ |
| Xưởng xác nhận đơn | Bấm xác nhận trong 24 giờ | Không có bước riêng, xác nhận đã nhận tiền là xác nhận đơn |
| Xưởng xác nhận đã nhận tiền | Sau khi giao | Trước khi chuẩn bị hàng, nhập mã giao dịch |

Mỗi xưởng khai một tài khoản nhận tiền trong **Hồ sơ xưởng**. Tiền khách chuyển vào thẳng tài khoản đó và xưởng tự xác nhận:

- Xưởng chưa khai tài khoản thì khách chỉ chọn được COD.
- Đặt xong là thấy ngay tên ngân hàng, số tài khoản, tên chủ tài khoản và mã VietQR đã điền sẵn số tiền, mã đơn. Trang đơn hàng cho xem lại. Backend tự tạo mã, không gửi số tài khoản ra dịch vụ ngoài.
- Quá 24 giờ thì tài khoản được ẩn. Khách đã chuyển vẫn thấy số điện thoại xưởng và hạn đối soát.
- Không gỡ được tài khoản khi còn đơn chuyển khoản chưa thanh toán.

Xưởng phải nhập đúng tổng tiền. Mỗi mã giao dịch chỉ dùng được cho một đơn.

### Gắn lô sản xuất

Xưởng chọn lô xuất hàng cho từng tranh trong đơn, để khách xem được mã QR truy xuất của đúng lô đó.

- Chỉ gắn được lô **đã hoàn thành** của chính tranh đó và còn đủ số lượng. Mỗi dòng hàng gắn một lô.
- Tranh đã có lô sản xuất thì phải gắn lô trước khi giao. Tranh chưa có lô nào vẫn giao bình thường.
- Đổi được lô tới khi giao hàng, trừ lúc đang chờ hoàn tiền.
- Khách chỉ thấy lô khi xưởng đã công khai.

### Tự động hủy

| Trường hợp | Hủy sau |
|---|---|
| COD, xưởng chưa xác nhận đơn | 24 giờ từ lúc đặt |
| Chuyển khoản, xưởng chưa xác nhận đã nhận tiền | 72 giờ từ lúc đặt: 24 giờ để khách chuyển, 48 giờ để xưởng đối soát |

Đơn bị hủy luôn trả hàng về kho.

### Ai được hủy

Chỉ hủy được đơn **chưa thanh toán**. Đơn đã trả tiền phải đi qua hoàn tiền.

| Ai | Hủy được khi |
|---|---|
| Khách | Chờ xác nhận |
| Xưởng | Chờ xác nhận, đã xác nhận |
| BQL | Mọi lúc trước khi giao xong, phải ghi lý do |

### Hoàn tiền

| Bước | Trạng thái sau đó |
|---|---|
| 1. Khách gửi lý do, tài khoản nhận tiền và 1 đến 5 ảnh minh chứng. BQL cũng tạo được yêu cầu, không bắt buộc ảnh | `PENDING_ADMIN` |
| 2. BQL đồng ý và chuyển yêu cầu sang xưởng | `AWAITING_WORKSHOP` |
| 3. Xưởng chuyển trả khách, gửi mã giao dịch và 1 đến 5 ảnh biên lai. Nếu hàng đã gửi đi, phải xác nhận đã nhận lại | `WORKSHOP_SUBMITTED` |
| 4. BQL đối chiếu và duyệt. Đơn chuyển sang đã hủy, hàng về kho | `REFUNDED` |

- Đơn tạm dừng từ bước 1 cho tới khi có kết quả.
- Tiền nằm ở xưởng nên xưởng tự chuyển khoản, hệ thống chỉ tạo mã VietQR để quét.
- BQL từ chối được ở bước 2, hoặc khi xưởng chưa gửi biên lai, và phải ghi lý do (`REJECTED`).
- Biên lai chưa đúng thì BQL trả lại cho xưởng gửi lại. Lần gửi cũ được lưu trong `refund_returns`.
- Yêu cầu không có tài khoản nhận tiền (tạo trước khi có luồng này) thì BQL từ chối để khách gửi lại.
- Chỉ hỗ trợ hoàn toàn bộ, gồm cả phí giao.

## Mua sỉ

```mermaid
stateDiagram-v2
  state "Bản nháp<br/>DRAFT" as D
  state "Đã gửi<br/>SENT" as S
  state "Đang chào giá<br/>BIDDING" as B
  state "Đã chọn<br/>ACCEPTED" as A
  state "Đang sản xuất<br/>IN_PRODUCTION" as I
  state "Đã giao<br/>DELIVERED" as E
  [*] --> D: khách tạo
  D --> S: khách gửi
  S --> B: có báo giá đầu tiên
  B --> A: khách hoặc BQL chọn và phân bổ
  A --> I: khách hoặc BQL cho bắt đầu
  I --> E: khách xác nhận đã nhận
  E --> [*]
```

Từ mọi bước trước "Đã giao" đều có thể chuyển sang đã hủy (`CANCELLED`).

1. **Tạo và gửi.** Hệ thống mời các xưởng có tranh cùng chủ đề với mẫu khách chọn. Nếu khách không chọn mẫu, mọi xưởng đang trưng bày tranh đều được mời. BQL có thể mời thêm.
2. **Chào giá.** Mỗi xưởng được mời gửi một báo giá gồm đơn giá, số lượng và số ngày làm. Có thể rút và gửi lại khi khách chưa chọn. Xưởng thấy địa chỉ giao hàng để tính giá.
3. **Chọn và phân bổ.** Chia số lượng cho một hoặc nhiều xưởng. Tổng phải bằng đúng số lượng yêu cầu, và không xưởng nào nhận quá số đã chào. Sửa lại được cho tới khi bắt đầu sản xuất. Từ lúc này xưởng được chọn thấy tên và email của khách, khách thấy số điện thoại của xưởng.
4. **Sản xuất.** Mỗi xưởng tự báo hoàn thành phần của mình.
5. **Giao hàng.** Khi mọi xưởng đã xong, khách xác nhận đã nhận.

Khi đang sản xuất, chỉ BQL hủy được và phải ghi lý do. Phần xưởng đã làm xong vẫn được giữ lại để đối chiếu công.

## Khi nhiều người thao tác cùng lúc

Đề bài yêu cầu khóa bản ghi. Ứng dụng xử lý như sau:

| Tình huống | Cách xử lý |
|---|---|
| Hai khách mua bức tranh cuối cùng | Khóa hàng của tranh (`SELECT ... FOR UPDATE`). Người đến sau nhận lỗi "không còn đủ tồn kho" |
| Khách bấm đặt hai lần, hoặc mạng lỗi rồi gửi lại | `Idempotency-Key` giống nhau thì trả về đơn đã tạo |
| Khách và BQL cùng phân bổ một RFQ | Khóa RFQ rồi so `version`. Người đến sau nhận lỗi 409 và tải lại |
| Đơn vừa hết hạn thì xưởng bấm xác nhận | Trạng thái được kiểm tra lại sau khi khóa, chỉ một bên thành công |
| BQL khóa xưởng đúng lúc có đơn mới | Khóa cả xưởng và chủ xưởng khi tạo đơn |

Mọi thay đổi trong một thao tác nằm chung một transaction: hoặc xong tất cả, hoặc không có gì thay đổi. Khi khóa nhiều bản ghi, code khóa theo thứ tự ID để không chờ lẫn nhau.

Code chính: [`orders.service.ts`](../backend/src/modules/orders/orders.service.ts), [`rfq-state-machine.ts`](../backend/src/modules/rfqs/rfq-state-machine.ts), [`allocations.service.ts`](../backend/src/modules/allocations/allocations.service.ts).
