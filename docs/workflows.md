# Luồng nghiệp vụ và giao dịch vCraft

Cập nhật **11/12/2026**, đối chiếu source `770dab7`. Tài liệu gộp luồng người dùng, hợp đồng API nghiệp vụ và quyết định transaction đã chốt D6; không xác nhận các chức năng planned đã triển khai hoặc kiểm thử đạt.

Đọc cùng [chỉ mục](README.md), [database](database.md), [bảo mật và upload](security.md), [ERD nguồn](erd.drawio) và [ERD PDF](erd.pdf). Có ba role `BUYER`, `ARTISAN`, `ADMIN` (Ban quản lý/BQL); Public là ngữ cảnh chưa đăng nhập. ADMIN chỉ có quyền được khai báo theo endpoint.

## 1. Quy ước API và mức triển khai

- Mọi path bên dưới có prefix `/api`; Swagger hiện tại ở `/api/docs`. ID là UUID, ngoại trừ slug và batchCode. Actor/owner lấy từ JWT, không nhận từ body để tự cấp quyền.
- **Hiện có:** controller/service có logic, chưa đồng nghĩa đã nghiệm thu. **501:** route có nhưng ba handler RFQ send/submit/accept chưa cài nghiệp vụ. **Planned:** chưa có controller; không coi 404 hiện tại là kết quả hợp đồng đích.
- JSON camelCase, timestamp ISO 8601; entity trả trực tiếp, không bọc `data`. List phân trang: `{items,meta:{page,limit,total,totalPages}}`, page mặc định 1, limit 12, tối đa 100; list không phân trang trả array. DTO bật whitelist và từ chối field lạ.
- GET/PATCH thành công 200, POST thường 201; login/refresh 200, logout/DELETE 204; QR trả PNG. Orders có ngoại lệ 200 cho action và replay được ghi riêng.
- Lỗi hiện có: 400 input/UUID sai; 401 JWT thiếu/sai/hết hạn; 403 sai role/quyền RFQ; 404 tài nguyên thiếu hoặc owner lookup không khớp; 409 unique/workflow/version cũ; 501 ba handler còn TODO. Nest error thường `{statusCode,message,error}`; Prisma filter có `{statusCode,message,code,meta}`.
- Hợp đồng Orders planned dùng lỗi 409 với optional code `IDEMPOTENCY_CONFLICT`, `OUT_OF_STOCK`, `ORDER_STATE_CONFLICT`; hết retry kỹ thuật 503. Không trả Prisma meta/stack hoặc khóa/fingerprint nội bộ. CHECK DB hiện chưa có HTTP mapping nghiệp vụ riêng.

## 2. Tài khoản và duyệt xưởng

Sơ đồ mô tả đăng ký, tạo hồ sơ và review hiện có; trạng thái tài khoản và approval của xưởng là hai trường độc lập.

```mermaid
flowchart LR
  R[Public đăng ký] --> B[BUYER ACTIVE]
  R --> A[ARTISAN PENDING]
  A --> W[Tạo xưởng PENDING]
  W -->|ADMIN duyệt| OK[Workshop APPROVED]
  W -->|ADMIN từ chối| NO[Workshop REJECTED]
  OK --> U[Owner ACTIVE]
  NO --> K[Giữ nguyên User.status]
```

| Endpoint hiện có | Actor và xử lý |
|---|---|
| `POST /auth/register` | Public chọn BUYER/ARTISAN; không tự chọn ADMIN. BUYER mới ACTIVE, ARTISAN mới PENDING. |
| `POST /auth/login`, `/auth/refresh`, `/auth/logout`; `GET /auth/me` | Login/refresh chặn LOCKED; PENDING vẫn đăng nhập được. Refresh rotation, logout thu hồi refresh session. |
| `GET/POST /admin/users`; `PATCH /admin/users/:id/status` | ADMIN cấp user với mật khẩu tạm, ACTIVE và mustChangePassword=true; quản lý trạng thái PENDING/ACTIVE/LOCKED. |
| `GET/POST/PATCH /workshops/me`; `POST /workshops/me/images` | ARTISAN quản lý xưởng mình; ownerId unique, tạo xưởng thứ hai 409. Route là `me`, không phải `mine`. |
| `GET /admin/workshops`; `PATCH /admin/workshops/:id/review` | ADMIN ghi approvalStatus APPROVED/REJECTED, approvedById và approvedAt; APPROVED đồng thời ghi owner ACTIVE trong một transaction. |
| `GET /workshops`, `/workshops/:slug`, `/workshops/map` | Public chỉ xem xưởng APPROVED; map yêu cầu có cả hai tọa độ. visitingEnabled mô tả việc đón khách. |

