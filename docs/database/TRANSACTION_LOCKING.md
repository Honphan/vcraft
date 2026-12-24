# Transaction, locking và chống overselling — D6

**Quyết định D6 chốt ngày 05/12/2026; rà soát source ngày 09/12/2026 tại commit `02e202d`.** Đây là đặc tả thiết kế để TV1/TV3 review và triển khai; các thuật toán transaction bên dưới chưa tích hợp vào Orders runtime. Baseline D1 là commit `983dfa9`. Giữ 16 model, generator Prisma 7, PostgreSQL và quy ước của 14 model cũ; `OrderAllocation` thuộc RFQ, tách biệt `Order`/`OrderItem` mua trực tiếp. Kiểm thử SQL đã có được ghi riêng, không thay bằng chứng transaction/concurrency của service.

Đọc cùng [schema chuẩn](../../backend/prisma/schema.prisma), [API contract](../api/API_CONTRACT.md), [workflow](WORKFLOW.md), [RBAC](../security/RBAC.md), [upload](../api/UPLOAD_SPEC.md), [quyết định D6](D6_DECISIONS.md), [checklist bảo mật](../security/SECURITY_CHECKLIST.md) và [hướng dẫn Prisma](PRISMA_SETUP.md). [Hướng dẫn D6 được cung cấp](https://chatgpt.com/share/6b13a773-43ac-83ec-ab95-e93cda025f71) được đối chiếu với baseline: giữ **BUYER chủ RFQ accept kèm phân bổ**, không chuyển quyền này sang ADMIN; không thay enum/generator/FK phần cũ. Chính sách mới bên dưới là đích D6, chưa xác nhận nhóm hoặc API Freeze D7.

## 1. Code hiện có và khoảng cách triển khai

| Phần | Đã có trong source | Phải triển khai theo D6 |
|---|---|---|
| RFQ transition | `RfqsService.transition` dùng `updateMany` với `id + version + status`, tăng version, ghi timestamp; count=0 ném 409. | Mọi mutation của aggregate RFQ phải dùng cùng kỷ luật transaction/version, kể cả khi status không đổi. |
| Sửa RFQ nháp | Đọc owner/status rồi `update({where:{id}})`; DTO chưa nhận version. | Version client bắt buộc, CAS DRAFT và tăng version; tránh race sửa-vs-gửi. |
| Send, submit bid, accept | Ba handler còn ném **501**, chưa kiểm nghiệp vụ/atomicity. | Các transaction ở mục 3; không nhận success response dự kiến thành runtime. |
| Withdraw và allocation progress | Có owner lookup; ghi theo ID sau khi đọc. Allocation chưa kiểm source state; chưa đồng bộ RFQ. | Khóa RFQ trước, kiểm source trong transaction, CAS version RFQ, rồi cập nhật con. |
| Orders | Có thiết kế schema; **chưa có controller/module/service Orders**. Route chưa đăng ký trả **404**, khác ba handler 501 trên. | Checkout/stock, idempotency, status, expiry, payment guard và cancel trong tài liệu này. |
| DB và test | Snapshot D7 gồm ba SQL đã replay trên PGlite tạm, có smoke rollback. Source hiện có migration thứ tư ngày 07/12 thêm CHECK tồn/số lượng/tiền; [báo cáo regression](NUMERIC_CONSTRAINTS.md) ghi 39/39 ca đạt. | Chưa xác nhận áp lên PostgreSQL 16 của dự án, chưa kiểm service/API hoặc race/concurrency. Xem [bằng chứng D7](VALIDATION_D6_D7.md) và [phạm vi kiểm thử CHECK](NUMERIC_CONSTRAINTS.md#regression-test). |

Nguồn hiện hành: [RFQ service](../../backend/src/modules/rfqs/rfqs.service.ts), [state machine](../../backend/src/modules/rfqs/rfq-state-machine.ts), [bid service](../../backend/src/modules/bids/bids.service.ts), [allocation service](../../backend/src/modules/allocations/allocations.service.ts), [PrismaService](../../backend/src/prisma/prisma.service.ts). Những transaction ở các mục tiếp theo là **pseudocode planned**, không phải mã đã tích hợp.

## 2. Ranh giới transaction và thứ tự khóa

Dùng interactive transaction trên PostgreSQL 16 qua Prisma 7 + `@prisma/adapter-pg`; khai báo isolation `ReadCommitted` rõ trong phần triển khai. Không dùng kết quả SQLite/in-memory/mock làm bằng chứng khóa PostgreSQL. Đọc trước transaction chỉ phục vụ hiển thị hoặc tìm ID cha; phải đọc lại điều kiện quyết định quyền/trạng thái/giá/tồn trong transaction.

| Aggregate/thao tác | Thứ tự khóa bắt buộc |
|---|---|
| RFQ và các bản ghi con | `Rfq` trước → các `Bid` cần sửa theo ID tăng dần → các `OrderAllocation` cần sửa theo ID tăng dần. Invitation ghi sau khi đã giữ khóa RFQ. |
| Checkout mới | Đặt chỗ unique bằng một `Order` **chưa commit** → `Workshop` → toàn bộ `Artwork` theo ID tăng dần. |
| Status/payment/cancel/expiry đơn đã có | `Order` → các `Artwork` cần hoàn kho theo ID tăng dần. Không khóa artwork rồi mới khóa order. |
| Sửa giá/cờ bán/tồn hoặc duyệt xưởng | Giữ thứ tự `Workshop` → `Artwork` nếu cần cả hai; mọi writer dùng cùng thứ tự. Sửa tồn phải là phép tăng/giảm nguyên tử, tránh ghi đè một số tồn đã đọc cũ. |

`SELECT ... FOR UPDATE` dùng SQL có tham số qua `tx.$queryRaw`/tagged template; danh sách ID được bind an toàn, không nối dữ liệu client vào SQL. Khóa từng hàng theo thứ tự đã sắp xếp hoặc dùng truy vấn `ORDER BY id FOR UPDATE` với cùng quy ước. Unique/FK là lớp bảo vệ bổ sung, không thay kiểm quyền và invariant nghiệp vụ.

Không gọi upload, gửi email, HTTP thanh toán, QR hoặc dịch vụ vận chuyển trong transaction. Side effect chậm thực hiện ở ngoài transaction DB. Cleanup ảnh và receipt log bắt buộc dùng manifest/queue bền vững ngoài 16 bảng, chuẩn bị intent trước mutation cần bảo vệ và đối soát DB sau commit/crash; console log hoặc promise trong RAM không đáp ứng. Chưa có bảng outbox trong schema và không thêm bảng thứ 17 ở D6. Không trộn mutation RFQ và checkout trực tiếp trong một transaction.

## 3. RFQ: CAS trên toàn aggregate

Invariant: cùng một RFQ, một mutation thành công tăng `Rfq.version` đúng **một** lần, kể cả sửa DRAFT, submit/rút bid hoặc đổi allocation mà RFQ không đổi status. Tất cả writer phải đi qua khóa hàng RFQ và CAS; không chỉ bảo vệ riêng endpoint `/accept`.

- Các action đã nhận version client (send, accept, RFQ status) giữ DTO/version hiện hành; version cũ → **409**, không tự retry bằng version mới.
- Đích D6 của `PATCH /rfqs/:id` bổ sung **version bắt buộc** vào body cùng các field sửa. Đây là thay đổi DTO planned; baseline `UpdateRfqDto` hiện không nhận version. Hai edit cùng version hoặc edit-vs-send cùng version chỉ một mutation thắng.
- Submit/rút bid và allocation progress giữ payload client hiện có, **không tự thêm version client**. Trong transaction, server khóa RFQ, đọc version/status hiện tại rồi CAS bằng chính cặp đó. Writer khác phải chờ khóa, sau đó kiểm lại state. Vì không có token version client, hai yêu cầu hợp lệ nối tiếp trên hai đối tượng con khác nhau có thể cùng thành công.
- Helper `transition` hiện kiểm đồ thị chuyển trạng thái nên không dùng `transition(BIDDING,BIDDING)` để tăng version. Với status giữ nguyên, cần CAS riêng `where:{id,version,status}` và `version:{increment:1}` trong cùng transaction với mutation con.

| Thao tác | Kiểm và ghi nguyên tử bên trong transaction |
|---|---|
| Sửa DRAFT | Khóa RFQ, kiểm BUYER owner, DRAFT và version client; CAS nội dung + version. Không được sửa khi send đã commit. |
| Gửi RFQ | Khóa RFQ, kiểm BUYER owner, DRAFT/version; xác định xưởng được mời phù hợp và APPROVED; tạo invitations unique `(rfqId,workshopId)`; CAS DRAFT→SENT, ghi sentAt. Lỗi một bước rollback mọi invitation và version. |
| Nộp bid | Khóa RFQ; xác định xưởng từ JWT, có invitation và điều kiện xưởng hợp lệ; RFQ SENT/BIDDING; tạo một bid SUBMITTED theo unique `(rfqId,workshopId)`. Bid đầu chuyển SENT→BIDDING; bid tiếp giữ BIDDING; cả hai tăng RFQ version đúng một lần. |
| Rút bid | Tìm rfqId để định tuyến rồi khóa lại RFQ trước bid; kiểm ARTISAN owner, RFQ còn SENT/BIDDING và bid SUBMITTED; CAS bid→WITHDRAWN và tăng version RFQ. Không rút sau accept. |
| Accept + phân bổ | Khóa RFQ, kiểm **BUYER owner**, BIDDING/version client. Khóa các bid theo ID; reject bidId lặp/khác RFQ/không SUBMITTED; mỗi lượng >0 và ≤offeredQuantity, tổng đúng rfq.quantity. Chọn→ACCEPTED, các bid SUBMITTED còn lại→REJECTED; giữ WITHDRAWN. Tạo allocations ASSIGNED, unique bidId; CAS RFQ→ACCEPTED, acceptedAt, version+1. |
| Đổi status RFQ | Giữ actor và đồ thị D1; khóa RFQ rồi các bid/allocation bị ảnh hưởng, kiểm version client, cập nhật RFQ và phần con trong cùng transaction. Không để RFQ CANCELLED nhưng allocation còn hoạt động. |
| Tiến độ allocation | Khóa RFQ → bid → allocation; kiểm ARTISAN owner, nguồn ASSIGNED→IN_PRODUCTION→COMPLETED, cấm lùi/nhảy hoặc sửa sau CANCELLED/COMPLETED. Mỗi mutation tăng version RFQ; không tự đổi RFQ thành DELIVERED. |

Đích đồng bộ: RFQ ACCEPTED→IN_PRODUCTION đưa allocations ASSIGNED sang IN_PRODUCTION; tiến độ artisan chỉ ghi khi RFQ IN_PRODUCTION. RFQ→DELIVERED yêu cầu tất cả allocation COMPLETED. Hủy RFQ chỉ từ DRAFT/SENT/BIDDING/ACCEPTED như D1; allocations chưa kết thúc chuyển CANCELLED, bid SUBMITTED không tiếp tục được accept. Các guard này **chưa có đủ trong source hiện hành**. Hoàn thành mọi allocation chỉ là điều kiện cho BUYER/ADMIN dùng action DELIVERED được cấp, không phải tự xác nhận giao hàng.

Pseudocode accept:

```text
tx(ReadCommitted):
  rfq = lock Rfq(rfqId)
  require BUYER && rfq.buyerId == jwt.id
  require rfq.status == BIDDING && rfq.version == body.version
  bids = lock Bid(rfqId) ordered by id
  validate unique selected bids, SUBMITTED, quantities and exact total
  CAS Rfq(id, BIDDING, body.version) -> ACCEPTED, acceptedAt, version + 1
  update selected bids ACCEPTED; other SUBMITTED bids REJECTED
  create allocations ASSIGNED
  return RFQ with committed version
on any failure: rollback RFQ + bids + allocations
```

Không bao giờ cộng dồn allocations qua hai lần accept. Unique bidId chỉ chặn tạo trùng từng bid; CAS RFQ ngăn hai lần chọn hai nhóm bid khác nhau cùng vượt tổng. Withdraw-vs-accept phải được tuần tự hóa bằng cùng khóa RFQ: nếu withdraw thắng, accept chứa bid đó nhận 409; nếu accept thắng, withdraw nhận 409.

## 4. Bất biến checkout và snapshot tiền

Một đơn có ít nhất một item, tất cả cùng một workshop được server suy từ artwork. Identity BUYER lấy từ JWT; không nhận buyerId/workshopId/giá/tổng/status/paymentStatus từ body. Reject artworkId lặp với 400 trước khi giảm kho; quantity nguyên 1–2147483647. Kiểm chuỗi nhận hàng và whitelist body/item theo API contract.

Trong transaction, khóa workshop và artworks rồi kiểm lại: workshop APPROVED; artwork tồn tại, cùng workshop, PUBLISHED, saleEnabled=true, displayPrice>0 và stockQuantity≥quantity. Thiếu tài nguyên →404; khác xưởng/quantity/item lặp/payload sai →400; điều kiện bán hoặc kho không còn hợp lệ →409. Giá được lấy từ DB dưới khóa, không lấy từ GET cũ hoặc request frontend.

`unitPrice = Artwork.displayPrice`, `lineTotal = unitPrice × quantity`, `shippingFee = 30000.00 VND`, `totalAmount = sum(lineTotal) + shippingFee`. Không thuế/khuyến mãi/COD phụ thu trong MVP. Phí vận chuyển được lưu snapshot trên Order và không thay theo cấu hình sau này. Mọi phép tính dùng Decimal hoặc đơn vị tiền nguyên phù hợp, không dùng phép cộng nhân số thực JavaScript. Unit/line/shipping/total phải nằm trong Decimal(14,2); tràn phạm vi trả 400 và rollback. Response tiền là chuỗi hai số lẻ.

Giảm kho **ngay khi tạo PENDING**, trong cùng transaction với Order và toàn bộ OrderItem. Không chờ confirm, không giảm thêm ở confirm/process/ship/deliver, không tự giảm tồn RFQ hoặc ProductionBatch theo đơn trực tiếp.

## 5. Idempotency tạo đơn

`POST /api/orders` planned bắt buộc header `Idempotency-Key`: chuỗi 1–128 ký tự khớp `^[A-Za-z0-9._:-]{1,128}$`, không khoảng trắng, phân biệt hoa/thường, không trim. Client phát một key cho một ý định checkout và giữ key khi retry do mất response. Thiếu/sai key →400. Key chỉ có phạm vi theo BUYER; unique DB là `(buyerId,idempotencyKey)`, không phải unique toàn hệ thống.

Fingerprint là SHA-256 của canonical JSON UTF-8, lưu lowercase hex 64 ký tự. Chuẩn hóa và validate trước khi hash:

1. Chỉ lấy các field hợp lệ: items, receiverName, receiverPhone, deliveryAddress, note, paymentMethod; không hash giá/phí/tổng/trạng thái do server sinh, orderCode, JWT hoặc idempotency key.
2. Trim receiverName/receiverPhone/deliveryAddress; từ chối chuỗi trắng. UUID artwork chuẩn hóa lowercase. Quantity giữ số nguyên; reject item lặp rồi sort items theo artworkId tăng dần.
3. Note thiếu/null hoặc rỗng sau trim chuẩn hóa thành null; note khác trim đầu/cuối. Không sửa khoảng trắng bên trong, không tự đổi hoa/thường tên/địa chỉ. PaymentMethod phải là COD/BANK_TRANSFER và hiện diện trong canonical payload.
4. Serialize với thứ tự field cố định như danh sách ở bước 1; mỗi item có artworkId rồi quantity. Không phụ thuộc thứ tự property hoặc item client gửi. Dùng cùng hàm chuẩn hóa cho dữ liệu được lưu và dữ liệu hash.

| Tình huống | Kết quả đích |
|---|---|
| Buyer/key chưa có | Tạo mới một Order + items, giảm kho một lần; **201**. |
| Cùng buyer/key, fingerprint giống | Trả Order đã có và items với trạng thái hiện tại; **200**. Không tính lại giá/phí, không giảm kho, không tạo đơn khác kể cả đơn đã CANCELLED. |
| Cùng buyer/key, fingerprint khác | **409**; không sửa đơn cũ hoặc tồn. |
| Hai buyer dùng cùng key | Hai phạm vi độc lập; kiểm kho vẫn áp dụng. |
| Hai create song song cùng buyer/key | Unique DB quyết định một transaction thắng. Transaction thua rollback, đọc lại đơn bằng buyer/key ở **ngoài transaction đã lỗi**; so fingerprint để trả 200 hoặc 409. |

Không dùng cache trong tiến trình thay unique DB. Không xóa key hoặc tái sử dụng key của một đơn đã hủy. Nếu request đầu rollback hoàn toàn và chưa có đơn committed, lần retry cùng key có thể tạo mới. Nếu DB đã commit nhưng response thất lạc, retry trả đúng đơn cũ; không suy lỗi mạng là chưa commit.

## 6. Pseudocode checkout nguyên tử

Đặt chỗ unique trước khi ghi kho giúp request trùng key gặp tranh chấp trước khi tranh chấp artwork. Order giữ totalAmount=0 tạm thời **chỉ bên trong transaction chưa commit**; chưa tạo item không phải đơn hợp lệ để commit. CHECK `orders_total_amount_nonnegative` trong [migration ngày 07/12](../../backend/prisma/migrations/20261207000100_numeric_constraints/migration.sql) cho phép 0 và tương thích với bước đặt chỗ này. Không đổi thành CHECK `total_amount > 0` đánh giá ngay mỗi statement khi còn dùng thuật toán trên. Service bắt buộc tính tổng dương, có đủ items trước commit.

```text
validate JWT role, body, header; normalize; fingerprint = sha256(canonical)
existing = find Order by (jwt.buyerId, idempotencyKey)
if existing: same fingerprint -> 200 existing; different -> 409

try bounded transaction retry:
  tx(ReadCommitted):
    lookup item workshop IDs; reject missing/mixed workshops
    create uncommitted Order(
      buyerId=jwt.id, workshopId=derivedId, idempotencyKey, fingerprint,
      receiver fields=normalized, totalAmount=0, shippingFee=30000,
      PENDING, UNPAID, paymentMethod, expiresAt=serverCreatedAt+24h)
    lock Workshop(derivedId)
    lock Artworks(request IDs) in ascending id
    validate owner-independent sale conditions and same workshop again
    for each item in ascending artworkId:
      snapshot unitPrice; calculate Decimal lineTotal and total bounds
      UPDATE artwork SET stock_quantity=stock_quantity-quantity
        WHERE id=artworkId AND stock_quantity>=quantity
      require affectedRows == 1, else throw 409
      create OrderItem(snapshot quantity, unitPrice, lineTotal)
    UPDATE Order SET totalAmount=sum(lineTotal)+shippingFee
    require at least one item and final money invariants
    return created Order + items
  commit -> 201
catch unique violation specifically on (buyerId,idempotencyKey):
  after rollback, query committed Order by buyerId/key
  same fingerprint -> 200 existing; different -> 409
catch anything else:
  rollback all Order + items + stock; map validation/conflict/error
```

Mã đơn `orderCode` được server sinh unique; collision orderCode không được xử lý như idempotency replay. FK hoặc unique item cũng không chứng minh cùng key. Nếu truy vấn sau rollback chưa thấy đơn do transaction đối thủ cũng rollback, thực hiện lại luồng tạo trong giới hạn retry; không trả success không có bản ghi. Không bắt lỗi và tiếp tục dùng transaction PostgreSQL đã bị abort.

Nếu item thứ hai hết kho hoặc việc ghi item/tổng cuối thất bại, item thứ nhất phải được hoàn tác bởi rollback: không còn Order, OrderItem hoặc phần kho đã trừ. Giá/saleEnabled/approval thay đổi song song phải chờ khóa tương ứng; giá đã snapshot của đơn committed không bị viết lại.

## 7. Status, payment guard và quyền hủy

Luồng chính: `PENDING → CONFIRMED → PROCESSING → SHIPPING → DELIVERED`. Action xác định source cố định; dùng khóa Order và CAS `id + source status` cùng điều kiện payment/time, không phải đọc status ngoài transaction rồi ghi theo ID. Order không thêm field version trong D6. Status tăng một chiều, nên expectedStatus đủ làm token nguồn cho các action hiện tại; nếu sau này mở quay lại trạng thái cũ, cần thiết kế version riêng.

| Action planned | Actor và điều kiện trong khóa Order | Ghi/response |
|---|---|---|
| Confirm | ARTISAN chủ xưởng, PENDING; nếu UNPAID thì đơn mới chưa hết expiresAt. PAID không bị chặn chỉ vì mốc hết hạn 24 giờ. | CONFIRMED, confirmedAt=serverNow; BANK_TRANSFER + UNPAID đặt expiresAt=confirmedAt+24h làm hạn thanh toán; 200. Không giảm kho thêm. |
| Process | ARTISAN chủ xưởng, CONFIRMED; BANK_TRANSFER bắt buộc PAID. COD có thể UNPAID. | PROCESSING; 200. Chưa thanh toán chuyển khoản →409. |
| Ship | ARTISAN chủ xưởng, PROCESSING. | SHIPPING; 200. Không tự ghi PAID. |
| Deliver | ARTISAN chủ xưởng, SHIPPING. | DELIVERED; 200. Không tự ghi PAID hoặc tự sinh hoàn tiền. |
| Buyer cancel | BUYER chủ đơn; expectedStatus=PENDING, paymentStatus=UNPAID. | CANCELLED + hoàn kho đúng một lần; 200. |
| Artisan cancel | ARTISAN chủ xưởng; expectedStatus=PENDING hoặc CONFIRMED, paymentStatus=UNPAID. | CANCELLED + hoàn kho đúng một lần; 200. |
| Admin cancel | Chỉ ADMIN qua **route riêng được khai báo**, expectedStatus=PENDING/CONFIRMED/PROCESSING/SHIPPING và UNPAID; reason bắt buộc, không trắng, 1–500 ký tự sau trim. | CANCELLED + hoàn kho đúng một lần; 200. Không có override ngầm trên route artisan/buyer. |
| Ghi nhận tiền | ARTISAN chủ xưởng qua POST `/api/artisan/orders/:id/payment`; amount khớp total, BANK reference bắt buộc; fresh BANK chỉ CONFIRMED trước expiresAt+48h, COD chỉ DELIVERED. | UNPAID→PAID và paidAt server; 200. PAID replay hợp lệ giữ nguyên bản ghi, không áp source cũ hoặc tạo receipt lần nữa. |
| Expiry worker | Tác vụ server; PENDING + UNPAID hết hạn ban đầu, hoặc CONFIRMED + BANK_TRANSFER + UNPAID sau expiresAt+48h. | CANCELLED + hoàn kho, cancelledAt/reason; không có actor HTTP giả. |

Cancel body bắt buộc `expectedStatus`. BUYER/ARTISAN gửi `{expectedStatus,reason?}`: reason optional, tối đa 500 ký tự sau trim, thiếu/rỗng chuẩn hóa null. ADMIN gửi `{expectedStatus,reason}`: reason **bắt buộc**, không trắng và dài **1–500** sau trim; thiếu/trắng/quá dài →400. Source expectedStatus phải nằm trong tập được phép của actor. Một đơn chưa CANCELLED mà source DB khác expectedStatus →409; không tự thay token bằng status mới. Nếu cần hủy sau khi người khác đã confirm, actor phải tải lại, xem CONFIRMED và gửi một yêu cầu mới hợp lệ.

Trước action hủy, ADMIN phải kiểm tra thực tế; với `SHIPPING`, phải xác minh hàng có thể thu hồi và hoàn tồn. Chưa xác minh thì chưa gọi action và chưa tăng kho. Đây là bước vận hành thủ công đã chốt D6; khóa/CAS chỉ bảo vệ ghi DB, không tự chứng minh hàng đã quay về hoặc thay kiểm tra carrier. Không thêm field xác nhận mới vào DTO.

PAID hoặc REFUNDED không được cancel/expiry tự động, kể cả ADMIN trong các action MVP trên. Hoàn tiền và xử lý đơn đã trả tiền là quy trình ADMIN thủ công ngoài luồng hủy thường; không có endpoint tự động ghi REFUNDED, buyer tự khai PAID hoặc cổng thanh toán trong MVP. **Có endpoint ARTISAN ghi nhận thực thu được cấp quyền rõ ràng ở mục 7.1**, chưa triển khai. Mọi writer payment phải khóa Order, ghi paidAt khi chuyển PAID và kiểm terminal state; payment-vs-cancel phải tuần tự hóa trên cùng hàng. CANCELLED không được ghi PAID tiếp; tiền đến muộn cần ADMIN đối soát thủ công. Không xóa paidAt để giả thành chưa thanh toán.

Owner sai/không có đơn trả 404 theo contract Orders; sai role 403; body/expectedStatus ngoài schema hoặc tập actor →400; state/payment/expiry conflict →409. Auth và ownership phải được kiểm trước replay/cancel idempotent để không lộ đơn người khác. Các route thêm cho artisan/admin cancel vẫn **planned**, không nhận là đã đăng ký trong backend.

GET `/api/orders/:id` đích D6 cho BUYER chủ đơn, ARTISAN chủ xưởng hoặc **ADMIN được cấp quyền đọc detail cụ thể**. Quyền này không mở create/list artisan/list mine/status/payment cho ADMIN. Quyền đọc proof tách riêng theo upload/RBAC: ARTISAN owner/ADMIN đọc private, người khác chỉ qua ba gate public; BUYER có allocation không tự có quyền private vì schema chưa liên kết allocation với batch.

### 7.1. Xác nhận thực thu planned

POST `/api/artisan/orders/:id/payment` nhận JSON `{receivedAmount,reference?}`; chỉ ARTISAN chủ workshop của Order. receivedAmount là Money string hai số lẻ, phải bằng **totalAmount snapshot gồm shippingFee**, không khớp →400. Reference nếu có phải không trắng, 1–160 ký tự sau trim; BANK_TRANSFER bắt buộc reference, thiếu/sai →400. Không nhận paymentMethod/paymentStatus/paidAt/actor từ body; không có quyền payment tương ứng cho BUYER hoặc ADMIN qua route artisan này.

Khóa Order rồi kiểm lại owner, body, amount và reference trước replay. Nếu CANCELLED hoặc REFUNDED thì →409. Nếu đã PAID và request hợp lệ thì →200 Order hiện tại, giữ paidAt và không tạo receipt/side effect mới; **không áp lại source CONFIRMED/DELIVERED** vì đơn chuyển khoản có thể đã sang PROCESSING/SHIPPING/DELIVERED. Replay không được bỏ kiểm amount/reference hoặc lộ đơn của owner khác.

Với lần ghi UNPAID→PAID mới: BANK_TRANSFER yêu cầu Order CONFIRMED và ARTISAN đã kiểm tiền thực vào tài khoản; COD yêu cầu Order DELIVERED và thực nhận tiền. Source/payment không hợp lệ →409 `ORDER_STATE_CONFLICT`. Reference do client gửi chỉ phục vụ đối soát, không chứng minh ngân hàng đã xác nhận; chưa có webhook hoặc tự động xác minh giao dịch. CAS theo Order/source/UNPAID trong cùng transaction ghi paymentStatus=PAID, paidAt=serverNow, giữ order status, snapshots và stock.

Receipt log bền vững tối thiểu gồm actor, order, method, amount, reference, paidAt/time và correlation ID; che thông tin nhạy cảm và không trả log trong Order JSON. Sau kiểm quyền/request sơ bộ, chuẩn bị durable intent ngoài transaction DB trước khi ghi PAID; xác nhận kết quả và đối soát bằng Order/paidAt sau commit/crash. Intent chưa commit không là receipt đã thu. Worker/queue phải chống receipt lặp và giữ tác vụ tới khi outcome rõ; PAID replay không tạo receipt mới. Không gọi hệ thống log từ xa trong DB transaction, không tuyên bố ACID xuyên hai hệ thống và không thêm bảng receipt thứ 17. Hạ tầng này vẫn là điều kiện triển khai, chưa có trong runtime.

## 8. Hủy và hoàn kho đúng một lần

Tất cả hủy buyer/artisan/admin/expiry dùng chung một service transaction, khác policy actor/source. `OrderItem.quantity` là nguồn lượng hoàn; không lấy quantity hoặc artworkId hoàn từ request. Không tính lại giá hoặc cộng lại phí khi hoàn kho.

```text
tx(ReadCommitted):
  order = lock Order(id) scoped to actor ownership (worker uses internal policy)
  validate actor and allowed expectedStatus
  if order.status == CANCELLED: return current Order, 200; no stock writes
  require order.status == expectedStatus
  require order.paymentStatus == UNPAID
  if expiry: require overdueUnpaid(serverNow) still matches the locked order
  require actor/source policy
  CAS Order(id, expectedStatus, UNPAID [, expiry predicate])
    -> CANCELLED, cancelledAt=serverNow, cancelReason=normalized/system reason
  require affectedRows == 1, otherwise throw 409
  read immutable items; lock corresponding Artwork rows ascending id
  for each item: increment stockQuantity by persisted item.quantity
  return Order + items
commit
```

Chỉ transaction đổi được status sang CANCELLED mới hoàn kho. Nếu hoàn kho lỗi, rollback cả CANCELLED và phần tăng kho; lần retry còn thấy source cũ. Kiểm tràn Int khi cộng tồn; không commit một phần. Không dùng `if status != CANCELLED` đọc ngoài transaction làm cơ chế chống hoàn hai lần.

Lặp cancel trên đơn đã CANCELLED và actor hợp lệ trả **200 Order hiện tại**, giữ nguyên cancelledAt/cancelReason, không ghi kho lần nữa. Lần lặp vẫn phải có body hợp lệ theo route; không đòi source cũ khớp trạng thái CANCELLED. DELIVERED không thể hủy; không có action hồi sinh CANCELLED.

Cancel-vs-confirm cùng quan sát PENDING: khóa/CAS chỉ cho một action tiêu thụ source PENDING. Nếu confirm thắng, yêu cầu cancel còn expectedStatus=PENDING trả 409, kể cả artisan/admin có quyền hủy CONFIRMED. Một yêu cầu **mới** expectedStatus=CONFIRMED sau khi tải lại có thể hủy nếu policy cho phép; đó là hai mutation nối tiếp hợp lệ, không phải lỗi CAS.

## 9. Đơn treo và mốc thời gian

Order mới bắt đầu với `expiresAt = createdAt + 24 giờ` để xưởng xác nhận PENDING. Khi ARTISAN xác nhận đơn BANK_TRANSFER còn UNPAID, server đặt `confirmedAt=serverNow` và `expiresAt=confirmedAt+24 giờ`, là hạn chuyển khoản của buyer. ARTISAN có thêm 48 giờ sau hạn thanh toán để ghi nhận khoản đã đối chiếu. Worker tìm theo `(status,expiresAt)`, xử lý từng đơn trong transaction ngắn và kiểm lại toàn bộ predicate sau khi khóa; CONFIRMED BANK_TRANSFER UNPAID chỉ bị hủy khi `expiresAt+48 giờ` đã tới. Hủy đồng thời restock; nhiều worker dùng CAS để chỉ hoàn một lần. Batch có thể dùng `FOR UPDATE SKIP LOCKED`, nhưng không giữ nhiều Order trong khi xử lý artwork theo thứ tự tùy ý. Không lấy danh sách cũ rồi hủy hàng loạt theo ID không kiểm lại payment/status.

- Chỉ PENDING **UNPAID** tự hết hạn. PENDING đã PAID bỏ qua worker và chuyển đối soát; confirm/expiry/payment đồng thời dùng cùng khóa Order.
- Confirm từ PENDING UNPAID mới phải xảy ra trước expiresAt; worker chậm không kéo dài hiệu lực confirm. Expired UNPAID confirm →409, worker/hủy hợp lệ xử lý hoàn kho sau đó. PENDING PAID vẫn được confirm theo source/policy và không bị deadline dành cho UNPAID chặn.
- Sau khi xưởng xác nhận BANK_TRANSFER, `expiresAt` được đặt thành `confirmedAt+24 giờ` để giới hạn thời gian buyer thanh toán.
- CONFIRMED **BANK_TRANSFER + UNPAID** được ARTISAN xác nhận PAID trong 48 giờ sau expiresAt; hết grace, expiry worker hủy đơn và hoàn kho. Worker và endpoint payment dùng cùng deadline; đúng hoặc sau mốc deadline, payment trả 409.
- `confirmedAt` là mốc bắt đầu 24 giờ thanh toán, không dùng createdAt/updatedAt thay thế vì cập nhật khác có thể đổi updatedAt. Đây không phải hạn chuyển khoản cho COD.
- Dữ liệu legacy thiếu expiresAt/confirmedAt hoặc key/fingerprint không được tự suy mốc, tự hết hạn hay tạo fingerprint giả. Đưa vào rà soát thủ công; không dùng nullability legacy làm lý do bỏ field bắt buộc của đơn mới.

## 10. Field, index và trách nhiệm service

Không thêm bảng hoặc thay generator/14 model nền. Phần mở rộng Order D6 dưới đây cho phép dữ liệu legacy tồn tại; không đồng nghĩa API mới được thiếu field:

| Field/ràng buộc đích schema | Trách nhiệm nghiệp vụ |
|---|---|
| shippingFee Decimal(14,2), default 30000 cho đơn mới | Server ghi snapshot 30000.00; total cộng cả shippingFee. Migration giữ shippingFee=0 cho đơn legacy để không thay tổng tiền lịch sử, rồi đặt default 30000 cho đơn tạo sau. |
| idempotencyKey nullable varchar(128) | Header bắt buộc với đơn mới; không cho client ghi thẳng field body. |
| requestFingerprint nullable char(64) | Server SHA-256 canonical payload; không nhận hash client. |
| expiresAt nullable DateTime | Server ghi hạn xác nhận PENDING 24 giờ cho đơn mới; với BANK_TRANSFER UNPAID, đặt lại thành hạn thanh toán 24 giờ từ confirmedAt. Legacy null không tự hết hạn. |
| confirmedAt nullable DateTime | Ghi khi PENDING→CONFIRMED; làm mốc bắt đầu hạn BANK_TRANSFER 24 giờ, sau đó là grace 48 giờ cho xưởng xác nhận tiền. |
| paidAt nullable DateTime | Ghi khi ARTISAN owner xác nhận thực thu hợp lệ; PAID replay giữ nguyên; enum không tự ghi timestamp. |
| cancelledAt nullable DateTime; cancelReason nullable varchar(500) | Ghi một lần khi hủy; replay không sửa dấu vết. |
| unique `(buyerId,idempotencyKey)` | PostgreSQL cho phép nhiều null legacy; đơn mới có key nên được bảo vệ unique theo buyer. |
| index `(status,expiresAt)` | Tìm PENDING tới hạn và CONFIRMED BANK_TRANSFER hết grace; service vẫn kiểm predicate khi cập nhật. |

Source hiện có [migration CHECK ngày 07/12](../../backend/prisma/migrations/20261207000100_numeric_constraints/migration.sql): stockQuantity ≥0; quantity của batch/RFQ/bid/allocation/item >0; displayPrice nếu có và mọi cột giá/tiền ≥0, không NaN. CHECK áp cho mọi INSERT/UPDATE sau khi migration được áp thành công, kể cả SQL trực tiếp. Migration bao trong một transaction; dữ liệu cũ vi phạm làm rollback toàn bộ, không tự sửa giá/lượng lịch sử. Quy trình kiểm dữ liệu cũ và regression nằm tại [NUMERIC_CONSTRAINTS](NUMERIC_CONSTRAINTS.md).

Prisma schema không biểu diễn các CHECK này; phải áp migration, không dùng `db push` thay thế. CHECK không đảm bảo giá bán trực tiếp dương, tổng đúng, cùng workshop, quyền, ít nhất một item, hạn 24 giờ hoặc mọi writer theo lock order. Các điều kiện đó vẫn do service thực hiện trong transaction. Không chỉnh SQL đã áp DB; thay đổi sau phải có migration mới và đối chiếu cả trạng thái Order tạm trong transaction. Kiểm source/SQL không thay thế áp migration trên DB kiểm thử.

Order có 22 scalar DB; response API chỉ trả 20 scalar + items. idempotencyKey/requestFingerprint là metadata nội bộ, không echo ở create/replay/detail/list hoặc lỗi, kể cả khi ADMIN đọc detail.

## 11. Retry, conflict và lỗi

Đích triển khai retry **tối đa 3 lần thực thi toàn transaction** khi gặp deadlock/serialization conflict được nhận diện từ PostgreSQL/Prisma (`40P01`, `40001`, `P2034` theo error mapping thực tế của adapter). Rollback trước mỗi lần thử; backoff tăng dần có jitter, ví dụ 50 ms, 100 ms giữa ba lần. Log operation/attempt/error code đã lọc, không log token, thông tin người nhận hoặc canonical payload. Không giữ khóa trong thời gian backoff.

Không retry tự động 400/401/403/404/409 nghiệp vụ, stale version, thiếu kho hoặc sai payment. Client gặp 409 phải tải lại và để người dùng quyết định; không tự lấy version/source mới rồi thực hiện accept/cancel. Unique idempotency dùng nhánh replay mục 5, không coi mọi P2002 là lỗi retry. Hết retry kỹ thuật trả 503 theo contract planned, không trả success giả; mất response sau commit được giải quyết bằng cùng Idempotency-Key.

Orders có optional machine code trong error DTO: 409 `IDEMPOTENCY_CONFLICT` khi key khác payload, `OUT_OF_STOCK` khi thiếu tồn, `ORDER_STATE_CONFLICT` khi source/payment/expiry không cho mutation. receivedAmount không khớp hoặc BANK reference thiếu/sai là lỗi input **400**, không gán nhầm 409. Các code này là hợp đồng đích, không phải Prisma meta hoặc shape lỗi hiện hành.

Transaction phải có timeout/maxWait hữu hạn khi triển khai; đo tải và chốt giá trị qua TV3, không suy mặc định Prisma thành SLA API. Deadlock retry chỉ có tác dụng khi toàn bộ transaction không có remote side effect và không tái dùng Prisma transaction client đã lỗi.

## 12. Ca nghiệm thu thiết kế LOCK — RFQ/transaction

Tất cả ca bên dưới **Chưa chạy**. Khi triển khai cần PostgreSQL thật, ít nhất hai kết nối độc lập và barrier để giữ các thao tác chồng lấn; kiểm DB trước/sau bên cạnh HTTP. Ghi commit, migration đã áp, isolation, thời gian, lỗi và bằng chứng đã che dữ liệu nhạy cảm. Không dùng hai request chạy nối tiếp làm bằng chứng race.

| ID | Tình huống | Expected sau triển khai | Trạng thái |
|---|---|---|---|
| TX-LOCK-01 | Hai accept khác nhóm bid trên cùng RFQ và cùng version | Một success, một 409; đúng một bộ allocations, tổng=rfq.quantity; RFQ version chỉ +1. | Chưa chạy |
| TX-LOCK-02 | Withdraw bid được chọn-vs-accept | Một thứ tự hợp lệ: rút thắng thì accept 409; accept thắng thì rút 409. Không ACCEPTED bid WITHDRAWN, không allocation mồ côi. | Chưa chạy |
| TX-LOCK-03 | Sửa DRAFT-vs-send cùng version | Một success, một 409; không gửi rồi bị edit ghi đè; invitation và version nhất quán. | Chưa chạy |
| TX-LOCK-04 | Hai bid đầu của hai xưởng đồng thời | Nếu cả hai đủ điều kiện, mỗi bid ghi một lần; RFQ BIDDING, version +2, không mất bid. | Chưa chạy |
| TX-LOCK-05 | Cùng xưởng submit hai lần | Unique cho tối đa một bid; một success, một 409; chỉ một lần tăng version. | Chưa chạy |
| TX-LOCK-06 | Lỗi sau CAS RFQ/trước tạo allocation cuối | Rollback RFQ/status/version/timestamps và mọi bid/allocation; không success một phần. | Chưa chạy |
| TX-LOCK-07 | Sửa allocation-vs-hủy RFQ cùng lúc | Tuần tự theo khóa RFQ; không mutation tiến độ sau CANCELLED; không allocation hoạt động dưới RFQ CANCELLED. | Chưa chạy |
| TX-LOCK-08 | Cố ý deadlock/serialization conflict và hết 3 lần | Retry toàn transaction có giới hạn, không nhân đôi mutation; lỗi nghiệp vụ không bị retry; hết lần trả lỗi tạm thời. | Chưa chạy |

## 13. Ca nghiệm thu thiết kế ORD — checkout/cancel/payment

| ID | Tình huống | Expected sau triển khai | Trạng thái |
|---|---|---|---|
| TX-ORD-01 | Hai buyer mua phần tồn cuối cùng đồng thời | Tối đa một checkout đủ lượng thành công; bên còn lại 409; tồn không âm, không có đơn/item của transaction thua. | Chưa chạy |
| TX-ORD-02 | Giỏ hai item, item cuối hết kho hoặc lỗi ghi DB | Không Order/OrderItem committed; kho cả hai bằng trước request. | Chưa chạy |
| TX-ORD-03 | Cùng buyer/key/payload, hai request đồng thời và replay sau mất response | Một Order, một lần trừ kho; fresh 201, replay 200 cùng ID/giá snapshot. | Chưa chạy |
| TX-ORD-04 | Cùng buyer/key đổi quantity/địa chỉ/paymentMethod | 409, đơn/kho không đổi; buyer khác cùng key vẫn độc lập. | Chưa chạy |
| TX-ORD-05 | Đổi thứ tự item/property, trim chuỗi theo canonical | Cùng fingerprint và Order 200; key thiếu/sai, item lặp hoặc trường giá client→400. | Chưa chạy |
| TX-ORD-06 | Giá/cờ bán/approval thay đổi-vs-checkout | Chỉ một snapshot hợp lệ theo thứ tự khóa; total=sum(lineTotal)+30000; không pha giá trước/sau trong một item. | Chưa chạy |
| TX-ORD-07 | Hai cancel và expiry cùng đụng một PENDING UNPAID | Một lần CANCELLED, một lần hoàn kho; cancel replay 200, giữ cancelledAt/reason. | Chưa chạy |
| TX-ORD-08 | Cancel expectedStatus=PENDING-vs-confirm | Chỉ một action tiêu thụ PENDING. Confirm thắng→cancel cũ 409; artisan/admin chỉ hủy CONFIRMED bằng request mới; buyer không hủy CONFIRMED. | Chưa chạy |
| TX-ORD-09 | Lỗi sau ghi CANCELLED hoặc sau hoàn một item | Rollback status và toàn bộ kho; retry sau đó hoàn đúng một lần. | Chưa chạy |
| TX-ORD-10 | Expiry trước/tại/sau 24 giờ của PENDING; legacy expiresAt null | Chỉ PENDING UNPAID có deadline tới hạn bị hủy; confirm UNPAID hết hạn 409; PAID không bị deadline chặn confirm; legacy null không tự hủy. | Chưa chạy |
| TX-ORD-11 | BANK_TRANSFER: hạn thanh toán 24h, grace 48h; payment và worker trước/tại/sau ranh giới | Buyer deadline bắt đầu từ confirmedAt; payment được xưởng ghi nhận trước expiresAt+48h, bị từ chối tại/sau mốc đó; worker hủy và restock CONFIRMED UNPAID từ đúng mốc. PAID không bị hủy. | Chưa chạy |
| TX-ORD-12 | BANK payment tại CONFIRMED/process sau PAID; COD payment tại DELIVERED; request amount/reference/source sai | Payment hợp lệ 200 + paidAt; amount không khớp/thiếu BANK reference400, source/payment sai409. BANK chưa PAID process409; COD đi tiếp theo source; deliver không tự PAID. | Chưa chạy |
| TX-ORD-13 | BANK payment-vs-cancel trên CONFIRMED; expiry gặp PENDING PAID | Tuần tự bằng Order lock; PAID thắng thì cancel409, cancel thắng thì payment409; không vừa PAID vừa hoàn kho. Worker không hủy PENDING PAID; payment mới không được ghi từ PENDING. | Chưa chạy |
| TX-ORD-14 | Buyer/artisan/admin hủy sai owner/source; hủy DELIVERED/PAID/REFUNDED; ADMIN thiếu/trắng/quá dài reason | 404/403/400/409 đúng contract; reason ADMIN không hợp lệ400; không kho/timestamp đổi; ADMIN chỉ có quyền qua route riêng. | Chưa chạy |
| TX-ORD-15 | Giá/lượng lớn gây Decimal/Int overflow, hoàn kho tràn Int | Toàn transaction rollback; trả lỗi phù hợp, không ghi tổng sai hoặc tồn âm/tràn. | Chưa chạy |
| TX-ORD-16 | Replay checkout sau thay giá/CANCELLED; replay payment PAID sau PROCESSING và crash quanh receipt log | Checkout200 đúng Order cũ, không trừ kho lại. Payment hợp lệ200 cùng paidAt không áp source cũ/receipt mới; amount/reference vẫn kiểm trước replay; intent/receipt được đối soát bền vững. | Chưa chạy |

Các ca trên là tiêu chí bàn giao cho backend, không phải test suite đã viết hoặc kết quả Pass. [WEEK1_TASKS](WEEK1_TASKS.md) ghi riêng kiểm source, áp migration, runtime test, review TV1/TV3 và Freeze D7.
