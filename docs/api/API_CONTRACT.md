# API Contract v0.4 — thiết kế D6

**Rà soát/cập nhật 09/12/2026.** API hiện hành dùng prefix **`/api`**, Swagger ở `/api/docs`. Nguồn hành vi hiện tại là controller/DTO/service trong `backend/src`; [RBAC](../security/RBAC.md) và hồ sơ D7 giữ baseline D1 commit `983dfa9`/snapshot 05/12 để đối chiếu lịch sử. [Schema chuẩn](../../backend/prisma/schema.prisma) giữ 16 model/21 FK; Order mở rộng thành 22 scalar ở D6. Có schema/migration source không đồng nghĩa DB đã migrate hoặc API Orders đã được triển khai.

Tài liệu phân biệt **hiện hành**, **TODO 501** và **planned**. Các lựa chọn D6 đã được ghi thành thiết kế theo [hướng dẫn được chia sẻ](https://chatgpt.com/share/6b13a773-43ac-83ec-ab95-e93cda025f71), [UPLOAD_SPEC](UPLOAD_SPEC.md), [TRANSACTION_LOCKING](../database/TRANSACTION_LOCKING.md) và [D6_DECISIONS](../database/D6_DECISIONS.md); chưa thay bằng xác nhận TV1/TV3, API Freeze nhóm hoặc bằng chứng runtime. [OpenAPI Orders 3.0.3 v0.4.0](openapi-orders.yaml) mô tả **12 operation planned**, không phải danh sách route đã chạy. Inventory hiện hành bên dưới có 58 operation sau khi bổ sung quản lý kho tranh.

## 1. Quy ước chung và response hiện hành

- JSON dùng camelCase; ID là UUID, ngoại trừ slug/batchCode. Timestamp là ISO 8601; requiredDate lưu kiểu DATE. Decimal ở response là chuỗi; không buộc serializer hiện hành giữ đúng hai số lẻ (`"250000"` hoặc `"250000.00"`). Định dạng hai số lẻ cho Orders bên dưới là đích D6.
- Bearer access JWT: `Authorization: Bearer <accessToken>`. Public không cần JWT. ADMIN chỉ có quyền được khai báo, không kế thừa route BUYER/ARTISAN. JWT hiện chưa kiểm tra trạng thái user trong DB ở mỗi request; không mô tả ACTIVE như bảo đảm toàn cục.
- Entity trả trực tiếp, **không có wrapper `data`**. List phân trang dùng `{items,meta:{page,limit,total,totalPages}}`; page mặc định 1, nguyên ≥1; limit mặc định 12, nguyên 1–100; totalPages tối thiểu 1 kể cả danh sách rỗng. List không phân trang vẫn là array: artwork mine, map, batches, bids và allocations. Chỉ endpoint thực sự dùng DTO/service phân trang mới nhận page/limit.
- POST mặc định thành công 201; login/refresh override 200; GET/PATCH 200; logout và DELETE thành công 204 không body; QR trả PNG. Ba handler TODO bên dưới chưa có success response runtime.
- ValidationPipe hiện dùng whitelist + forbidNonWhitelisted + transform: field ngoài DTO trả 400. Không thêm buyerId/workshopId/ownerId vào body để tự cấp quyền. Guard → validate → ownership/workflow; request sai có thể bị chặn trước khi đến handler 501.

Ví dụ list phân trang:

```json
{"items":[],"meta":{"page":1,"limit":12,"total":0,"totalPages":1}}
```

| HTTP | Ý nghĩa hiện hành |
|---|---|
| 400 | UUID/query/body không hợp lệ hoặc field ngoài DTO; Prisma P2003 mặc định là tham chiếu không tồn tại, trừ trường hợp xóa tranh có đơn hàng bên dưới. |
| 401 | Thiếu/sai/hết hạn access JWT; login hoặc refresh không hợp lệ. |
| 403 | Sai role; một số route RFQ trả 403 khi không có quyền đọc/đổi trạng thái. |
| 404 | Không có tài nguyên hoặc owner lookup không khớp; Prisma P2025. Không đổi mọi owner failure thành 403. |
| 409 | Trùng dữ liệu, workflow không cho phép, version RFQ cũ hoặc xóa tranh đã có trong đơn hàng; Prisma P2002. |
| 413 | File upload vượt giới hạn `MAX_UPLOAD_MB` hiện hành; không có nghĩa parser đã áp giới hạn 5 MiB của D6. |
| 500 | Lỗi DB chưa được map hoặc lỗi bất ngờ; không coi mọi vi phạm CHECK là 400/409. |
| 501 | Chỉ ba handler RFQ send, bid submit, accept đang ném NotImplementedException. |

Nest HTTP error thường có `{statusCode,message,error}`; message là string hoặc string[] từ validation. PrismaExceptionFilter trả `{statusCode,message,code,meta}` (meta tùy Prisma), không cùng schema Nest. Chưa có error envelope chuẩn hóa cho toàn API. Ví dụ: `{"statusCode":409,"message":"Yêu cầu báo giá vừa được cập nhật bởi người khác, vui lòng tải lại","error":"Conflict"}`. Không hứa thứ tự/chuỗi thông báo lỗi ổn định.

[Migration ràng buộc số 07/12](../database/NUMERIC_CONSTRAINTS.md) thêm CHECK cho tồn không âm, lượng dương và giá/tiền không âm, không `NaN`; giá bán trực tiếp >0 và tổng tiền đúng vẫn cần service. DTO hiện hành thường chặn số không hợp lệ bằng 400 trước DB, nhưng filter chỉ map P2002/P2003/P2025: lỗi CHECK lọt đến DB chưa có mã HTTP nghiệp vụ riêng. Không áp các optional machine code của Orders planned cho response hiện hành.

## 2. Inventory 58 operation hiện hành

Các path dưới đây đều tương đối với **`/api`**. “Owner” là kiểm tra service theo JWT, chi tiết ngoại lệ/visibility trong [ma trận D1](../security/RBAC.md). **Đã có logic không có nghĩa đã chạy test**. Các operation không ghi 501 có handler logic hiện hành. Phần quản lý giá/kho bổ sung một operation inventory so với baseline 57; [ARTWORK_SALES](ARTWORK_SALES.md) mô tả thay đổi này, không thay snapshot Freeze D7.

| Method | Path | Quyền/phạm vi | Response hoặc lưu ý |
|---|---|---|---|
| GET | `/health` | Public | Health check |
| POST | `/auth/register` | Public | User; chỉ BUYER/ARTISAN, ARTISAN mới PENDING |
| POST | `/auth/login` | Public | Tokens + user; LOCKED bị chặn |
| POST | `/auth/refresh` | Public; refreshToken body | Tokens mới |
| POST | `/auth/logout` | Public; refreshToken body | 204 |
| GET | `/auth/me` | JWT, mọi role | User không passwordHash |
| GET | `/admin/users` | ADMIN | Phân trang; role/status/q |
| POST | `/admin/users` | ADMIN | User; mật khẩu tạm |
| PATCH | `/admin/users/:id/status` | ADMIN | User; UserStatus |
| GET | `/workshops` | Public | Phân trang; APPROVED, visiting/q; không có bbox |
| GET | `/workshops/map` | Public | Array xưởng APPROVED có tọa độ |
| GET | `/workshops/me` | ARTISAN | Xưởng mình; chưa có service trả null, hình thức HTTP cần kiểm chứng |
| POST | `/workshops/me` | ARTISAN | Xưởng; tối đa một xưởng/owner |
| PATCH | `/workshops/me` | ARTISAN owner | Xưởng |
| POST | `/workshops/me/images` | ARTISAN owner | Entity xưởng kèm images; multipart images |
| DELETE | `/workshops/me/images/:imageId` | ARTISAN owner; ảnh thuộc xưởng | 204 |
| GET | `/workshops/:slug` | Public | Xưởng APPROVED + tranh PUBLISHED |
| GET | `/admin/workshops` | ADMIN | Phân trang; approvalStatus/q |
| PATCH | `/admin/workshops/:id/review` | ADMIN | Xưởng; APPROVED hoặc REJECTED |
| GET | `/artworks` | Public | Phân trang; PUBLISHED + xưởng APPROVED; workshopId/theme/q/ids |
| GET | `/artworks/mine` | ARTISAN owner | Array tranh mọi status của xưởng mình |
| GET | `/artworks/:idOrSlug` | Public | UUID hoặc slug; tranh PUBLISHED + xưởng APPROVED; gồm giá, cờ bán, tồn và workshop.approvalStatus |
| POST | `/artworks` | ARTISAN owner | Tranh; workshop từ JWT |
| PATCH | `/artworks/:id` | ARTISAN owner | Tranh; sửa giá/cờ bán dưới khóa, không đổi workshopId hoặc ghi tồn tuyệt đối |
| PATCH | `/artworks/:id/inventory` | ARTISAN owner | Body delta nguyên khác 0; cộng/trừ kho nguyên tử, chặn âm/tràn Int bằng 409 |
| DELETE | `/artworks/:id` | ARTISAN owner | 204 khi chưa có đơn hàng, dọn ảnh sau khi xóa bản ghi thành công; 409 khi FK OrderItem chặn xóa, giữ ảnh và hướng dẫn chuyển status sang ARCHIVED |
| POST | `/artworks/:id/images` | ARTISAN owner | Array ảnh; multipart images |
| DELETE | `/artworks/:id/images/:imageId` | ARTISAN owner; ảnh thuộc tranh | 204 |
| GET | `/batches` | ARTISAN owner | Array lô thuộc tranh của xưởng mình |
| POST | `/batches` | ARTISAN owner của artworkId | Lô |
| GET | `/batches/:id` | ARTISAN owner | Lô |
| PATCH | `/batches/:id` | ARTISAN owner | Lô; chưa có state machine batch |
| GET | `/batches/:id/qr` | ARTISAN owner | PNG; QR trỏ UI /trace/:batchCode |
| POST | `/batches/:id/steps` | ARTISAN owner | Công đoạn |
| PATCH | `/batches/:id/steps/:stepId` | ARTISAN owner; step thuộc batch | Công đoạn |
| DELETE | `/batches/:id/steps/:stepId` | ARTISAN owner; step thuộc batch | 204; cleanup còn TODO |
| POST | `/batches/:id/steps/:stepId/images` | ARTISAN owner; step thuộc batch | Array ảnh; multipart images |
| GET | `/public/trace/:batchCode` | Public | Lô publicVisible; hiện không kiểm artwork/xưởng/user status |
| POST | `/rfqs` | BUYER | Entity RFQ DRAFT, version 0 |
| GET | `/rfqs/mine` | BUYER owner | Phân trang; status; q kế thừa DTO nhưng service chưa lọc |
| GET | `/rfqs/invited` | ARTISAN được mời | Phân trang; status; chỉ bid của xưởng mình |
| GET | `/rfqs/:id` | JWT: buyer owner / artisan invited / ADMIN | Entity detail; artisan không nhận invitations |
| PATCH | `/rfqs/:id` | BUYER owner; chỉ DRAFT | Entity RFQ |
| POST | `/rfqs/:id/send` | BUYER | TODO 501; owner chưa kiểm trong service |
| PATCH | `/rfqs/:id/status` | BUYER owner hoặc ADMIN | Entity RFQ; version/status check |
| POST | `/rfqs/:rfqId/bids` | ARTISAN | TODO 501; owner/invitation chưa kiểm trong service |
| GET | `/rfqs/:rfqId/bids` | Chỉ BUYER owner | Array bid + allocation; ADMIN không có quyền |
| GET | `/bids/mine` | ARTISAN owner | Array bid của xưởng mình |
| PATCH | `/bids/:id/withdraw` | ARTISAN owner; SUBMITTED | Entity bid WITHDRAWN |
| POST | `/rfqs/:rfqId/accept` | BUYER | TODO 501, chọn bid và phân bổ cùng thao tác |
| GET | `/rfqs/:rfqId/allocations` | JWT; quyền xem RFQ | Array mọi allocation; artisan invited hiện thấy cả xưởng khác |
| PATCH | `/allocations/:id/status` | ARTISAN owner | Entity allocation; chỉ IN_PRODUCTION/COMPLETED, chưa kiểm status nguồn |
| GET | `/news` | Public | Phân trang; chỉ isPublished |
| GET | `/news/:slug` | Public | Bài isPublished |
| GET | `/admin/news` | ADMIN | Phân trang; gồm nháp |
| POST | `/admin/news` | ADMIN | Bài; author từ JWT |
| PATCH | `/admin/news/:id` | ADMIN | Bài; không giới hạn theo tác giả |
| DELETE | `/admin/news/:id` | ADMIN | 204 |

`/artisan/artworks`, `/trace/:batchCode` là route UI, không thay API bằng các đường dẫn đó. Không có `/rfqs/invitations` hoặc `POST /rfqs/:id/allocations` trong backend.

### 2.1. DTO hiện hành ngoài RFQ/Orders

`?` dưới đây là field optional; PATCH dùng PartialType nhận các field create dưới dạng optional trừ khi ghi tập field riêng. Các bảng mô tả validator hiện có, không tự bổ sung trim, giới hạn hoặc điều kiện nghiệp vụ D6 vào runtime. Enum lấy từ [schema](../../backend/prisma/schema.prisma); UUID trong body/query vẫn phải hợp lệ.

| DTO/endpoint | Input hiện hành |
|---|---|
| Register | `email` email ≤255; `password` string 8–72; `fullName` string 2–160; `role` BUYER/ARTISAN. |
| Login | `email` email; `password` string; `deviceLabel?` string ≤160. |
| Refresh/logout | `refreshToken` string trong JSON body, không phải access JWT. |
| ADMIN create user | `email` email ≤255; `fullName` string 2–160; `role` UserRole; `temporaryPassword` string ≥8 (DTO hiện chưa có max72). |
| ADMIN user status/review workshop | Tương ứng `{status: UserStatus}` / `{approvalStatus: APPROVED\|REJECTED}`; không nhận actor ID. |
| Create/PATCH workshop | `name` string 2–200; `story?` string; `address?` string ≤400; `latitude?`/`longitude?` tọa độ hợp lệ; `visitingEnabled?` boolean; `visitingHours?` string ≤200. |
| Create/PATCH artwork | `title` string 2–240; `theme?`/`paperType?` string ≤120; `story?` string; `technique?` string ≤160; `displayPrice?` number 0–999999999999.99, tối đa 2 số lẻ hoặc null; `saleEnabled?` boolean; `status?` ArtworkStatus. Giá hiệu lực phải >0 khi bật bán; không nhận stockQuantity. |
| PATCH artwork inventory | Chỉ `{delta}` là number nguyên khác 0 trong khoảng -2147483647 đến 2147483647; không nhận tồn tuyệt đối. |
| Create batch | `artworkId` UUID; `quantity` integer ≥1; `batchCode?` string ≤50 khớp `^[A-Z0-9-]+$` (server sinh khi thiếu); `publicVisible?` boolean. |
| PATCH batch | Chỉ `quantity?` integer ≥1, `status?` BatchStatus, `publicVisible?` boolean; không nhận artworkId/batchCode. |
| Create/PATCH production step | `kind` StepKind; `title` string ≤200 (chưa có min length); `description?` string; `occurredAt` ngày hợp lệ; `sortOrder?` integer. Parent lấy từ route, không nhận batchId. |
| Create/PATCH news | `title` string 5–240; `body` string; `isPublished?` boolean. Author/slug do server cấp. |

List phân trang nhận page/limit/q từ DTO chung. Bộ lọc bổ sung: users `role,status`; workshops public `visiting` là chuỗi `true`/`false`, admin `approvalStatus`; artworks `workshopId,theme,ids`; RFQ `status`. Artwork `ids` nhận CSV hoặc query lặp, trim từng ID, tối đa 50 UUID; service lọc `id in ids` cùng public gate và q tìm title/theme/tên xưởng. Không có DTO phân trang cho các list array trong mục 1. News dùng page/limit/q; RFQ q được nhận nhưng hiện chưa lọc như inventory đã ghi.

Nguồn: [auth DTO](../../backend/src/modules/auth/dto/register.dto.ts), [users DTO](../../backend/src/modules/users/dto/users.dto.ts), [workshop DTO](../../backend/src/modules/workshops/dto/workshops.dto.ts), [artwork DTO](../../backend/src/modules/artworks/dto/artworks.dto.ts), [batch/step DTO](../../backend/src/modules/production-batches/dto/production-batches.dto.ts), [news DTO](../../backend/src/modules/news/dto/news.dto.ts). DTO chỉ kiểm cấu trúc; quyền owner và workflow vẫn nằm trong service.

### 2.2. Response hiện hành và dữ liệu nhạy cảm

User public có `id,email,fullName,role,status,mustChangePassword,createdAt,updatedAt`, không có passwordHash. Register/create user/me trả User public; login trả `{accessToken,refreshToken,user}`; refresh chỉ `{accessToken,refreshToken}`; logout 204. JWT là access token, refresh token là chuỗi ngẫu nhiên để rotation, không dùng hai loại thay nhau.

Workshop/artwork/batch/step/news hiện trả scalar entity theo schema và các relation `include/select` được nêu trong inventory; list phân trang bọc items/meta, list array giữ array. Ảnh hiện còn trả scalar `cloudinaryPublicId` và URL public ở một số include; không coi việc có provider Cloudinary là đã có DTO lọc key/private gate. Quy tắc chỉ trả gate URL cho proof/reference là **đích D6 tại mục 5**, cần triển khai serializer đồng bộ cho detail, trace, upload và list. Response tiền/nullable của Orders đã được chốt riêng tại mục 4.1.

## 3. RFQ: baseline và thiết kế D6

**Baseline DTO:** CreateRfqDto nhận title string 5–240, quantity integer ≥1; description?, artworkId? UUID, requiredDate? ngày hợp lệ, deliveryAddress? ≤400, referenceImageUrl? URL. Update nhận các trường này optional, chỉ khi DRAFT; hiện không nhận buyerId/status/version. `referenceImageUrl` hiện là input URL, chưa có upload route riêng.

| Operation | Body baseline | Hiện tại và đích D6 planned |
|---|---|---|
| Sửa DRAFT | Các field create optional, không có version | Hiện update theo id sau kiểm owner/status. D6 bắt buộc thêm `version` integer ≥0, loại `referenceImageUrl` khỏi input; khóa RFQ, CAS DRAFT/version và tăng version đúng một lần; 200 RFQ. Gửi version vào DTO baseline hiện vẫn bị 400. |
| Send | `{version,workshopIds?}`; version integer ≥0; workshopIds array UUID duy nhất | 501. Đích owner + DRAFT, xưởng phù hợp/APPROVED; một transaction tạo invitations + CAS DRAFT→SENT, version+1; planned 201 RFQ. |
| Submit bid | `{unitPrice,offeredQuantity,leadDays,message?}`; unitPrice number ≥0 tối đa 2 số lẻ; quantities/days integer ≥1 | 501. Không thêm version client. Đích artisan invited, SENT/BIDDING, unique xưởng/RFQ; khóa RFQ và tăng version kể cả bid tiếp khi status giữ BIDDING; planned 201 Bid. |
| Accept + allocation | `{version,items:[{bidId,allocatedQuantity}]}`; version ≥0; ít nhất một item; UUID/lượng integer ≥1 | 501. Đích BUYER owner, BIDDING; reject bidId lặp, bid khác RFQ/không SUBMITTED, lượng vượt offeredQuantity hoặc tổng khác rfq.quantity. Một transaction chọn bids ACCEPTED, các SUBMITTED còn lại REJECTED, giữ WITHDRAWN, tạo ASSIGNED và CAS RFQ→ACCEPTED/version+1; planned 201 RFQ. |
| Change status | `{version,status}`; target chỉ IN_PRODUCTION, DELIVERED hoặc CANCELLED | Hiện 200 RFQ, có CAS/version; RFQ thiếu→404, buyer không owner→403, transition/version sai→409. D6 thêm đồng bộ allocation trong cùng transaction. |
| Withdraw bid | Không body, không version client | Hiện owner + SUBMITTED rồi update theo id. D6 khóa RFQ trước bid, chỉ RFQ còn SENT/BIDDING và bid SUBMITTED; tăng RFQ version; 200 Bid. |
| Allocation progress | `{status}`; target IN_PRODUCTION hoặc COMPLETED, không version client | Hiện 200 allocation, chưa kiểm source. D6 khóa RFQ→bid→allocation, kiểm RFQ IN_PRODUCTION, chuỗi ASSIGNED→IN_PRODUCTION→COMPLETED, cấm lùi/nhảy/terminal; tăng RFQ version, không tự ghi RFQ DELIVERED. |

RFQ entity giữ id, buyerId, artworkId?, title, description?, quantity, requiredDate?, deliveryAddress?, referenceImageUrl?, status, version, sentAt?, acceptedAt?, deliveredAt?, createdAt, updatedAt; nullable theo schema, relation theo include. Ba handler 501 chưa có success response runtime. Theo D6, mỗi mutation aggregate thành công tăng version đúng một lần; submit/withdraw/progress dùng version server sau khi khóa, không yêu cầu version client mới. Stale version client→409, tải lại và để người dùng quyết định.

State giữ đúng repo: `DRAFT → SENT → BIDDING → ACCEPTED → IN_PRODUCTION → DELIVERED`; hủy từ DRAFT/SENT/BIDDING/ACCEPTED. Bid: SUBMITTED/ACCEPTED/REJECTED/WITHDRAWN. Allocation: ASSIGNED/IN_PRODUCTION/COMPLETED/CANCELLED. Đích D6: RFQ→IN_PRODUCTION đưa ASSIGNED sang IN_PRODUCTION; RFQ→DELIVERED chỉ khi mọi allocation COMPLETED; hủy RFQ đưa phần việc chưa kết thúc sang CANCELLED. BUYER owner accept kèm phân bổ; ADMIN không được accept hoặc tự đặt ACCEPTED qua route status. Xem [locking RFQ](../database/TRANSACTION_LOCKING.md#3-rfq-cas-trên-toàn-aggregate).

## 4. Direct Orders: 12 operation planned

Cả 12 operation dưới đây **chưa nằm trong 57 route hiện hành**. Backend chưa đăng ký Orders controller/module/service; đến route resolution trả 404, khác ba handler RFQ 501. [OpenAPI v0.4.0](openapi-orders.yaml) chốt hợp đồng D6 với `x-implementation-status: planned`, chưa xác nhận API đã chạy.

| Method | Path (prefix /api) | Quyền D6 | Điều kiện/response đích |
|---|---|---|---|
| POST | `/orders` | BUYER | Header Idempotency-Key bắt buộc; fresh 201 Order, replay cùng payload 200 |
| GET | `/orders/mine` | BUYER | Chỉ buyerId JWT; 200 phân trang |
| GET | `/orders/:id` | BUYER owner, ARTISAN owner xưởng hoặc ADMIN | 200 Order; ADMIN được cấp quyền đọc cụ thể ở D6; thiếu/ngoài owner scope→404 |
| POST | `/orders/:id/cancel` | BUYER owner | PENDING + UNPAID; body expectedStatus/reason; 200 Order |
| GET | `/artisan/orders` | ARTISAN owner xưởng | Chỉ workshop của JWT; 200 phân trang |
| POST | `/artisan/orders/:id/confirm` | ARTISAN owner xưởng | PENDING→CONFIRMED, ghi confirmedAt; UNPAID phải còn hạn; 200 |
| POST | `/artisan/orders/:id/process` | ARTISAN owner xưởng | CONFIRMED→PROCESSING; BANK_TRANSFER phải PAID; 200 |
| POST | `/artisan/orders/:id/ship` | ARTISAN owner xưởng | PROCESSING→SHIPPING; 200 |
| POST | `/artisan/orders/:id/deliver` | ARTISAN owner xưởng | SHIPPING→DELIVERED; không tự ghi PAID; 200 |
| POST | `/artisan/orders/:id/cancel` | ARTISAN owner xưởng | PENDING/CONFIRMED + UNPAID; body expectedStatus/reason; 200 |
| POST | `/admin/orders/:id/cancel` | ADMIN, route riêng | PENDING/CONFIRMED/PROCESSING/SHIPPING + UNPAID; reason bắt buộc; 200 |
| POST | `/artisan/orders/:id/payment` | ARTISAN owner xưởng | Xác nhận tiền thực nhận theo phương thức, amount=total; 200 Order |

ADMIN không kế thừa quyền create/list mine/list artisan/status/payment. Quyền đọc detail và route admin cancel là **quyền mới được khai báo rõ**, không phải override toàn API.

### 4.1. Checkout, giá và response

Ví dụ `POST /api/orders`, header `Idempotency-Key: checkout-20261205-001`:

```json
{
  "items": [{"artworkId": "550e8400-e29b-41d4-a716-446655440000", "quantity": 2}],
  "receiverName": "Nguyen Van A",
  "receiverPhone": "0900000000",
  "deliveryAddress": "Ha Noi, Viet Nam",
  "note": "Giao trong gio hanh chinh",
  "paymentMethod": "COD"
}
```

Items ít nhất một; quantity integer 1–2147483647; reject artworkId lặp, khác workshop hoặc field ngoài schema ở cả body/item bằng 400. Không nhận buyerId/workshopId/unitPrice/lineTotal/shippingFee/totalAmount/status/paymentStatus/expiresAt, idempotencyKey hoặc fingerprint từ body. receiverName 1–160, receiverPhone 1–30, deliveryAddress 1–400 sau trim, không chuỗi trắng; note optional string hoặc null, trim, thiếu/rỗng thành null; paymentMethod bắt buộc COD/BANK_TRANSFER. Server suy workshop; kiểm tranh PUBLISHED, saleEnabled, displayPrice>0, tồn đủ và xưởng APPROVED dưới lock. Tài nguyên thiếu→404, điều kiện bán/kho không còn hợp lệ→409.

Server dùng Decimal, lưu snapshot `unitPrice`, `lineTotal = quantity × unitPrice`, **`shippingFee = "30000.00"`**, **`totalAmount = sum(lineTotal) + shippingFee`**. Không thuế/khuyến mãi/phụ thu COD trong MVP. Mọi unit/line/fee/total phải vừa Decimal(14,2), overflow→400 và rollback. Với unitPrice 250000 và quantity 2, lineTotal=`"500000.00"`, total=`"530000.00"`. Tồn giảm đúng một lần khi tạo PENDING cùng transaction Order/OrderItem; confirm/process/ship/deliver không giảm thêm.

Order có **22 scalar trong DB**, response DTO chỉ trả **20 scalar + items**: id, orderCode, buyerId, workshopId, receiverName, receiverPhone, deliveryAddress, note, shippingFee, totalAmount, status, paymentMethod, paymentStatus, expiresAt, confirmedAt, paidAt, cancelledAt, cancelReason, createdAt, updatedAt. **Không echo `idempotencyKey` hoặc `requestFingerprint`**, kể cả detail ADMIN/list/replay/error. Item gồm id, orderId, artworkId, quantity, unitPrice, lineTotal. Tiền là chuỗi đúng hai số lẻ; nullable field vẫn có key với null. OrderCode do server cấp, unique, ≤40.

Order mới bắt buộc service cấp expiresAt và key/fingerprint dù schema nullable để giữ legacy. Migration D6 giữ shippingFee=0 cho đơn legacy và không sửa total lịch sử, rồi đặt default 30000 cho đơn mới. Nullable expiresAt/confirmedAt/paidAt/cancelledAt/cancelReason thể hiện dấu vết chưa có hoặc dữ liệu cũ; không tự bịa timestamp/fingerprint cho legacy.

List nhận page=1, limit=12 (max100), status? theo OrderStatus; sort createdAt desc rồi id desc; `{items,meta}` với DTO Order nói trên. Không nhận buyerId/workshopId filter client. Sai role→403, thiếu xưởng own/ngoài scope→404; ADMIN chỉ có detail, không có endpoint list admin trong MVP.

### 4.2. Idempotency, CAS và lỗi kỹ thuật

`Idempotency-Key` bắt buộc ở create, regex **`^[A-Za-z0-9._:-]{1,128}$`**, phân biệt hoa/thường, không trim; thiếu/sai→400. Unique `(buyerId,idempotencyKey)` được lưu DB. SHA-256 lowercase hex 64 của canonical payload theo [TRANSACTION_LOCKING mục 5](../database/TRANSACTION_LOCKING.md#5-idempotency-tạo-đơn): trim chuỗi nhận hàng/note, UUID lowercase, reject item lặp rồi sort artworkId, normalize note thiếu/null/rỗng thành null, field order cố định. Không hash giá/phí/JWT/key hoặc field server sinh.

| Trường hợp | Kết quả D6 |
|---|---|
| Buyer/key mới | 201 một Order + items, trừ kho một lần |
| Cùng buyer/key, canonical payload giống | 200 Order cũ với trạng thái hiện tại; giữ snapshot, kể cả đơn đã CANCELLED; không trừ kho lại |
| Cùng buyer/key, payload khác | 409, optional code `IDEMPOTENCY_CONFLICT`; không thay đơn/kho |
| Create song song cùng buyer/key | Unique DB cho một order; transaction thua rollback rồi đọc ngoài transaction lỗi để trả 200 hoặc 409 |
| Key giống nhưng buyer khác | Scope độc lập; vẫn kiểm kho |

Mọi action order dùng row lock/CAS theo source, payment và thời gian cần thiết; Order **không có field version**. Khi payload/source/payment sai, không tự retry bằng trạng thái mới. Deadlock/serialization retry toàn transaction tối đa 3 lần như locking spec; hết retry trả 503. Conflict nghiệp vụ 409 có optional machine code `IDEMPOTENCY_CONFLICT`, `ORDER_STATE_CONFLICT`, `OUT_OF_STOCK`; không công khai Prisma meta/stack. Mất response checkout sau commit được giải quyết bằng cùng key, không tạo key mới tự động.

### 4.3. Status, hủy và hoàn kho

Luồng chính `PENDING → CONFIRMED → PROCESSING → SHIPPING → DELIVERED`. Confirm/process/ship/deliver không nhận body; source cố định theo action. Confirm ghi confirmedAt và chỉ nhận PENDING UNPAID khi chưa tới expiresAt; PENDING PAID không bị deadline dành cho UNPAID chặn. Process BANK_TRANSFER cần PAID; COD có thể còn UNPAID. Ship/deliver không tự cập nhật paymentStatus. Chưa có tracking/carrier/evidence API trong schema này.

Cancel bắt buộc JSON **`{expectedStatus, reason?}`**; reason sau trim tối đa 500, rỗng thành null. BUYER chỉ expectedStatus=PENDING; ARTISAN PENDING/CONFIRMED; ADMIN PENDING/CONFIRMED/PROCESSING/SHIPPING và **reason bắt buộc, không chuỗi trắng**. ExpectedStatus ngoài tập actor→400. Source hiện hành khác token→409; không tự nâng PENDING thành CONFIRMED để hủy. Khi chưa CANCELLED, chỉ UNPAID được hủy; PAID/REFUNDED hoặc DELIVERED→409, kể cả ADMIN.

ADMIN phải kiểm tra thực tế trước khi gọi hủy; riêng `SHIPPING` phải xác minh khả năng thu hồi hàng và hoàn tồn, chưa xác minh thì chưa thực hiện action. Đây là điều kiện vận hành theo D6, không phải kiểm tra carrier tự động hoặc field bổ sung trong DTO; API không thể suy ra hàng đã thu hồi chỉ từ `expectedStatus` và reason.

Transaction thắng CAS sang CANCELLED ghi cancelledAt/cancelReason và tăng tồn từ lượng OrderItem đã lưu, đúng một lần. Lỗi hoàn một item rollback cả status và mọi phần kho. Actor đã được xác thực, đúng scope và body hợp lệ gọi lại một đơn **đã CANCELLED nhận 200** Order hiện tại, giữ timestamps/reason và không hoàn kho lần nữa; nhánh replay không đòi expectedStatus khớp CANCELLED. Quyền/body vẫn phải được kiểm trước replay. Cancel-vs-confirm: chỉ một action tiêu thụ source PENDING; confirm thắng thì cancel cũ 409, artisan/admin muốn hủy CONFIRMED phải tải lại rồi gửi request mới hợp lệ.

### 4.4. Xác nhận thanh toán thủ công

POST `/api/artisan/orders/:id/payment` body **`{receivedAmount, reference?}`**. receivedAmount là Money string đúng hai số lẻ và phải bằng totalAmount snapshot **bao gồm shippingFee**; không khớp amount→400. Reference nếu có phải 1–160 sau trim, không chuỗi trắng. Không nhận paymentStatus/paidAt/paymentMethod/actor từ body. Actor phải ARTISAN owner xưởng; BUYER/ADMIN không dùng route này.

- BANK_TRANSFER: chỉ ghi UNPAID→PAID khi order CONFIRMED; reference bắt buộc và artisan đã đối chiếu tiền thực vào tài khoản. Reference client gửi không chứng minh ngân hàng đã xác nhận; MVP không có webhook/xác minh ngân hàng tự động.
- COD: chỉ ghi UNPAID→PAID sau DELIVERED khi artisan đã xác nhận thực nhận tiền; reference optional.
- Kiểm auth/owner, body, amount=total và reference bắt buộc trước replay. Đã PAID trả 200, giữ paidAt, không tạo receipt/side effect lần nữa; không yêu cầu source CONFIRMED/DELIVERED còn giữ nguyên cho replay (BANK đã đi tiếp vẫn trả lại được). CANCELLED hoặc REFUNDED→409. Sai amount hoặc thiếu BANK reference→400; source/payment state conflict→409.

Trong lock Order, CAS UNPAID→PAID và ghi paidAt theo server UTC; không thay stock hoặc order status. Ghi receipt log có cấu trúc và bền vững ngoài 16 bảng: actor/order/method/amount/reference/time/correlation, không lộ thông tin nhạy cảm qua API. Khóa/đối soát bảo đảm receipt hợp lệ và không nhân đôi khi replay/crash. Không ghi PAID tiếp cho CANCELLED; tiền đến muộn chuyển ADMIN đối soát thủ công. REFUNDED là enum cho quy trình tương lai, **không có endpoint hoàn tiền tự động** trong hợp đồng này.

### 4.5. Đơn treo và field bán hàng

Đơn mới có `expiresAt = createdAt + 24 giờ` từ server UTC. Worker chỉ hủy **PENDING + UNPAID + expiresAt đã tới hạn**, dùng cùng CAS/hoàn kho; không có endpoint client giả worker. PENDING PAID không auto-expire. CONFIRMED BANK_TRANSFER còn UNPAID quá 48 giờ từ confirmedAt đưa vào đối soát/nhắc thủ công, không tự hủy; giữ expiresAt cũ làm dấu vết. Legacy null deadline/mốc không tự suy thời gian hoặc auto-expire.

Artwork.saleEnabled đã được bổ sung vào DTO create/update; stockQuantity chỉ được điều chỉnh bằng PATCH inventory với delta, không nhận ở body create/update thông thường. Service quản lý giá/kho dùng transaction và khóa Workshop → Artwork; xem [ARTWORK_SALES](ARTWORK_SALES.md). Nút mua trực tiếp kiểm tra PUBLISHED, saleEnabled, displayPrice>0, stockQuantity>0 và xưởng APPROVED. Checkout Orders vẫn phải triển khai và kiểm tra lại các điều kiện dưới lock.

## 5. Upload, private read và đổi mật khẩu planned

[UPLOAD_SPEC](UPLOAD_SPEC.md) là hợp đồng chi tiết: backend validate rồi Cloudinary, images multipart, 5 MiB/file, 1–5 file/request, tổng workshop10/artwork10/step6; RFQ đúng một file/tổng một. MIME thực JPEG/PNG/WebP, magic+decode, mỗi chiều sau xoay 400–6000 và ≤20 MP; ba WebP 320/800/1600 quality80. Source hiện tại vẫn 10 file × mặc định 10 MiB; StorageModule đã chọn local hoặc Cloudinary theo cấu hình, nhưng cả hai còn trả URL public. `/uploads/*` vẫn public/cache30d kể cả khi chọn Cloudinary; private delivery/gate/queue D6 chưa có. MIME header ngoài allowlist hiện trả 400; các mã upload đích bên dưới chưa phải cam kết runtime.

| Operation ngoài Orders | Quyền/đích D6 | Response/lỗi đích |
|---|---|---|
| POST `/api/rfqs/:id/reference-image` **planned** | BUYER owner DRAFT; multipart `images` đúng 1 và text version integer≥0; CAS RFQ+version, thay reference nguyên tử | 201 RFQ; stale/state409, ngoài owner404; input referenceImageUrl trực tiếp bị loại khi triển khai |
| GET `/api/rfqs/:id/reference-image` **planned** | JWT BUYER owner/ADMIN/artisan có invitation; query ref UUID phải khớp ảnh hiện hành, variant thumb/medium/large | 200 image/webp; không JWT401, ngoài scope/stale ref404; luôn private |
| GET `/api/proof-images/:imageId` **planned** | Anonymous chỉ khi batch.publicVisible + artwork.PUBLISHED + workshop.APPROVED; ARTISAN owner/ADMIN được đọc private rõ ràng | 200 image/webp; private ngoài scope404; gửi JWT sai/hết hạn401 dù ảnh public; buyer có allocation chưa đủ quyền private |
| POST `/api/auth/change-password` **planned** | JWT người đang đăng nhập, body `{currentPassword,newPassword}`; kiểm mật khẩu hiện tại, newPassword dài 8–72 | 200 tokens + user không passwordHash; cập nhật hash, mustChangePassword=false, thu hồi mọi refresh session cũ rồi cấp phiên mới |

Change-password chưa có controller/DTO/runtime; payload sai/field lạ→400, thiếu/sai/hết hạn JWT hoặc currentPassword sai→401. Không nhận userId/role/passwordHash từ client. Thu hồi refresh không tự chứng minh access JWT cũ bị vô hiệu ngay; baseline strategy chưa đọc status/session DB mỗi request.

Proof/RFQ lưu Cloudinary authenticated/private và backend proxy byte, không redirect/echo publicId/signed URL/provider URL lâu dài. JSON chỉ chứa gate URL, RFQ canonical `referenceImageUrl` có ref UUID server; không SSRF/fetch URL client. GET proxy `Cache-Control: private, no-store`, nosniff, MIME WebP; public trace cũng phải đủ ba gate và chỉ trả proof gate URLs. Visibility mới tác động request tiếp theo, không thu hồi byte đã tải. Upload error: 400 body/version/missing images; 413 bytes/count; 415 actual MIME/format; 422 decode/dimension/pixel; 409 quota/state/version; 429 budget; 502 storage. Các route ARTISAN upload hiện hành vẫn không cho ADMIN upload thay chủ.

## 6. Trạng thái bàn giao D6–D7

Đã chốt ở mức thiết kế: upload/private delivery, CAS RFQ, atomic stock/snapshots, Idempotency-Key, phí 30000, expiry24h, đối soát48h, actor/source cancel, payment thủ công và schema Order tương ứng. [D6_DECISIONS](../database/D6_DECISIONS.md) ghi quyết định và giới hạn; đây không còn là chỗ trống “chờ D6 chốt chính sách”.

TV1/TV3 vẫn phải review contract, triển khai ở nhánh tính năng, kiểm API/RBAC/IDOR/rollback/concurrency trên PostgreSQL và migration/Cloudinary/queue thật. Ghi riêng kết quả source, DB/runtime, xác nhận nhóm và Freeze trong [WEEK1_TASKS](../database/WEEK1_TASKS.md); tài liệu này không ký duyệt hoặc xác nhận các bước đó đã xong.