Review hiện chưa chỉ giới hạn xưởng PENDING; APPROVED có thể kích hoạt lại owner trước đó LOCKED. REJECTED không tự khóa user; sửa hồ sơ không tự đưa approval về PENDING. Helper owner hiện chưa yêu cầu APPROVED/ACTIVE.

Vòng đời tài khoản dưới đây tách khỏi approval của xưởng. API ADMIN hiện ghi status từ enum, chưa ép một đồ thị nguồn riêng; duyệt xưởng APPROVED cũng có thể đưa owner PENDING/LOCKED về ACTIVE như lưu ý trên.

```mermaid
stateDiagram-v2
  [*] --> ACTIVE: BUYER đăng ký hoặc ADMIN cấp
  [*] --> PENDING: ARTISAN đăng ký
  ACTIVE --> LOCKED: ADMIN khóa
  PENDING --> LOCKED: ADMIN khóa
  LOCKED --> ACTIVE: ADMIN kích hoạt
  PENDING --> ACTIVE: ADMIN kích hoạt hoặc duyệt xưởng
  ACTIVE --> PENDING: ADMIN đặt chờ
  LOCKED --> PENDING: ADMIN đặt chờ
```

JWT strategy hiện chỉ dùng claims, chưa đọc lại user/status/role mỗi request. Đích D6 là hiệu lực quyền hiện tại và bắt buộc đổi mật khẩu tạm qua planned `POST /auth/change-password`; chính sách, DTO và quyền allowlist xem [security](security.md). Nguồn: [auth](../backend/src/modules/auth/auth.service.ts), [workshop review](../backend/src/modules/workshops/workshops.service.ts).

## 3. Tác phẩm, triển lãm và tin cộng đồng

Sơ đồ là quy trình sử dụng; PATCH artwork hiện nhận enum trực tiếp, chưa có state machine hạn chế cạnh chuyển.

```mermaid
flowchart LR
  A[ARTISAN owner] --> D[Tạo artwork DRAFT]
  D --> P[Đăng PUBLISHED]
  P --> V[Public gallery]
  P --> H[Chuyển ARCHIVED để ngừng trưng bày]
  D --> X[Xóa nếu FK cho phép]
  P --> X
```

| Endpoint | Actor/điều kiện và mức triển khai |
|---|---|
| `POST /artworks`; `GET /artworks/mine`; `PATCH /artworks/:id` | Hiện có, ARTISAN owner xưởng. Parent workshop từ JWT, không được chuyển tác phẩm sang xưởng khác. |
| `DELETE /artworks/:id` | Hiện có, owner; FK OrderItem chặn thì 409 và giữ ảnh. Xóa DB thành công mới dọn ảnh gallery; cleanup ảnh công đoạn qua cascade còn thiếu. |
| `POST /artworks/:id/images`; `DELETE /artworks/:id/images/:imageId` | Hiện có, owner và image phải thuộc artwork trong route. Giới hạn/private/cleanup D6 xem security. |
| `GET /artworks`, `/artworks/:slug` | Hiện có. List yêu cầu PUBLISHED + workshop APPROVED; detail mới kiểm PUBLISHED, còn thiếu gate xưởng. |
| `GET /news`, `/news/:slug`; CRUD `/admin/news` | Public chỉ đọc isPublished=true; ADMIN quản lý cả nháp và tin của các tác giả khác. |

Artwork DTO hiện nhận title, theme/story/paperType/technique/displayPrice/status; displayPrice nullable hoặc không âm, tối đa hai số lẻ. `saleEnabled`/`stockQuantity` đã có schema nhưng chưa nhận trong DTO. List nhận workshopId/theme/q/ids; ids là CSV hoặc query lặp, tối đa 50 UUID; q tìm title/theme/tên xưởng.

Đích D6: ARTISAN PENDING vẫn được soạn hồ sơ/DRAFT; publish cần workshop APPROVED và owner ACTIVE. List/detail cùng gate PUBLISHED + APPROVED. Tranh đã có lịch sử mua chuyển ARCHIVED thay vì xóa; FK bảo vệ cả đơn đã hủy. Nguồn: [artwork service](../backend/src/modules/artworks/artworks.service.ts), [DTO](../backend/src/modules/artworks/dto/artworks.dto.ts).

