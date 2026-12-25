# Nghiệp vụ D1 và thiết kế hai luồng mua đến D6

**Ngày chốt hồ sơ:** 05/12/2026. **Baseline:** commit `983dfa94b6a997739891508fd32f842c762ca921`, nhánh làm việc `Huyen/db-design`. Khi ZIP khác repo, D1 sử dụng nghiệp vụ, enum và quyền trong repo.

**Rà soát source ngày 09/12/2026:** đối chiếu commit `02e202d` và [ràng buộc số sau review](NUMERIC_CONSTRAINTS.md). Các quyết định D6 bên dưới giữ nguyên; kết quả D7 ngày 05/12 là bằng chứng lịch sử, tách khỏi thay đổi source sau đó và kiểm thử runtime còn thiếu.

Đọc cùng [chỉ mục tài liệu](../README.md), [ma trận RBAC và IDOR](../security/RBAC.md), [kịch bản kiểm tra](../security/SECURITY_CHECKLIST.md), [thiết kế DB](DB_DESIGN.md), [quyết định D6](D6_DECISIONS.md) và [tiến độ tuần 1](WEEK1_TASKS.md). Tài liệu phân biệt hành vi của commit baseline với thiết kế đích D6. [Bằng chứng kỹ thuật D6–D7](VALIDATION_D6_D7.md) và [hồ sơ D7 chuẩn bị review](FREEZE_D7.md) ghi riêng kiểm tra, giới hạn và xác nhận thực tế; không coi hồ sơ là chữ ký duyệt của nhóm.

## 1. Phạm vi nghiệp vụ

vCraft là triển lãm số cho làng tranh dân gian Đông Hồ: hồ sơ xưởng, tác phẩm, bản đồ, nhật ký lô sản xuất, truy xuất QR, tin cộng đồng và điều phối đơn sỉ qua RFQ/bid/allocation.

| Mốc | Phạm vi và mức thực thi |
|---|---|
| **D1 / commit `983dfa9`** | Schema có **14 model**; chưa có `orders`, `order_items`, tồn kho bán hàng hoặc thanh toán trực tiếp. `displayPrice` là giá trưng bày; `order_allocations` là phần việc sản xuất từ bid của RFQ. Quyền và hành vi tại các mục 2–7 giữ nguyên baseline này. |
| **D2–D5 / thiết kế mở rộng** | [Schema tại `backend/prisma/schema.prisma`](../../backend/prisma/schema.prisma) và [ERD 16 bảng](ERD-v1.drawio) là đích thiết kế: giữ 14 model/enum/nghiệp vụ cũ, thêm `Order`, `OrderItem`, `Artwork.saleEnabled` và `Artwork.stockQuantity`, cùng các quan hệ mới. Không đặt schema thứ hai tại `apps/api`. |
| **D6 / hợp đồng đích** | Giữ 16 model/21 FK; Order có 22 scalar field, OrderItem có 6. Chốt phí 30000, giữ kho khi tạo PENDING, idempotency, hạn PENDING 24 giờ, hạn chuyển khoản 24 giờ từ xác nhận cộng grace 48 giờ cho xưởng ghi nhận tiền, quyền hủy/thanh toán, upload private và RFQ aggregate CAS. API v0.4 có 12 operation Orders planned; inventory D1 có 57 operation. |
| **Sau D7 / source đến 09/12** | Migration thứ tư ngày 07/12 bổ sung CHECK số lượng, tồn và tiền; không thêm bảng hoặc module Orders. Storage hỗ trợ local hoặc Cloudinary theo cấu hình; Cloudinary hiện vẫn cấp URL public, chưa có private gate D6. Các mục D1 bên dưới giữ phạm vi baseline; chi tiết thay đổi mới nằm ở mục 8–10. |
| **Triển khai API/UI** | Có schema/ERD không đồng nghĩa DB đã migrate hoặc API Orders đã tồn tại. Backend chưa có OrdersModule/controller/service và checkout frontend hiện tại vẫn là mô phỏng. Ba bước RFQ send/bid/accept vẫn trả 501. |

