# Quyết định thiết kế D6 cho vCraft

Ngày chốt thiết kế: **05/12/2026**. Áp dụng [hướng dẫn được người dùng chỉ định](https://chatgpt.com/share/6b13a773-43ac-83ec-ab95-e93cda025f71), đối chiếu baseline `983dfa9` và các quyết định D1. Đây là quyết định cho schema và hợp đồng triển khai; API Orders, Cloudinary private và các guard mới vẫn là công việc triển khai, không phải chức năng đã chạy.

Nguồn chuẩn: [schema](../../backend/prisma/schema.prisma), [workflow](WORKFLOW.md), [locking](TRANSACTION_LOCKING.md), [upload](../api/UPLOAD_SPEC.md), [API contract](../api/API_CONTRACT.md), [RBAC](../security/RBAC.md). Hồ sơ phê duyệt/bàn giao được ghi riêng tại [biên bản D7](FREEZE_D7.md).

## 1. Cách áp dụng hướng dẫn vào repo

| Nội dung | Quyết định |
|---|---|
| Số bảng và generator | Giữ **16 model, 21 FK**, generator `prisma-client`, output `../src/generated/prisma`, moduleFormat `esm`. Không thêm bảng cho session idempotency hoặc hàng chờ dọn ảnh. |
| Actor phân bổ RFQ | Giữ D1: **BUYER chủ RFQ accept kèm phân bổ**, không đổi thành ADMIN như một dòng trong hướng dẫn. ADMIN chỉ có quyền RFQ được khai báo. |
| Đường dẫn xưởng | API hiện có là `/api/workshops/me/images`; không tạo alias `/workshops/mine/images` vì nhầm route. |
| G1–G5 và phân công | Giữ đúng mã gap đang có trong checklist. TV1 phụ trách frontend, TV3 backend, TV2 database/tài liệu; không thay bằng cách phân nhóm suy đoán của hướng dẫn. |
| Giới hạn upload mới | Đích D6 là 5 ảnh × 5 MiB/request; runtime baseline vẫn 10 ảnh × 10 MiB và LocalStorageProvider cho tới khi TV3 triển khai. |
| Mốc đơn hàng | Giữ `confirmedAt` để ghi thời điểm xưởng xác nhận đơn; với BANK_TRANSFER, `expiresAt` được đặt thành `confirmedAt + 24 giờ` làm hạn thanh toán. Sau hạn này xưởng có 48 giờ để ghi nhận khoản chuyển đã đối chiếu; worker hủy và hoàn kho nếu vẫn UNPAID sau grace period. |
| Hình thức thanh toán | COD và chuyển khoản được đối soát thủ công; không tích hợp cổng thanh toán hoặc tự xác nhận giao dịch ngân hàng. |

## 2. Đơn mua trực tiếp

| Chủ đề | Quy tắc D6 |
|---|---|
| Điều kiện checkout | BUYER; tranh PUBLISHED, saleEnabled=true, displayPrice>0, đủ tồn, xưởng APPROVED. Mọi item cùng xưởng; server lấy giá và tính Decimal, không dùng giá/tổng do client gửi. |
| Tồn kho | Tạo Order, OrderItems và trừ tồn có điều kiện trong một transaction. Một item thất bại rollback cả đơn và mọi thay đổi tồn. |
| Phí giao hàng | Đơn mới lưu snapshot **30.000 VND**, không tính theo địa lý. Hiển thị trước checkout; totalAmount=sum(lineTotal)+shippingFee. Thuế/khuyến mãi, carrier/tracking và đổi trả nằm ngoài MVP này. |
| Đơn PENDING | `expiresAt` ban đầu là thời gian server tạo đơn+24 giờ để xưởng xác nhận. Worker chạy mỗi phút, chỉ hủy PENDING còn UNPAID khi đến hạn; hoàn kho một lần. Khi xưởng xác nhận BANK_TRANSFER, hạn thanh toán được đặt lại thành `confirmedAt+24 giờ`; sau hạn đó có thêm 48 giờ xác nhận tiền đến, rồi worker tự hủy CONFIRMED+UNPAID và hoàn kho. Không tự hủy PAID hoặc REFUNDED. |
| Xác nhận | ARTISAN chủ xưởng chuyển PENDING→CONFIRMED và ghi confirmedAt. PENDING UNPAID đã hết hạn trả 409; đơn PAID không bị chặn chỉ vì hạn PENDING cũ. |
| Chuyển khoản | Buyer chuyển trong 24 giờ từ lúc CONFIRMED. ARTISAN kiểm giao dịch thực tế rồi xác nhận đủ số tiền trong cửa sổ 24 giờ cộng grace 48 giờ; chỉ PROCESSING sau PAID. Hết grace, CONFIRMED+UNPAID bị worker tự hủy và hoàn kho. Backend không xác minh thời điểm tiền thực vào ngân hàng. |
| COD | ARTISAN xác nhận đã thu đủ tiền khi DELIVERED. DELIVERED không tự đồng nghĩa PAID. |
| Ghi nhận tiền | Endpoint ARTISAN owner nhận receivedAmount và reference; reference bắt buộc với BANK_TRANSFER. Số tiền phải khớp totalAmount. Server ghi paidAt, không nhận paymentStatus do BUYER tự đặt. PAID lặp hợp lệ trả 200, giữ paidAt. |
| Hoàn tiền | Không có endpoint tự động hoàn tiền hoặc ghi REFUNDED trong MVP. Đơn đã trả tiền cần ADMIN đối soát ngoài luồng hủy thường; không tự hoàn kho chỉ vì người mua yêu cầu hoàn tiền. |

### Quyền hủy và tính lặp

| Actor | Điều kiện hủy |
|---|---|
| BUYER chủ đơn | PENDING và UNPAID. |
| ARTISAN chủ xưởng | PENDING hoặc CONFIRMED, còn UNPAID. |
| ADMIN qua endpoint riêng | PENDING, CONFIRMED, PROCESSING hoặc SHIPPING, còn UNPAID; phải ghi lý do và kiểm tra thực tế trước khi xử lý. Không có override chung sang API khác. |
| Worker hệ thống | PENDING+UNPAID hết hạn xác nhận, hoặc CONFIRMED+BANK_TRANSFER+UNPAID khi expiresAt+48 giờ grace đã tới. Worker không phải role mới trong UserRole. |

Request hủy của người dùng bắt buộc gửi `expectedStatus`; ADMIN bắt buộc có reason. Kiểm tra actor/ownership trước; nếu đơn đã CANCELLED thì trả 200 entity hiện tại, không ghi lại thời gian hoặc cộng tồn lần nữa. Nếu chưa CANCELLED, compare-and-set theo trạng thái quan sát và điều kiện thanh toán; sai trạng thái/đã thanh toán trả 409. Không hủy DELIVERED, PAID hoặc REFUNDED bằng luồng này.

Cancel và confirm cùng quan sát PENDING: chỉ một thao tác có thể thắng CAS. ARTISAN/ADMIN muốn hủy đơn đã CONFIRMED phải tải lại và gửi expectedStatus=CONFIRMED, không tự chuyển request cũ thành hủy trạng thái mới. Với SHIPPING, ADMIN phải xác minh việc thu hồi/hàng có thể hoàn tồn trước khi thực hiện; hệ thống MVP không tự xác minh carrier.

## 3. Idempotency và schema Orders

`POST /api/orders` bắt buộc `Idempotency-Key` khớp `^[A-Za-z0-9._:-]{1,128}$`, giữ nguyên hoa/thường và không trim key. Unique theo buyer. Cùng key và cùng request chuẩn hóa trả lại Order cũ với 200; lần tạo mới trả 201. Cùng key nhưng payload khác trả 409 IDEMPOTENCY_CONFLICT. Không kiểm lại giá/tồn hiện tại để phá một replay hợp lệ.

Fingerprint SHA-256 của canonical JSON UTF-8 theo [locking](TRANSACTION_LOCKING.md): UUID lowercase, sort items theo artworkId, quantity integer, trim các trường nhận hàng, note thiếu/null/rỗng sau trim thành null; field order cố định. Giá server, shippingFee, deadline và idempotency key không thuộc fingerprint. Không cho item artworkId trùng. Khóa/fingerprint là metadata nội bộ, không trả trong Order response.

| Trường Order bổ sung | Kiểu và ý nghĩa |
|---|---|
| shippingFee | Decimal(14,2), default 30000 cho đơn mới; snapshot. |
| expiresAt | DateTime nullable cho dữ liệu cũ; đơn mới bắt buộc cấp hạn PENDING tại service. |
| idempotencyKey | varchar(128) nullable cho legacy; unique ghép buyerId, key. Checkout mới bắt buộc. |
| requestFingerprint | char(64) nullable cho legacy; SHA-256 lowercase hex bắt buộc khi tạo mới. |
| confirmedAt | DateTime nullable; server ghi một lần khi xác nhận. |
| paidAt | DateTime nullable; server ghi một lần khi ghi nhận đã trả đủ tiền. |
| cancelledAt | DateTime nullable; server ghi khi transition sang CANCELLED thắng CAS. |
| cancelReason | varchar(500) nullable; lưu lý do hủy, gồm lý do worker hết hạn. |

Order có **22 scalar field**, OrderItem giữ 6; tổng 16 bảng/21 FK không đổi. Thêm unique `(buyerId,idempotencyKey)` và index `(status,expiresAt)`. ID vẫn dùng uuid() của Prisma; timestamp giữ quy ước repo.

[Migration D6](../../backend/prisma/migrations/20261205000200_d6_order_policy/migration.sql) không sửa hai migration trước. Nó thêm shippingFee=0 cho dữ liệu trước D6 rồi đặt default 30000 cho đơn tạo sau; giữ totalAmount cũ. Metadata nullable không được tự suy đoán/backfill deadline, thời gian thanh toán hoặc idempotency cho đơn cũ. Đơn legacy thiếu deadline không bị worker tự hủy; cần rà soát riêng nếu có dữ liệu thực.

## 4. Upload và ảnh

Đặc tả chi tiết ở [UPLOAD_SPEC](../api/UPLOAD_SPEC.md): 5 MiB/file, tối đa 5 file/request; tổng xưởng 10, tranh 10, công đoạn 6, RFQ 1. Mỗi chiều 400–6000 px, tối đa 20 megapixel; kiểm MIME thực, magic bytes và giải mã; không tin extension/header. Giữ WebP thumb/medium/large 320/800/1600 px, quality 80.

Cloudinary là đích triển khai; ảnh minh chứng và ảnh mẫu RFQ dùng chế độ không công khai. Backend gate/proxy kiểm quyền mỗi lần, không lộ provider URL/private key và không cache công khai. Proof public chỉ khi batch.publicVisible=true, artwork PUBLISHED và workshop APPROVED; ARTISAN owner/ADMIN có quyền đọc private. BUYER không tự có quyền proof private chỉ vì có RFQ/allocation: schema chưa liên kết allocation với batch. RFQ reference chỉ cho buyer owner, artisan được mời hoặc admin đọc; owner buyer DRAFT mới upload.

Quota và parent/owner được kiểm lại khi ghi DB. Storage upload ngoài transaction DB dài; lỗi ở một file/variant hoặc DB thì compensation xóa file vừa tạo, retry/reconciliation bền vững khi xóa thất bại. Hàng chờ vận hành không bổ sung model thứ 17. URL ảnh public cũ phải được di chuyển/dọn nguồn và cache khi triển khai privacy; không thể thu hồi bản đã tải về.

## 5. RFQ, quyền và công việc triển khai

[TRANSACTION_LOCKING](TRANSACTION_LOCKING.md) chốt RFQ aggregate CAS và thứ tự khóa RFQ→bids→allocations. PATCH RFQ nháp đích D6 phải có version, tăng version khi sửa; request cũ sau edit/send trả 409. Bid submit/withdraw dùng version đọc tại server và cùng khóa RFQ, không tự thêm version vào body CreateBidDto hiện có. Withdraw không được thắng sau accept. Accept vẫn BUYER owner; kiểm bid/quantity và tạo allocation cùng transaction.

Đích đồng bộ: RFQ IN_PRODUCTION đưa allocation ASSIGNED sang IN_PRODUCTION; tiến độ allocation chỉ đi tới, có owner; DELIVERED cần mọi allocation COMPLETED. Hủy RFQ theo đồ thị hiện có sẽ hủy phần việc chưa kết thúc. RFQ không trừ/hoàn tồn bán trực tiếp của Order.

G1–G6 giữ mã cũ và có quyết định/owner/acceptance tại [RBAC](../security/RBAC.md) và [checklist](../security/SECURITY_CHECKLIST.md). Backend TV3 triển khai quyền/locking/upload; frontend TV1 đồng bộ form/token/version/hiển thị; TV2 duy trì schema, migration và tài liệu. Malware scanning chuyên dụng, audit log nâng cao, load test/alert, thanh toán tự động và đổi trả được hoãn khỏi MVP; không hoãn các kiểm tra owner, nội dung ảnh và public gate.

Các ca ORD/LOCK/UPLOAD được thiết kế để chạy ở môi trường kiểm thử khi triển khai. API baseline vẫn có 57 operation; ba RFQ handler còn 501. Các endpoint Orders/media/auth mới trong contract là planned, không phải controller đã được thêm trong đợt D6 này.