## 4. Lô sản xuất, nhật ký và QR

Sơ đồ thể hiện trình tự nghiệp vụ mong muốn. Source hiện cho PATCH status trực tiếp trong enum, chưa enforce trình tự hoặc tự ghi startedAt/completedAt.

```mermaid
flowchart LR
  A[Artwork của owner] --> P[Batch PLANNED]
  P --> I[IN_PROGRESS]
  I --> C[COMPLETED]
  P --> S[Thêm công đoạn và ảnh]
  I --> S
  P --> Q[QR theo batchCode]
  I --> Q
  C --> Q
  Q --> T[Trang truy xuất công khai qua gate]
```

| Endpoint hiện có | Actor và hành vi |
|---|---|
| `GET/POST /batches`; `GET/PATCH /batches/:id` | ARTISAN, batch→artwork→workshop thuộc owner. Tạo quantity nguyên ≥1; batchCode tùy chọn, server có thể sinh `DH-YYYYMMDD-XXXX`. |
| `POST /batches/:id/steps`; `PATCH/DELETE /batches/:id/steps/:stepId` | Owner; step phải thuộc đúng batch trong URL. Step lưu kind/title/description/occurredAt/sortOrder; không có cờ public riêng. |
| `POST /batches/:id/steps/:stepId/images` | Owner qua toàn chuỗi parent; ảnh minh chứng theo công đoạn. |
| `GET /batches/:id/qr` | Owner nhận PNG trỏ `{FRONTEND_URL}/trace/{batchCode}`. QR dùng chung cho sản phẩm cùng lô; hiện không yêu cầu COMPLETED mới lấy QR. |
| `GET /public/trace/:batchCode` | Hiện chỉ kiểm batch.publicVisible=true; không có/ẩn trả 404. Chưa kiểm artwork/xưởng như đích D6. |

Batch mặc định PLANNED và **publicVisible=true**, không đổi default dữ liệu cũ. Công đoạn dùng enum WOODBLOCK_CARVING/PAPER_COATING/COLOR_PREPARATION/PRINTING/DRYING/FINISHING/OTHER; không tự suy lượng tồn bán trực tiếp từ lượng batch.

Đích D6: public trace/proof cần đồng thời publicVisible, artwork PUBLISHED và workshop APPROVED; thiếu gate trả 404. ARTISAN owner/ADMIN có quyền proof private rõ ràng; BUYER có đơn/RFQ/allocation không tự có quyền vì chưa liên kết allocation với batch. Ảnh qua proxy xét quyền mỗi lần, xem [security](security.md). Nguồn: [batch service](../backend/src/modules/production-batches/production-batches.service.ts), [QR](../backend/src/modules/production-batches/qr.service.ts).

## 5. RFQ → bid → phân bổ sản xuất

BUYER chủ RFQ chọn báo giá và chia lượng trong cùng thao tác accept. BQL hiện được đọc RFQ/allocations và đổi trạng thái theo route được cấp; không có quyền accept thay BUYER hoặc endpoint tạo allocation riêng.

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> SENT: BUYER gửi - hiện 501
  SENT --> BIDDING: ARTISAN bid đầu - hiện 501
  BIDDING --> ACCEPTED: BUYER accept và phân bổ - hiện 501
  ACCEPTED --> IN_PRODUCTION: BUYER owner hoặc ADMIN
  IN_PRODUCTION --> DELIVERED: BUYER owner hoặc ADMIN
  DRAFT --> CANCELLED
  SENT --> CANCELLED
  BIDDING --> CANCELLED
  ACCEPTED --> CANCELLED