Thiết kế 16 bảng gồm 21 khóa ngoại. Khóa ngoại và enum hiện có được giữ; quan hệ mới của đơn trực tiếp dùng `Restrict` để giữ lịch sử mua hàng. Các trường ID UUID, generator, kiểu timestamp và nullability của phần cũ theo repo; không thay bằng cấu hình ZIP gây thay đổi hành vi D1. `ProductionBatch.publicVisible` vẫn mặc định **true**. Tại D7 ngày 05/12, Prisma CLI **7.10.1 format/validate Pass**; **3 migration SQL của snapshot D7** đã chạy thành công trên **PGlite 0.3.14 in-memory**, thu được 16 bảng/21 FK/22 field Order. Đây là kiểm tra SQL cô lập, **chưa áp DB dự án**, chưa chạy API hoặc chứng minh transaction nghiệp vụ; xem [bằng chứng](PRISMA_SETUP.md#6-kết-quả-kiểm-tra-source-ngày-05122026). Migration CHECK sau D7 và bằng chứng regression được ghi riêng trong [NUMERIC_CONSTRAINTS](NUMERIC_CONSTRAINTS.md).

## 2. Ba vai trò

| Vai trò | Nhiệm vụ | Phạm vi tài nguyên |
|---|---|---|
| `BUYER` | Xem triển lãm; tạo và sửa RFQ nháp; mời xưởng, nhận/chọn bid và phân bổ số lượng; theo dõi RFQ. | RFQ do mình tạo; bid và allocation liên quan theo các endpoint được cấp quyền. Ba bước gửi RFQ, nộp bid và accept/phân bổ còn trả 501. |
| `ARTISAN` | Tạo hồ sơ xưởng; quản lý tác phẩm, lô, công đoạn và ảnh; xem lời mời; chào/rút bid; cập nhật tiến độ phần việc. | Tối đa một xưởng do mình sở hữu và tài nguyên con của xưởng. Quyền đọc RFQ dựa trên lời mời. |
| `ADMIN` | Cấp tài khoản, quản lý trạng thái user, duyệt xưởng, quản lý tin; xem RFQ theo ID và đổi các trạng thái được phép. | Quyền được khai báo tại controller/service. Không mặc định kế thừa API dành riêng cho BUYER hoặc ARTISAN. |

Khách chưa đăng nhập là ngữ cảnh **Public**, không phải role thứ tư trong DB. Quyền ẩn/hiện nút ở frontend hỗ trợ UX; backend thực hiện kiểm tra JWT, role và ownership.

Nguồn: [AppModule và global guards](../../backend/src/app.module.ts), [UserRole trong schema](../../backend/prisma/schema.prisma), [ma trận endpoint](../security/RBAC.md).

## 3. Tài khoản và xưởng

### 3.1. Đăng ký và cấp tài khoản

1. Public tự đăng ký `BUYER` hoặc `ARTISAN`; không được tự chọn `ADMIN`.
2. BUYER mới có `status=ACTIVE`; ARTISAN mới có `status=PENDING`.
3. ADMIN được cấp tài khoản với các role hợp lệ trong `CreateUserDto`, kể cả ADMIN. Tài khoản được cấp có `status=ACTIVE`, mật khẩu tạm được hash và `mustChangePassword=true`. Admin mẫu ban đầu được tạo trong seed.
4. Trạng thái user giữ nguyên `PENDING`, `ACTIVE`, `LOCKED`. Login/refresh chặn LOCKED, cho phép PENDING.
5. JWT hiện chứa ID/email/role; strategy không đọc lại trạng thái user trên mỗi request. Khóa user không lập tức thu hồi access token đã cấp. Cờ `mustChangePassword` chưa có luồng bắt buộc đổi mật khẩu.

Nguồn: [RegisterDto](../../backend/src/modules/auth/dto/register.dto.ts), [AuthService](../../backend/src/modules/auth/auth.service.ts), [UsersService](../../backend/src/modules/users/users.service.ts), [JwtStrategy](../../backend/src/modules/auth/strategies/jwt.strategy.ts), [seed](../../backend/prisma/seed.ts).

### 3.2. Sở hữu và duyệt xưởng

Một nghệ nhân có thể chưa có xưởng hoặc sở hữu **tối đa một xưởng**. `Workshop.ownerId` là unique; tạo xưởng lần hai trả 409. Owner lấy từ JWT, không do client tự gán. Xưởng mới có `approvalStatus=PENDING`.

| Thao tác | Actor | Kết quả theo repo |
|---|---|---|
| Tạo/sửa hồ sơ và ảnh xưởng của mình | ARTISAN | Tìm xưởng bằng ownerId từ JWT; không chọn xưởng khác bằng body. |
| Duyệt `APPROVED` | ADMIN | Ghi approvalStatus, approvedById, approvedAt và đặt chủ xưởng `ACTIVE` trong transaction, kể cả nếu trước đó LOCKED. |
| Từ chối `REJECTED` | ADMIN | Ghi kết quả review và người/thời gian review; không tự khóa hoặc đổi trạng thái user. |

Repo chưa giới hạn review chỉ cho xưởng PENDING; sửa hồ sơ không tự đưa xưởng về PENDING. Helper sở hữu chưa yêu cầu xưởng APPROVED hoặc user ACTIVE. Vì vậy ARTISAN PENDING đăng nhập được và có thể quản lý tác phẩm/lô khi đã có xưởng; không ghi chính sách chặn các thao tác này như một guard đã tồn tại.

Nguồn: [WorkshopsController](../../backend/src/modules/workshops/workshops.controller.ts), [WorkshopsService](../../backend/src/modules/workshops/workshops.service.ts), [ReviewWorkshopDto](../../backend/src/modules/workshops/dto/workshops.dto.ts).

## 4. Triển lãm và tin cộng đồng

Luồng sử dụng: nghệ nhân tạo hồ sơ/tác phẩm → ADMIN review xưởng → khách xem triển lãm, bản đồ và tin. Điều kiện công khai đang được áp dụng cụ thể như sau:

| Nội dung | Điều kiện đọc hiện tại |
|---|---|
| Danh sách/chi tiết xưởng | Xưởng APPROVED; chi tiết chỉ lấy tác phẩm PUBLISHED. |
| Ghim bản đồ | Xưởng APPROVED và có cả latitude/longitude; visitingEnabled dùng để hiển thị tình trạng đón khách. |
| Danh sách tác phẩm | PUBLISHED và thuộc xưởng APPROVED. |
| Chi tiết tác phẩm theo slug | Chỉ kiểm PUBLISHED; chưa kiểm thêm xưởng APPROVED như list. |
| Tin công khai | isPublished=true; ADMIN quản lý cả nháp và bài đã đăng, không bị giới hạn theo tác giả. |

Tác phẩm có `DRAFT`, `PUBLISHED`, `ARCHIVED`, mặc định DRAFT. Nghệ nhân chỉ sửa/xóa tác phẩm và ảnh thuộc xưởng mình; ADMIN không có override ở các API ARTISAN này.

Nguồn: [WorkshopsService](../../backend/src/modules/workshops/workshops.service.ts), [ArtworksService](../../backend/src/modules/artworks/artworks.service.ts), [NewsController](../../backend/src/modules/news/news.controller.ts), [NewsService](../../backend/src/modules/news/news.service.ts).

## 5. Lô sản xuất và truy xuất QR

1. ARTISAN tạo lô từ tác phẩm của xưởng mình; nhập quantity và tùy chọn batchCode. Server có thể sinh mã dạng `DH-YYYYMMDD-XXXX`.
2. Lô mặc định PLANNED, còn có IN_PROGRESS và COMPLETED. `publicVisible` mặc định **true**. Công đoạn gồm WOODBLOCK_CARVING, PAPER_COATING, COLOR_PREPARATION, PRINTING, DRYING, FINISHING, OTHER.
3. Nghệ nhân quản lý công đoạn/ảnh sau khi kiểm tra chuỗi owner → artwork → batch → step. Step ID phải thuộc đúng batch trong URL.
4. Nghệ nhân lấy QR PNG của lô mình; QR trỏ tới `{FRONTEND_URL}/trace/{batchCode}`. Sản phẩm cùng lô dùng chung QR.
5. Public đọc `GET /api/public/trace/:batchCode` khi lô `publicVisible=true`, xưởng `APPROVED` và artwork `PUBLISHED` hoặc `ARCHIVED` sau khi đã từng `PUBLISHED`; không đủ điều kiện trả 404. `firstPublishedAt` được ghi khi tạo/cập nhật artwork sang `PUBLISHED`.

Migration backfill `firstPublishedAt` cho artwork đang `PUBLISHED`; artwork đã `ARCHIVED` trước migration không thể xác định lịch sử từ dữ liệu hiện có và mặc định không được truy xuất cho tới khi được publish lại. Trace không yêu cầu lô COMPLETED. Step không có cờ public riêng. URL ảnh tĩnh đã biết không tự mất quyền truy cập khi ẩn batch.

Nguồn: [ProductionBatchesController](../../backend/src/modules/production-batches/production-batches.controller.ts), [ProductionBatchesService](../../backend/src/modules/production-batches/production-batches.service.ts), [QrService](../../backend/src/modules/production-batches/qr.service.ts), [static assets](../../backend/src/main.ts).

## 6. RFQ, chào giá và phân bổ: giữ nghiệp vụ repo

```text
DRAFT → SENT → BIDDING → ACCEPTED → IN_PRODUCTION → DELIVERED
```

Hủy sang CANCELLED được từ DRAFT, SENT, BIDDING, ACCEPTED. Không hủy khi đã IN_PRODUCTION hoặc DELIVERED. Actor và trạng thái theo repo:

| Chuyển trạng thái / route API | Actor và guard/ownership | Action và version | Response và mức thực thi |
|---|---|---|---|
| Tạo `DRAFT`: `POST /api/rfqs` | BUYER; buyerId lấy từ JWT. | Tạo RFQ với quantity nguyên ≥1, mẫu artworkId tùy chọn; DB mặc định status DRAFT và version 0. | **Đã cài đặt**: 201, trả entity RFQ trực tiếp. |
| Sửa `DRAFT`: `PATCH /api/rfqs/:id` | BUYER chủ RFQ qua `requireOwnRfq`; foreign owner/không có → 404. | Chỉ sửa khi còn DRAFT; không đổi status/buyerId/version bằng DTO. Update nháp hiện không dùng optimistic lock. | **Đã cài đặt**: 200 entity RFQ; ngoài DRAFT → 409. |
| `DRAFT → SENT`: `POST /api/rfqs/:id/send` | Route chỉ BUYER. **Đích D6**: kiểm tra chủ RFQ, DRAFT, xưởng APPROVED/phù hợp. | Body hiện có `{version, workshopIds?}`. Tạo invitations và transition cùng transaction; version client phải còn khớp. | **Hiện trả 501**; owner/invitations/state chưa được service kiểm tra. D6 chốt planned 201 entity RFQ SENT/version mới; chưa phải runtime hoặc xác nhận nhóm. |
| `SENT → BIDDING`: `POST /api/rfqs/:rfqId/bids` | Route chỉ ARTISAN. **Đích D6**: xưởng của JWT được mời, RFQ SENT hoặc BIDDING. | Body có unitPrice, offeredQuantity, leadDays, message?; **không thêm version client**. Khóa RFQ, dùng version server; mỗi xưởng tối đa một bid/RFQ. Mọi bid hợp lệ tăng version một lần, kể cả bid tiếp giữ BIDDING. | **Hiện trả 501**; chưa tạo bid hoặc kiểm owner/invitation. D6 chốt planned 201 entity Bid; client tải lại RFQ/version. |
| `BIDDING → ACCEPTED`: `POST /api/rfqs/:rfqId/accept` | Route chỉ BUYER. **Đích D6**: chủ RFQ; các bid thuộc RFQ và SUBMITTED. | Body `{version, items:[{bidId, allocatedQuantity}]}`. BUYER chọn **một hoặc nhiều bid và chia số lượng trong cùng thao tác**; mỗi allocatedQuantity ≤ offeredQuantity, tổng = rfq.quantity; chọn/từ chối bids và tạo allocations trong transaction. | **Hiện trả 501**; owner, tổng lượng, bid và tạo allocation chưa thực thi. Không có bước ADMIN POST allocations riêng. D6 chốt planned 201 entity RFQ, lấy allocations bằng GET hiện có. |
| `ACCEPTED → IN_PRODUCTION`: `PATCH /api/rfqs/:id/status` | BUYER chủ RFQ hoặc ADMIN; không có RFQ → 404, buyer khác owner → 403. | Body `{version, status:"IN_PRODUCTION"}`; compare-and-set theo ID, status nguồn và version; tăng version 1. | **Đã cài đặt**: 200 entity RFQ trực tiếp; transition/version sai → 409. Đồng bộ allocations còn TODO. |
| `IN_PRODUCTION → DELIVERED`: cùng route status | BUYER chủ RFQ hoặc ADMIN, cùng kiểm tra quyền. | Body `{version, status:"DELIVERED"}`; compare-and-set, tăng version và ghi deliveredAt. | **Đã cài đặt**: 200 entity RFQ; transition/version sai → 409. Chưa bắt buộc mọi allocation COMPLETED. |
| `DRAFT/SENT/BIDDING/ACCEPTED → CANCELLED`: cùng route status | BUYER chủ RFQ hoặc ADMIN, cùng kiểm tra quyền. | Body `{version, status:"CANCELLED"}`; không hủy từ IN_PRODUCTION/DELIVERED. | **Đã cài đặt**: 200 entity RFQ; transition/version sai → 409. Không diễn giải là đã có hoàn kho đơn trực tiếp. |
| Tiến độ allocation: `PATCH /api/allocations/:id/status` | ARTISAN; allocation → bid.workshopId phải là xưởng của JWT; sai owner/không có → 404. | Body `{status:"IN_PRODUCTION"}` hoặc `{status:"COMPLETED"}`; hiện không nhận version, chưa kiểm tra trạng thái nguồn. | **Đã cài đặt**: 200 entity allocation; chưa tự chuyển RFQ khi mọi phần việc hoàn tất. |

**Quyền xem:** BUYER chủ RFQ và ADMIN đọc được chi tiết RFQ; ARTISAN cần có xưởng được mời. Response detail cho artisan bỏ danh sách invitations. Route list bid của RFQ chỉ dành cho BUYER chủ RFQ, không mở cho ADMIN. Artisan xem/rút bid của xưởng mình; chỉ bid SUBMITTED được rút.

Route đọc allocations kiểm quyền xem RFQ rồi trả mọi allocation của RFQ. ARTISAN được mời hiện cũng nhận cả phần xưởng khác; đây là giới hạn phạm vi response cần được review riêng. ADMIN không được gọi accept thay BUYER và không có bước POST allocations riêng trong baseline.

**Quy tắc dự kiến trong TODO:** xưởng được mời phải phù hợp/APPROVED; bid thuộc đúng RFQ và SUBMITTED; allocatedQuantity không vượt offeredQuantity, tổng bằng rfq.quantity; cập nhật bid và tạo allocation trong transaction. Ba service 501 chưa thực hiện các quy tắc này. Chỉ JWT/role/UUID/DTO được kiểm trước handler; 501 không chứng minh đã kiểm owner. Request không hợp lệ có thể trả 400, thiếu JWT 401, sai role 403 trước khi tới 501.

`version` là khóa lạc quan cho thao tác đổi trạng thái RFQ; helper tăng version sau lần đổi thành công. Khi nhận 409 do stale version, client cần tải lại rồi cho người dùng quyết định thử lại. Không tự thêm field version vào CreateBidDto hoặc UpdateAllocationStatusDto vì baseline chưa nhận chúng. [VersionedDto và target status](../../backend/src/modules/rfqs/dto/rfqs.dto.ts), [CreateBidDto](../../backend/src/modules/bids/dto/bids.dto.ts) và [AcceptBidsDto](../../backend/src/modules/allocations/dto/allocations.dto.ts) là nguồn cho payload hiện có.

Giữ enum bid SUBMITTED/ACCEPTED/REJECTED/WITHDRAWN; allocation ASSIGNED/IN_PRODUCTION/COMPLETED/CANCELLED, mặc định ASSIGNED. Có giá trị enum không đồng nghĩa có API cho phép ghi giá trị đó. API đổi status RFQ chỉ nhận IN_PRODUCTION/DELIVERED/CANCELLED; không cho ADMIN dùng route đó để đặt ACCEPTED.

**Phần triển khai D6 đã chốt:** mọi mutation RFQ dùng cùng thứ tự khóa RFQ → bids → allocations và tăng Rfq.version đúng một lần. PATCH DRAFT sẽ bổ sung version client bắt buộc; send/accept/status giữ version client hiện có, stale trả 409. Submit/withdraw/progress giữ payload không có version client, đọc version sau khi khóa. Withdraw chỉ khi RFQ SENT/BIDDING và bid SUBMITTED; accept không nhận bid WITHDRAWN. RFQ→IN_PRODUCTION đưa allocation ASSIGNED sang IN_PRODUCTION; tiến độ chỉ được ghi khi RFQ IN_PRODUCTION, cấm lùi/nhảy/đổi terminal. RFQ→DELIVERED cần mọi allocation COMPLETED; hủy theo đồ thị D1 đồng bộ phần việc chưa kết thúc sang CANCELLED. Không tự ghi RFQ DELIVERED khi xưởng hoàn tất. Chi tiết ở [TRANSACTION_LOCKING](TRANSACTION_LOCKING.md); các guard này chưa được cài đầy đủ trong runtime baseline.

Nguồn: [RfqsController](../../backend/src/modules/rfqs/rfqs.controller.ts), [RfqsService](../../backend/src/modules/rfqs/rfqs.service.ts), [RFQ state machine](../../backend/src/modules/rfqs/rfq-state-machine.ts), [BidsController](../../backend/src/modules/bids/bids.controller.ts), [BidsService](../../backend/src/modules/bids/bids.service.ts), [AllocationsController](../../backend/src/modules/allocations/allocations.controller.ts), [AllocationsService](../../backend/src/modules/allocations/allocations.service.ts), [allocation DTO](../../backend/src/modules/allocations/dto/allocations.dto.ts).

## 7. Quyết định xử lý xung đột ZIP trong D1

| Chủ đề | Quyết định theo repo |
|---|---|
| Đăng ký BUYER-only trong ZIP | Cho phép BUYER và ARTISAN tự đăng ký; ARTISAN PENDING, không tự đăng ký ADMIN. |
| ADMIN phân bổ sau khi BUYER chọn bid | BUYER accept kèm phân bổ; quyền ADMIN chỉ theo các endpoint hiện có. |
| Quyền ADMIN chung chung hoặc được ủy quyền | Không có override ngầm; ghi đúng role và ownership của từng route. |
| Hai luồng mua và 16 bảng | D1 ghi lại 14 model ở commit baseline. D2–D5 thiết kế mở rộng thêm Order/OrderItem và field bán hàng; không gọi đó là API/UI đã triển khai. |
| Tên enum khác trong ZIP | Giữ LOCKED, PLANNED, PAPER_COATING, SENT/BIDDING/ACCEPTED, Bid.ACCEPTED, Allocation.ASSIGNED và CANCELLED của repo. |
| Batch mặc định private | Theo repo: publicVisible=true; công khai qua cờ batch và các giới hạn đã ghi ở mục 5. |
| Cookie HttpOnly trong checklist ZIP | Theo cơ chế token JSON/Bearer hiện có; không mô tả cookie là tính năng đã triển khai. |
| apps/api và /api/v1 | Dùng backend và prefix /api; route giao diện không thay thế API route. |

Thiết kế đến D6 giữ generator, UUID, timestamp, nullability, enum và FK phần cũ; thêm mua trực tiếp và các field policy Order. Đặc tả [upload](../api/UPLOAD_SPEC.md), [locking](TRANSACTION_LOCKING.md) và [quyết định D6](D6_DECISIONS.md) đã có. Ba migration của snapshot D7 đã được thử trên PGlite in-memory, **chưa áp DB dự án**. Hồ sơ D7 là bản chuẩn bị review, không xác nhận runtime hoặc phê duyệt thay nhóm.

## 8. Luồng mua trực tiếp D6: đã chốt thiết kế, API còn planned

Đơn trực tiếp là đơn mua các tác phẩm đang bán của **một xưởng**; không cần tạo RFQ, bid hoặc allocation. Giỏ nhiều xưởng phải tách đơn theo xưởng. `OrderItem` lưu quantity, unitPrice và lineTotal theo giá đã chốt; `Order` lưu người mua, xưởng, thông tin nhận hàng, tổng tiền, trạng thái đơn và trạng thái thanh toán.

| Phần thiết kế D6 | Quy tắc đã chốt; chưa phải kiểm soát runtime |
|---|---|
| `Artwork.saleEnabled`, `Artwork.stockQuantity` | Cho biết tranh được mở bán và lượng có thể bán; không suy từ displayPrice rằng mọi tranh đều mua được. Giá/tồn hiển thị chỉ để tham khảo. Backend phải quyết định lại tại checkout. |
| `Order` / `orders` | 22 scalar field; mỗi đơn thuộc một BUYER và một workshop; paymentMethod COD/BANK_TRANSFER. Thêm shippingFee, expiresAt, idempotencyKey, requestFingerprint, confirmedAt, paidAt, cancelledAt, cancelReason. API không echo hai field key/fingerprint nội bộ. |
| `OrderItem` / `order_items` | 6 scalar field; mỗi đơn ít nhất một item theo service; FK không tự đảm bảo điều này. Giá snapshot unitPrice/lineTotal; unique(orderId, artworkId), reject artworkId trùng 400. |
| Điều kiện mua | Server phải kiểm BUYER, tranh PUBLISHED, saleEnabled, displayPrice >0, đủ stockQuantity, xưởng APPROVED và mọi item cùng xưởng. Không tự gán ADMIN quyền đặt mua hoặc quyền sửa tranh dành cho ARTISAN. |
| Giá, phí và tồn kho | Server tính Decimal, snapshot shippingFee=30000 và totalAmount=sum(lineTotal)+shippingFee; trừ tồn khi tạo PENDING cùng transaction Order/Items. Khóa artwork theo thứ tự ID, kiểm điều kiện bán/tồn lại dưới lock; không giảm thêm khi confirm/process/ship/deliver. Một item lỗi rollback toàn đơn/kho. |
| Idempotency | Header `Idempotency-Key` bắt buộc, regex `^[A-Za-z0-9._:-]{1,128}$`, unique theo buyer. Fresh 201; cùng key/canonical payload 200 cùng Order, giữ giá/phí và không trừ lại; payload khác 409. Fingerprint SHA-256 do server tính; timeout sau commit retry key cũ. |
| Đơn treo | expiresAt ban đầu=createdAt+24 giờ để xưởng xác nhận PENDING. Khi xưởng xác nhận BANK_TRANSFER, expiresAt=confirmedAt+24 giờ cho buyer thanh toán; ARTISAN có grace 48 giờ sau hạn này để ghi nhận tiền đã đối chiếu. Job tự hủy PENDING+UNPAID khi hạn đầu tới, hoặc CONFIRMED+BANK_TRANSFER+UNPAID khi hết grace; cả hai đều CAS và restock một lần. Legacy thiếu mốc không tự suy deadline. |
| Thanh toán | ARTISAN chủ xưởng xác nhận thủ công qua payment; BANK_TRANSFER chỉ UNPAID→PAID khi CONFIRMED sau kiểm tiền thực tế, reference bắt buộc. COD chỉ ghi PAID khi DELIVERED. Ghi paidAt atomic; không có webhook/hoàn tiền tự động. |

```text
PENDING → CONFIRMED → PROCESSING → SHIPPING → DELIVERED
   └──→ CANCELLED (BUYER/ARTISAN/ADMIN, UNPAID)
CONFIRMED → CANCELLED (ARTISAN/ADMIN, UNPAID)
PROCESSING/SHIPPING → CANCELLED (ADMIN, UNPAID)
```

Đây là **đồ thị đích OrderStatus D6**, tách biệt state machine RFQ. Actor cancel phải gửi `{expectedStatus,reason?}`; reason tối đa 500 ký tự sau trim, ADMIN bắt buộc reason không trắng. ExpectedStatus ngoài tập actor/body sai →400; DB khác token còn hợp lệ →409. Không tự nâng request PENDING thành hủy CONFIRMED.

ADMIN phải kiểm tra thực tế trước khi hủy; riêng `SHIPPING` phải xác minh khả năng thu hồi hàng và hoàn tồn trước khi gọi action. Khi chưa xác minh thì chưa thực hiện hủy/hoàn kho. MVP không tự kiểm carrier và không bổ sung field xác nhận vào cancel DTO.

| Transition/action đích | Actor và điều kiện thiết kế | Side effect/đầu ra cần có | Mức thực thi |
|---|---|---|---|
| Tạo `PENDING` | BUYER; item hợp lệ, cùng xưởng, giá/tồn kiểm tại server, key bắt buộc | Order + Items + giữ kho atomically; server cấp mã, phí/tổng/deadline/fingerprint; 201 mới hoặc 200 replay | **Planned**; chưa có route/service Orders |
| `PENDING → CONFIRMED` | ARTISAN chủ xưởng; UNPAID phải còn hạn expiresAt | CAS PENDING, ghi confirmedAt; 200, không giảm kho thêm | **Planned** |
| `CONFIRMED → PROCESSING` | ARTISAN chủ xưởng; BANK_TRANSFER phải PAID, COD có thể UNPAID | CAS nguồn CONFIRMED; 200 | **Planned** |
| `PROCESSING → SHIPPING` | ARTISAN chủ xưởng | CAS nguồn PROCESSING; 200; tracking/carrier ngoài MVP | **Planned** |
| `SHIPPING → DELIVERED` | ARTISAN chủ xưởng | CAS nguồn SHIPPING; 200; không tự ghi COD PAID | **Planned** |
| Actor cancel | BUYER PENDING; ARTISAN PENDING/CONFIRMED; ADMIN PENDING/CONFIRMED/PROCESSING/SHIPPING; tất cả UNPAID | CAS expectedStatus + payment; ghi cancelledAt/cancelReason, hoàn kho đúng một lần; 200. CANCELLED replay sau auth/owner/body hợp lệ trả 200, giữ mốc/reason, không restock lần hai | **Planned** |
| Job hết hạn | Chỉ PENDING/UNPAID, expiresAt không null và đã đến | Cùng CAS/hoàn kho; nhiều worker không hoàn hai lần | **Planned**, không có endpoint client giả worker |
| Xác nhận PAID | ARTISAN owner; `{receivedAmount,reference?}`, amount khớp total gồm phí; BANK CONFIRMED cần reference, COD DELIVERED | CAS UNPAID→PAID + paidAt; 200, giữ stock/status. PAID replay sau kiểm body/owner trả 200 giữ paidAt, kể cả BANK đã đi tiếp; amount/reference sai 400, state conflict 409 | **Planned** |

`PaymentStatus` giữ UNPAID/PAID/REFUNDED; `OrderStatus` giữ PENDING/CONFIRMED/PROCESSING/SHIPPING/DELIVERED/CANCELLED. PAID/REFUNDED không được hủy hoặc job tự hoàn kho; DELIVERED không có nhánh hủy. Tiền đến sau CANCELLED cần đối soát thủ công; không ghi PAID tiếp. Receipt log bền vững ngoài 16 bảng, không coi reference là xác minh ngân hàng tự động. Thuế/khuyến mãi, tracking/carrier, đổi trả và hoàn tiền tự động ngoài MVP. Policy đã chốt nhưng backend chưa triển khai state/payment guard này.

Source hiện tại đã có [migration CHECK ngày 07/12](../../backend/prisma/migrations/20261207000100_numeric_constraints/migration.sql): tồn không âm, số lượng dương và tiền không âm/không NaN. Giá 0 vẫn được DB chấp nhận để tương thích dữ liệu cũ; checkout mới phải kiểm displayPrice >0, tổng đúng và giữ kho nguyên tử tại service. FK OrderItem→Artwork dùng Restrict; [xóa tranh](../../backend/src/modules/artworks/artworks.service.ts) hiện chuyển lỗi FK P2003 thành 409 và chỉ dọn ảnh sau khi xóa DB thành công. Tranh đã có lịch sử mua nên chuyển ARCHIVED thay vì xóa.

Frontend hiện tại tại [CartDrawer](../../frontend/src/components/common/CartDrawer.tsx) vẫn tự sinh mã ngẫu nhiên và hiện thành công tại client, chưa gọi POST tạo Order, chưa tách giỏ theo xưởng hoặc lấy tổng tiền từ server. UI còn tính phí 35.000 VND và miễn phí từ 1.000.000 VND; đây là khoảng cách triển khai cần TV1 đồng bộ về phí snapshot **30.000 VND** đã chốt. Luồng đó không được dùng làm bằng chứng đơn đã ghi vào DB. Tạo RFQ từ giỏ là nhánh riêng, chỉ tạo nháp RFQ và không giữ kho mua trực tiếp.

## 9. API v0.4 và bảo mật D6: sẵn sàng review thiết kế

[API_CONTRACT.md v0.4](../api/API_CONTRACT.md) và [OpenAPI Orders 3.0.3 v0.4.0](../api/openapi-orders.yaml) theo schema 16 bảng/21 FK/22 field Order. Hồ sơ kỹ thuật được chuẩn bị để **TV1 Frontend và TV3 Backend review**, chưa có chữ ký duyệt hoặc API Freeze của nhóm.

| Nội dung đã cập nhật | Trạng thái và phần review còn lại |
|---|---|
| Prefix và inventory | `/api`; inventory D1 có 57 operation, slug detail, `/artworks/mine`, `/rfqs/invited`, `/public/trace/:batchCode`; route UI được phân biệt. Không hứa bbox/filter chưa có. |
| RFQ actor/payload | BUYER accept kèm version/items và phân bổ trong cùng thao tác; ba handler hiện vẫn 501. Đích D6 bổ sung version cho PATCH DRAFT và CAS trên toàn aggregate; submit/withdraw/progress không thêm version client. |
| Response/error | Entity trực tiếp, list phân trang `{items,meta}`, array ở list không phân trang; không wrapper data. Phân biệt Nest error với Prisma code/meta; OpenAPI đề xuất mapping lỗi Orders riêng, không đổi runtime hiện hành. |
| Direct Orders | **12 operation planned**: create, buyer list, detail, buyer cancel, artisan list, bốn action confirm/process/ship/deliver, artisan cancel, admin cancel và payment. ADMIN có detail rõ ràng để xem trước hủy, không có quyền list/create/payment hoặc override API khác. Chưa có controller nên route hiện 404, không 501. |
| Payload/giá/tồn | Strict whitelist; giá/total/owner do server; một xưởng; shippingFee=30000, snapshot Decimal; giữ kho khi PENDING; idempotency/replay, cancellation CAS/restock một lần và mốc 24/48 giờ theo mục 8. |
| Upload/private read | [UPLOAD_SPEC](../api/UPLOAD_SPEC.md): images 5 MiB/file, 5 file/request; tổng workshop10/artwork10/step6/RFQ1; mỗi chiều 400–6000, ≤20 MP; MIME thực+decode, WebP. Proof/RFQ Cloudinary private và backend proxy kiểm quyền, không lộ URL provider. Source hiện chọn local/static hoặc Cloudinary URL public qua cấu hình; vẫn tối đa 10 file/request, mặc định 10 MiB/file, chưa có private gate D6. |
| G1–G5 / quyền | Tuần 2 sửa user role/status hiện tại, mustChangePassword ở FE/BE, publish APPROVED+ACTIVE, public list/detail/trace thống nhất; allocation artisan scope đúng xưởng; private proof có gate. Giữ mã G1–G6 và acceptance trong RBAC/checklist, không nhận đã sửa runtime. |

Proof private chỉ artisan owner hoặc ADMIN; người khác/anonymous đọc khi batch.publicVisible && artwork PUBLISHED && workshop APPROVED. BUYER có allocation không tự được quyền vì chưa có quan hệ allocation↔batch. RFQ reference luôn cần JWT owner buyer/admin/invited artisan, không public; POST owner DRAFT có version. Cả hai proxy dùng private,no-store và xét quyền trước 200/304. G2 thêm planned `/api/auth/change-password`; me/logout/refresh/change-password là allowlist khi phải đổi mật khẩu. Các route mới này tách khỏi 57 operation hiện hành.

TV1/TV3 review hợp đồng và bằng chứng trong [hồ sơ D7](FREEZE_D7.md); TV2 duy trì schema/migration/tài liệu. Kết quả kỹ thuật theo [VALIDATION_D6_D7](VALIDATION_D6_D7.md), không dùng file spec để xác nhận controller, transaction hoặc API test đã tồn tại.

## 10. Bàn giao và giới hạn nghiệm thu

Đầu ra D1 giữ ma trận 57 operation và 64 case baseline. Snapshot D6/D7 có 45 case đích; [checklist hiện tại](../security/SECURITY_CHECKLIST.md) bổ sung thành **47 case D6 và 5 case hậu review**, tất cả **Chưa chạy**. Thiết kế giữ schema 16 bảng/21 FK/22 scalar Order, policy hai luồng mua, API v0.4/12 Orders planned và đặc tả upload/locking. ERD đã được export 7 trang bằng draw.io 32.7.4; bằng chứng kiểm nguồn/render cuối cùng xem [VALIDATION_D6_D7](VALIDATION_D6_D7.md), không suy việc export thành phê duyệt bố cục hoặc chữ ký nhóm.

Tại snapshot D7 ngày 05/12, Prisma CLI 7.10.1 format/validate **Pass**; **3 migration SQL đã chạy trên PGlite 0.3.14 in-memory**, cho 16 bảng/21 FK/22 field Order. Sau đó repo thêm migration thứ tư và regression ràng buộc số; [NUMERIC_CONSTRAINTS](NUMERIC_CONSTRAINTS.md) ghi 39/39 ca đạt ngày 07/12. Các kết quả này **chưa xác nhận áp DB dự án hoặc API/IDOR/checkout/concurrency**. [FREEZE_D7](FREEZE_D7.md) giữ bản ghi bàn giao ngày 05/12 và phần xác nhận nhóm tại thời điểm đó; rà soát source này không tự ký duyệt thay nhóm.