```

| Endpoint | Actor, DTO và trạng thái triển khai |
|---|---|
| `POST /rfqs`; `GET /rfqs/mine`; `PATCH /rfqs/:id` | Hiện có, BUYER owner; tạo DRAFT/version0, title 5–240, quantity nguyên ≥1; description/artworkId/requiredDate/deliveryAddress/referenceImageUrl optional. PATCH chỉ DRAFT, hiện chưa nhận version hoặc CAS. |
| `POST /rfqs/:id/send` | BUYER; body `{version,workshopIds?}`. Hiện 501. Đích owner+DRAFT, xưởng phù hợp/APPROVED; invitations + SENT/sentAt/version+1 cùng transaction; planned 201 RFQ. |
| `GET /rfqs/invited`; `GET /rfqs/:id` | Hiện có. Artisan xem RFQ được mời và bid của xưởng mình; detail cho BUYER owner/ADMIN/artisan invited, artisan không nhận danh sách invitations. |
| `POST /rfqs/:rfqId/bids` | ARTISAN; `{unitPrice,offeredQuantity,leadDays,message?}`, giá ≥0 tối đa hai số lẻ, lượng/ngày nguyên ≥1. Hiện 501. Đích invited, SENT/BIDDING, unique xưởng/RFQ; planned 201 Bid. |
| `GET /rfqs/:rfqId/bids`; `GET /bids/mine`; `PATCH /bids/:id/withdraw` | Hiện có: chỉ BUYER owner xem list bid của RFQ; ARTISAN xem/rút bid mình, withdraw hiện chỉ kiểm SUBMITTED rồi update theo ID. ADMIN không được list bid qua route BUYER. |
| `POST /rfqs/:rfqId/accept` | Chỉ BUYER; `{version,items:[{bidId,allocatedQuantity}]}` ít nhất một item. Hiện 501. Đích owner+BIDDING, chọn bid và tạo allocations cùng transaction; planned 201 RFQ. |
| `GET /rfqs/:rfqId/allocations`; `PATCH /allocations/:id/status` | Hiện có. GET qua quyền xem RFQ nhưng artisan hiện thấy cả xưởng khác; đích chỉ phần xưởng mình. PATCH ARTISAN owner nhận IN_PRODUCTION/COMPLETED, hiện chưa kiểm source hoặc đồng bộ RFQ. |
| `PATCH /rfqs/:id/status` | Hiện có, BUYER owner/ADMIN, `{version,status}` với target IN_PRODUCTION/DELIVERED/CANCELLED. Đã CAS+đồ thị, trả 200; đồng bộ con còn planned. |

### Aggregate CAS và đồng bộ con — đích D6

Mọi mutation thành công của một RFQ tăng version **đúng một lần**, kể cả status không đổi. Khóa `RFQ → bids theo ID tăng dần → allocations theo ID tăng dần`; invitation ghi sau khi giữ khóa RFQ. Đọc lại quyền/trạng thái trong transaction.

- PATCH nháp bổ sung version client bắt buộc, CAS DRAFT/version; send/accept/status giữ version client hiện có, nguyên ≥0. Version cũ trả 409, client tải lại và để người dùng quyết định; không tự thay version để gửi lại.
- Submit/withdraw/progress giữ payload không có version client; sau lock RFQ server đọc version/status rồi CAS. Hai mutation con hợp lệ nối tiếp có thể cùng thành công và tăng version hai lần.
- Send tạo invitations unique `(rfqId,workshopId)` cùng transition; lỗi một bước rollback toàn bộ. Bid đầu SENT→BIDDING, bid tiếp giữ BIDDING nhưng vẫn tăng version; mỗi xưởng tối đa một bid/RFQ.
- Accept từ BIDDING: reject bidId lặp 400; bid khác RFQ/không SUBMITTED, lượng vượt offeredQuantity hoặc tổng khác rfq.quantity trả 409. Chọn→ACCEPTED, các SUBMITTED còn lại→REJECTED, giữ WITHDRAWN; tạo allocation ASSIGNED unique bidId, ghi acceptedAt và CAS RFQ cùng commit.
- Withdraw chỉ RFQ SENT/BIDDING và bid SUBMITTED. Withdraw-vs-accept tuần tự qua cùng lock RFQ: bên thắng làm bên còn lại trả 409, không allocation từ bid WITHDRAWN.
- RFQ→IN_PRODUCTION chuyển các allocation ASSIGNED sang IN_PRODUCTION. Artisan chỉ ghi tiến độ khi RFQ IN_PRODUCTION, theo chuỗi ASSIGNED→IN_PRODUCTION→COMPLETED; cấm lùi/nhảy/sửa terminal. Hoàn thành allocation không tự ghi RFQ DELIVERED.
- RFQ→DELIVERED cần mọi allocation COMPLETED và ghi deliveredAt. Hủy chỉ từ DRAFT/SENT/BIDDING/ACCEPTED, đồng bộ phần việc chưa kết thúc sang CANCELLED; không hủy từ IN_PRODUCTION/DELIVERED. RFQ không giảm/hoàn tồn Orders.

```mermaid
stateDiagram-v2
  [*] --> ASSIGNED: BUYER accept
  ASSIGNED --> IN_PRODUCTION: RFQ bắt đầu sản xuất
  IN_PRODUCTION --> COMPLETED: ARTISAN owner
  ASSIGNED --> CANCELLED: Hủy RFQ trước sản xuất
```

Lỗi sau CAS hoặc khi ghi allocation phải rollback RFQ/version/timestamps và toàn bộ bid/allocation. Unique allocation.bidId không thay CAS RFQ bảo vệ tổng phân bổ. Nguồn: [state machine](../backend/src/modules/rfqs/rfq-state-machine.ts), [RFQ service](../backend/src/modules/rfqs/rfqs.service.ts), [bid](../backend/src/modules/bids/bids.service.ts), [allocation](../backend/src/modules/allocations/allocations.service.ts).

## 6. Mua trực tiếp — toàn bộ API Orders còn planned

Schema có Order/OrderItem nhưng chưa có OrdersModule/controller/service. Frontend [CartDrawer](../frontend/src/components/common/CartDrawer.tsx) vẫn tạo mã/thành công tại client, chưa ghi đơn; phí UI 35.000/miễn phí từ 1.000.000 chưa đồng bộ phí D6 30.000. RFQ tạo từ giỏ chỉ là nhánh lưu nháp riêng.

```mermaid
stateDiagram-v2
  [*] --> PENDING: BUYER checkout và giữ kho
  PENDING --> CONFIRMED: ARTISAN confirm
  CONFIRMED --> PROCESSING: BANK cần PAID - COD có thể UNPAID
  PROCESSING --> SHIPPING: ARTISAN ship
  SHIPPING --> DELIVERED: ARTISAN deliver
  PENDING --> CANCELLED: BUYER hoặc ARTISAN hoặc ADMIN hoặc expiry
  CONFIRMED --> CANCELLED: ARTISAN hoặc ADMIN
  PROCESSING --> CANCELLED: ADMIN
  SHIPPING --> CANCELLED: ADMIN đã xác minh thu hồi
```

Mọi nhánh hủy yêu cầu UNPAID; không hủy DELIVERED/PAID/REFUNDED. Chuyển confirm/process/ship/deliver một chiều không giảm kho thêm và không tự ghi PAID.

| Endpoint planned | Quyền, source và response đích |
|---|---|
| `POST /orders` | BUYER, Idempotency-Key bắt buộc; 201 mới, 200 replay khớp. |
| `GET /orders/mine`; `GET /artisan/orders` | BUYER chỉ đơn mình; ARTISAN chỉ xưởng mình; 200 phân trang, status optional, createdAt desc rồi id desc. |
| `GET /orders/:id` | BUYER owner, ARTISAN owner xưởng hoặc ADMIN được cấp quyền detail; 200 Order. |
| `POST /artisan/orders/:id/confirm` | Owner, PENDING→CONFIRMED, ghi confirmedAt; UNPAID mới phải chưa hết expiresAt; 200. |
| `POST /artisan/orders/:id/process` | Owner, CONFIRMED→PROCESSING; BANK_TRANSFER phải PAID, COD có thể UNPAID; 200. |
| `POST /artisan/orders/:id/ship`, `POST /artisan/orders/:id/deliver` | Owner, lần lượt PROCESSING→SHIPPING và SHIPPING→DELIVERED; 200. |
| `POST /orders/:id/cancel` | BUYER owner, expectedStatus=PENDING và UNPAID; 200. |
| `POST /artisan/orders/:id/cancel` | ARTISAN owner, expectedStatus=PENDING/CONFIRMED và UNPAID; 200. |
| `POST /admin/orders/:id/cancel` | ADMIN qua route riêng, expectedStatus=PENDING/CONFIRMED/PROCESSING/SHIPPING và UNPAID; reason bắt buộc; 200. |
| `POST /artisan/orders/:id/payment` | ARTISAN owner xác nhận thực thu; 200 Order. BUYER/ADMIN không được gọi route này. |

Có **12 operation**, trong đó ship/deliver và hai list là các operation riêng. ADMIN không kế thừa create/list mine/list artisan/status/payment. Sai role 403, thiếu hoặc foreign-owner Order/xưởng 404; các action status không nhận body, gọi lại khi source đã đổi trả 409.

### Checkout, giá và rollback

Body chỉ gồm `items:[{artworkId,quantity}], receiverName, receiverPhone, deliveryAddress, note?, paymentMethod`. Items ≥1, reject ID trùng, quantity nguyên 1–2147483647. Name/phone/address sau trim lần lượt 1–160/1–30/1–400; note string/null, thiếu hoặc trắng thành null; paymentMethod bắt buộc COD/BANK_TRANSFER. Body/item có field lạ, owner/giá/tổng/status/key/hash client tự đặt trả 400.

Server suy workshop; dưới lock kiểm BUYER, mọi item cùng xưởng APPROVED, artwork PUBLISHED + saleEnabled, displayPrice>0 và đủ tồn. Thiếu tài nguyên 404; khác xưởng/input sai 400; điều kiện bán hoặc tồn không còn hợp lệ 409.

Giá lấy từ DB, tính bằng Decimal: `lineTotal=unitPrice×quantity`, `shippingFee=30000.00`, `totalAmount=sum(lineTotal)+shippingFee`. Mọi tiền vừa Decimal(14,2), overflow 400 và rollback. Không thuế/khuyến mãi/phụ thu COD trong MVP; snapshot không đổi theo giá/phí về sau.

Transaction checkout: đặt chỗ unique bằng Order **chưa commit** → lock Workshop → lock Artworks theo ID tăng dần → kiểm lại điều kiện → giảm tồn có điều kiện `stockQuantity>=quantity` → ghi đủ items/snapshot/tổng → commit. Total=0 tạm thời trong transaction tương thích CHECK không âm; trước commit bắt buộc đủ items và tổng đúng. Lỗi bất kỳ item/DB rollback cả Order, items và mọi phần kho.

Order response gồm **20 scalar công khai + items**: id, orderCode, buyerId, workshopId, receiverName, receiverPhone, deliveryAddress, note, shippingFee, totalAmount, status, paymentMethod, paymentStatus, expiresAt, confirmedAt, paidAt, cancelledAt, cancelReason, createdAt, updatedAt. **Không trả idempotencyKey/requestFingerprint** ở create/replay/detail/list/error. Item gồm id/orderId/artworkId/quantity/unitPrice/lineTotal; tiền chuỗi đúng hai số lẻ, nullable giữ key=null. OrderCode server sinh unique ≤40; collisions mã đơn không được coi là idempotency replay. Kiểu cột gốc xem [schema Prisma](../backend/prisma/schema.prisma).

### Idempotency tạo đơn

Header `Idempotency-Key` khớp `^[A-Za-z0-9._:-]{1,128}$`, phân biệt hoa/thường, không trim; thiếu/sai 400. Unique DB theo `(buyerId,key)`, không dùng cache tiến trình thay thế. Một ý định checkout giữ nguyên key khi mất response, không xóa/tái dùng key của đơn hủy.

Canonical JSON UTF-8 có thứ tự field cố định: **items, receiverName, receiverPhone, deliveryAddress, note, paymentMethod**; item có artworkId rồi quantity. UUID lowercase, reject ID trùng rồi sort items theo artworkId; trim chuỗi nhận hàng/note, note thiếu/null/rỗng thành null, không đổi khoảng trắng bên trong/hoa thường tên. SHA-256 lưu lowercase hex64; không hash giá/phí/deadline/JWT/key hoặc field server sinh. Dùng cùng dữ liệu chuẩn hóa để lưu và hash.

| Tình huống | Kết quả |
|---|---|
| Buyer/key mới | 201, một Order và một lần giảm kho. |
| Cùng buyer/key/fingerprint | 200 Order hiện tại, kể cả CANCELLED; giữ snapshot, không kiểm lại giá/tồn làm hỏng replay. |
| Cùng buyer/key, fingerprint khác | 409 IDEMPOTENCY_CONFLICT; không sửa đơn hoặc kho. |
| Hai create cùng buyer/key | Unique cho một transaction thắng; bên thua rollback rồi đọc ngoài transaction lỗi để so fingerprint và trả 200/409. |
| Buyer khác dùng cùng key | Namespace độc lập; vẫn kiểm tồn. Request đầu rollback hoàn toàn thì key cũ có thể thử tạo mới. |

### Hủy, hoàn kho và thời hạn

Cancel body bắt buộc `{expectedStatus,reason?}`; expectedStatus trong tập actor ở bảng endpoint, ngoài tập 400. Reason optional tối đa 500 sau trim, thiếu/rỗng thành null; ADMIN bắt buộc reason không trắng 1–500. Kiểm auth, scope và body trước replay; Order đã CANCELLED trả 200 giữ cancelledAt/reason, không đòi token khớp CANCELLED hoặc hoàn kho lại.

Nếu chưa CANCELLED: lock Order → kiểm source=expectedStatus và UNPAID → CAS sang CANCELLED, cancelledAt/reason → lock Artworks theo ID → hoàn lượng từ **OrderItem đã lưu** → commit. Source/payment sai 409; lỗi hoàn kho hoặc tràn Int rollback cả status và mọi item. Chỉ transaction thắng CAS được hoàn tồn.

Cancel-vs-confirm cùng PENDING chỉ một action thắng; confirm thắng thì cancel token PENDING cũ 409. ARTISAN/ADMIN muốn hủy CONFIRMED phải tải lại và gửi ý định mới. ADMIN phải kiểm tra thực tế; riêng SHIPPING phải xác minh thu hồi/hàng có thể hoàn tồn trước khi gọi, chưa xác minh thì chưa tăng kho. MVP chưa xác minh carrier tự động.

Đơn mới `expiresAt=createdAt+24h` theo server UTC; worker dự kiến mỗi phút chỉ hủy PENDING+UNPAID có deadline đã đến, dùng cùng CAS/hoàn kho và kiểm lại sau lock. PENDING UNPAID hết hạn confirm 409 dù worker chậm; PENDING PAID không auto-hủy và không bị mốc UNPAID chặn confirm. Có thể dùng SKIP LOCKED từng đơn, tránh giữ nhiều Order rồi khóa artwork tùy ý.

CONFIRMED BANK_TRANSFER còn UNPAID sau **48 giờ từ confirmedAt** chỉ đưa vào đối soát thủ công, không tự hủy; không dùng updatedAt/createdAt và không đổi expiresAt thành mốc 48h. Legacy thiếu deadline/confirmedAt/key/fingerprint không tự suy/backfill hoặc auto-expire; phí cũ giữ 0 và total lịch sử giữ nguyên, phí đơn mới 30000.

### Thanh toán thủ công

```mermaid
flowchart LR
  U[UNPAID] -->|BANK ở CONFIRMED sau đối soát| P[PAID và paidAt]
  U -->|COD ở DELIVERED sau thực thu| P
  P -->|Request lặp hợp lệ| P
```

Payment body `{receivedAmount,reference?}`: amount là chuỗi tiền không âm đúng hai số lẻ, khớp total snapshot **gồm phí**; sai 400. Reference nếu có 1–160 sau trim, không trắng; BANK bắt buộc reference và kiểm tiền thực ngoài hệ thống, COD optional. Không nhận paymentStatus/paymentMethod/paidAt/actor từ body.

Sau lock Order và kiểm owner/body/amount/reference: CANCELLED/REFUNDED 409; PAID replay hợp lệ 200 giữ paidAt, không áp lại source CONFIRMED/DELIVERED hoặc tạo receipt mới. Fresh UNPAID→PAID chỉ BANK ở CONFIRMED hoặc COD ở DELIVERED, CAS ghi paidAt server cùng transaction, không thay order status/kho. Payment-vs-cancel cùng Order lock, không được vừa PAID vừa hoàn kho.

Receipt log bền vững ngoài 16 bảng gồm actor/order/method/amount/reference/time/correlation. Chuẩn bị durable intent trước mutation, đối soát outcome qua Order/paidAt sau commit/crash; không gọi remote logger trong DB transaction và không coi intent là tiền đã thu. Tiền đến sau CANCELLED cần ADMIN xử lý thủ công; không có webhook, hoàn tiền/đổi trả tự động hoặc endpoint ghi REFUNDED trong MVP.

## 7. Kỷ luật transaction chung

| Aggregate/writer | Thứ tự khóa bắt buộc |
|---|---|
| RFQ và con | RFQ → bids ID tăng dần → allocations ID tăng dần. |
| Checkout mới | Order unique chưa commit → Workshop → Artworks ID tăng dần. |
| Status/payment/cancel/expiry Order cũ | Order → Artworks ID tăng dần nếu hoàn kho. |
| Sửa giá/cờ bán/tồn, review xưởng | Workshop → Artwork nếu cần cả hai; tồn dùng tăng/giảm nguyên tử, không ghi đè số đã đọc cũ. |

Đích dùng Prisma interactive transaction PostgreSQL 16, isolation ReadCommitted khai báo rõ, timeout/maxWait hữu hạn. `SELECT FOR UPDATE` bind tham số, không nối input client thành SQL; đọc trước transaction chỉ để định tuyến/hiển thị, phải đọc lại điều kiện quyết định dưới lock. CHECK/unique/FK bảo vệ thêm nhưng không thay quyền, tổng tiền/phân bổ và workflow.

Retry **tối đa ba lần thực thi toàn transaction** cho deadlock/serialization nhận diện được (`40P01`, `40001`, `P2034` theo adapter), rollback trước retry, backoff+jitter ngoài lock. Hết lần trả 503; không retry tự động 400/401/403/404/409 nghiệp vụ hoặc thay version/source mới. Không tiếp tục dùng transaction client PostgreSQL đã abort; unique buyer/key dùng nhánh replay riêng, không xử mọi P2002 như replay.

Không gọi Cloudinary/email/QR/HTTP thanh toán hoặc vận chuyển trong transaction; không trộn RFQ và checkout vào một transaction. Upload/cleanup dùng transaction DB ngắn và compensation/manifest bền vững ngoài 16 bảng; khi commit chưa rõ phải đọc DB đối soát trước dọn object. Luồng ảnh và tiêu chí kiểm thử tập trung tại [security](security.md).

## 8. Quyết định thiết kế

| Quyết định giữ lại | Lý do |
|---|---|
| BUYER owner accept kèm phân bổ; BQL đọc/đổi status theo quyền đã khai báo. | Mô tả đề bài có bước BQL điều phối; repo đã chọn BUYER trong controller/DTO/TODO. Giữ quyết định D1/D6, không biến review tài liệu thành thay đổi actor nghiệp vụ. |
| Một xưởng/Order; OrderAllocation thuộc RFQ, không thay OrderItem. | Đơn có một bên xác nhận/thu tiền; phần việc sản xuất khác với hàng có sẵn và tồn bán trực tiếp. |
| 16 bảng, giữ enum/generator/default/FK nền; policy ở service. | Tránh phá tương thích; enum/CHECK không biểu diễn đủ quyền, transition và invariant nhiều bản ghi. Chi tiết tại database. |
| Giữ kho khi tạo PENDING, atomic rollback; hủy CAS và hoàn một lần. | Tránh bán vượt tồn, đơn dở dang và tăng kho lặp khi request/worker cạnh tranh. |
| Idempotency scope buyer + canonical SHA-256; replay giữ snapshot. | Mất response/retry không tạo đơn hoặc trừ kho hai lần; thay giá hiện tại không phá ý định đã commit. |
| Phí mới 30.000, timeout PENDING UNPAID 24h; BANK 48h từ confirmedAt chỉ đối soát. | Giá/đồng hồ server ổn định; thanh toán chưa có ngân hàng tự động nên không tự hủy đơn đã xác nhận theo hạn chuyển khoản. |
| ARTISAN owner ghi thực thu; PAID/REFUNDED không hủy thường. | Không tin người mua tự khai thanh toán, không hoàn tồn cho hàng đã trả tiền; shipping cancellation cần kiểm tra hàng thực. |
| RFQ aggregate lock+CAS, tiến độ chỉ đi tới và đồng bộ con. | Chặn edit-vs-send, withdraw-vs-accept và tổng allocations sai; status cha không tách khỏi phần việc. |
| Proof/RFQ private qua backend gate; queue/receipt ngoài schema. | Cờ visibility không bảo vệ URL storage; cần thu hồi ở request kế tiếp và đối soát side effect bền vững mà không thêm bảng thứ 17. |
| Giữ ranh giới source/501/planned; hoãn cổng thanh toán, carrier, thuế/khuyến mãi và đổi trả tự động. | Tài liệu mô tả hợp đồng có thể triển khai, không nhận schema hoặc sơ đồ là bằng chứng runtime đã hoàn tất. |
