# RBAC và quyền sở hữu tài nguyên

Tài liệu D1 được đối chiếu tĩnh với nhánh `Huyen/db-design`, commit `983dfa9`, ngày **05/12/2026**. Nguồn quyết định là controller, guard, DTO và service trong repo; tài liệu thiết kế khác phải theo hành vi này khi có xung đột. Đây không phải kết quả chạy kiểm thử hay xác nhận các khoảng trống bảo mật đã được sửa.

Đọc cùng [luồng nghiệp vụ](../database/WORKFLOW.md) và [checklist bảo mật](SECURITY_CHECKLIST.md). Phạm vi gồm 9 module `auth`, `users`, `workshops`, `artworks`, `production-batches`, `rfqs`, `bids`, `allocations`, `news`, cùng health check. Baseline chưa có module mua trực tiếp `orders`; không đưa quyền hoặc endpoint Orders từ thiết kế ZIP vào ma trận hiện hành.

## 1. Cách đọc quyền trong repo

- **Public**: không cần access JWT; cả khách chưa đăng nhập và người dùng thuộc mọi vai trò đều gọi được. Đây là thuộc tính của route, không phải giá trị của `UserRole`.
- **JWT / mọi vai trò**: cần access JWT hợp lệ; không có `@Roles` nên `BUYER`, `ARTISAN`, `ADMIN` đều qua lớp vai trò, sau đó service có thể giới hạn tài nguyên.
- **BUYER / ARTISAN / ADMIN**: chỉ đúng vai trò được khai báo. **ADMIN không tự động kế thừa quyền BUYER hoặc ARTISAN**, kể cả khi biết ID tài nguyên.
- **Đã cài đặt**: handler có logic trong baseline, không có nghĩa đã qua kiểm thử runtime hoặc không còn khoảng trống. **501**: handler hiện ném `NotImplementedException`; quyền sở hữu và workflow trong TODO chưa được thực thi.
- `:id`, `:rfqId`, `:stepId`, `:imageId` là UUID ở những controller dùng `ParseUUIDPipe`; `:slug` và `:batchCode` là chuỗi. Các endpoint API có prefix **`/api`**, không phải `/api/v1`. Route UI như `/artisan/artworks` và `/trace/:batchCode` không phải endpoint API.

Thứ tự kiểm tra là **JWT → vai trò → validate tham số/body → ownership/workflow tại service**. [AppModule](../../backend/src/app.module.ts#L44) đăng ký hai guard toàn cục; [JwtAuthGuard](../../backend/src/common/guards/jwt-auth.guard.ts#L16) bỏ qua JWT khi có `@Public`; [RolesGuard](../../backend/src/common/guards/roles.guard.ts#L17) cho qua nếu không có metadata vai trò và trả 403 khi sai vai trò. [CurrentUser](../../backend/src/common/decorators/current-user.decorator.ts#L5) chỉ lấy dữ liệu do strategy gắn vào request, không tự kiểm tra DB.

### Vai trò và trạng thái tài khoản là hai thuộc tính độc lập

[JwtStrategy](../../backend/src/modules/auth/strategies/jwt.strategy.ts#L17) xác thực JWT rồi lấy `id`, `email`, `role` từ token; hiện **không tải user hoặc kiểm tra `status` trong DB ở mỗi request**. `PENDING` không phải vai trò và không đồng nghĩa bị chặn ở các route ARTISAN. Tài khoản bị khóa hoặc đổi vai trò sau khi cấp access token có thể tiếp tục dùng quyền trong token cho tới khi token hết hạn; việc thu hồi refresh session cũng không được strategy này kiểm tra.

[AuthService](../../backend/src/modules/auth/auth.service.ts#L66) chặn `LOCKED` ở login và refresh, cho phép `PENDING`; `/api/auth/me` đọc user hiện tại từ DB và loại `passwordHash`, nhưng không phải bộ lọc trạng thái áp dụng toàn hệ thống. Không mô tả chính sách mong muốn “chỉ ACTIVE được thao tác” như một bảo đảm hiện có.

## 2. Ma trận tổng quan

`Có*` nghĩa là chỉ các route/tài nguyên nêu ở bảng chi tiết; không phải quyền toàn bộ module.

| Nhóm thao tác | Public | BUYER | ARTISAN | ADMIN |
|---|---|---|---|---|
| Xem các route công khai: xưởng, tranh, tin, trace, health | Có | Có | Có | Có |
| Đăng ký BUYER hoặc ARTISAN, login/refresh/logout bằng thông tin hợp lệ | Có | Có | Có | Có |
| Xem `/api/auth/me` | Không | Có | Có | Có |
| Quản lý tài khoản tại `/api/admin/users` | Không | Không | Không | Có |
| Đọc/tạo/sửa hồ sơ xưởng của mình; quản lý tranh, lô, công đoạn, ảnh | Không | Không | Có* | Không |
| Danh sách/duyệt xưởng tại `/api/admin/workshops` | Không | Không | Không | Có |
| Tạo/list/sửa RFQ của mình; gửi RFQ; chấp nhận bid và phân bổ | Không | Có* | Không | Không |
| Đọc chi tiết RFQ và các allocation của RFQ | Không | Chủ RFQ | Xưởng được mời | Có |
| Đổi trạng thái RFQ qua `PATCH /api/rfqs/:id/status` | Không | Chủ RFQ | Không | Có |
| Xem danh sách bid của một RFQ qua `/api/rfqs/:rfqId/bids` | Không | Chủ RFQ | Không | Không |
| Xem RFQ được mời; gửi/list/rút bid; cập nhật allocation của xưởng | Không | Không | Có* | Không |
| Quản lý tin tại `/api/admin/news` | Không | Không | Không | Có |

Ba thao tác gửi RFQ, gửi bid, chấp nhận bid/phân bổ ở bảng trên mới có route và vai trò, hiện trả **501**. Chi tiết ở mục 4.

## 3. Ma trận theo endpoint đang khai báo

### 3.1. Auth và tài khoản

Nguồn: [AuthController](../../backend/src/modules/auth/auth.controller.ts), [AuthService](../../backend/src/modules/auth/auth.service.ts), [RegisterDto](../../backend/src/modules/auth/dto/register.dto.ts), [UsersController](../../backend/src/modules/users/users.controller.ts), [UsersService](../../backend/src/modules/users/users.service.ts), [UsersDto](../../backend/src/modules/users/dto/users.dto.ts).

| Method và endpoint | Quyền route | Tài nguyên, điều kiện và phản hồi đáng chú ý | Thực thi |
|---|---|---|---|
| `POST /api/auth/register` | Public | Body chỉ chọn `BUYER` hoặc `ARTISAN`, không tự đăng ký ADMIN. BUYER được tạo `ACTIVE`; ARTISAN được tạo `PENDING`. Email trùng trả 409. Trả user không có `passwordHash`, không tự cấp token. | Đã cài đặt |
| `POST /api/auth/login` | Public | Kiểm tra email/mật khẩu; sai trả 401. User `LOCKED` trả 403; `PENDING` vẫn đăng nhập được. Trả access/refresh token và user không có `passwordHash`. | Đã cài đặt |
| `POST /api/auth/refresh` | Public | Cần `refreshToken` trong body, không cần access JWT. Session phải tồn tại, chưa thu hồi, chưa hết hạn: nếu không trả 401. User `LOCKED` trả 403. Thu hồi session cũ và cấp cặp token mới. | Đã cài đặt |
| `POST /api/auth/logout` | Public | Cần body `refreshToken`; chỉ thu hồi session có hash khớp và chưa thu hồi. Không yêu cầu JWT của chủ session; token không khớp bản ghi vẫn kết thúc 204. | Đã cài đặt |
| `GET /api/auth/me` | JWT / mọi vai trò | `userId` lấy từ access JWT; đọc user mới nhất ở DB bằng `findUniqueOrThrow`, trả qua `toPublicUser` bỏ `passwordHash`. User đã xóa dẫn tới Prisma P2025 → 404; không kiểm tra `LOCKED` tại đây. | Đã cài đặt |
| `GET /api/admin/users` | ADMIN | Danh sách tài khoản, lọc `role`, `status`, `q`, phân trang; service chọn trường công khai, không trả hash mật khẩu. Không giới hạn theo owner. | Đã cài đặt |
| `POST /api/admin/users` | ADMIN | Admin được cấp tài khoản với bất kỳ `UserRole` hợp lệ trong DTO, gồm ADMIN; tạo `ACTIVE`, `mustChangePassword=true`, hash mật khẩu tạm. Email trùng trả 409. | Đã cài đặt |
| `PATCH /api/admin/users/:id/status` | ADMIN | DTO nhận bất kỳ `UserStatus` hợp lệ. Service update theo ID, chưa cấm sửa chính mình hoặc ADMIN khác, chưa thu hồi session khi khóa. Không tồn tại → 404 qua Prisma filter. | Đã cài đặt |

### 3.2. Xưởng

Nguồn: [WorkshopsController](../../backend/src/modules/workshops/workshops.controller.ts), [WorkshopsService](../../backend/src/modules/workshops/workshops.service.ts), [WorkshopsDto](../../backend/src/modules/workshops/dto/workshops.dto.ts).

| Method và endpoint | Quyền route | Tài nguyên, điều kiện và phản hồi đáng chú ý | Thực thi |
|---|---|---|---|
| `GET /api/workshops` | Public | Chỉ xưởng `APPROVED`; có `visiting`, `q`, phân trang. Không lọc trạng thái tài khoản chủ xưởng. | Đã cài đặt |
| `GET /api/workshops/map` | Public | Chỉ xưởng `APPROVED` và có cả latitude/longitude. `visitingEnabled` là dữ liệu hiển thị, không phải quyền đọc. | Đã cài đặt |
| `GET /api/workshops/:slug` | Public | Chỉ xưởng `APPROVED`; include các tranh `PUBLISHED`. Không thấy slug hoặc không được duyệt → 404. | Đã cài đặt |
| `GET /api/workshops/me` | ARTISAN | Lookup bằng `ownerId` từ JWT; chưa có hồ sơ thì service trả `null`, không ném 404. Hình thức HTTP body cần kiểm chứng runtime; không cam kết JSON `null`. Xem được hồ sơ của mình ở mọi approval status. | Đã cài đặt |
| `POST /api/workshops/me` | ARTISAN | `ownerId` lấy từ JWT, không nhận quyền sở hữu từ body. Mỗi owner chỉ một xưởng; đã có trả 409. | Đã cài đặt |
| `PATCH /api/workshops/me` | ARTISAN | `requireOwnWorkshop(ownerId)`; chưa có xưởng → 404. DTO không cho sửa approval/owner. Không yêu cầu xưởng APPROVED hoặc user ACTIVE. | Đã cài đặt |
| `POST /api/workshops/me/images` | ARTISAN | Cùng kiểm tra xưởng của JWT trước khi ghi ảnh; multipart field `images`. | Đã cài đặt |
| `DELETE /api/workshops/me/images/:imageId` | ARTISAN | Tìm ảnh bằng cả `imageId` và `workshopId` của owner; ảnh xưởng khác/không có → 404; thành công 204. | Đã cài đặt |
| `GET /api/admin/workshops` | ADMIN | Xem xưởng theo `approvalStatus`, `q`, phân trang; được xem thông tin owner phục vụ duyệt theo select trong service. | Đã cài đặt |
| `PATCH /api/admin/workshops/:id/review` | ADMIN | Chỉ DTO `APPROVED` hoặc `REJECTED`; ghi `approvedById` từ JWT và thời gian. Duyệt APPROVED đồng thời đặt owner ACTIVE trong transaction. Service chưa giới hạn trạng thái xưởng trước khi review. | Đã cài đặt |

Owner ARTISAN không có quyền gọi route review. ADMIN không có quyền gọi các route `/workshops/me` thay chủ xưởng.

### 3.3. Tác phẩm

Nguồn: [ArtworksController](../../backend/src/modules/artworks/artworks.controller.ts), [ArtworksService](../../backend/src/modules/artworks/artworks.service.ts), [ArtworksDto](../../backend/src/modules/artworks/dto/artworks.dto.ts).

| Method và endpoint | Quyền route | Tài nguyên, điều kiện và phản hồi đáng chú ý | Thực thi |
|---|---|---|---|
| `GET /api/artworks` | Public | Chỉ tranh `PUBLISHED` thuộc xưởng `APPROVED`; lọc `workshopId`, `theme`, `q`, phân trang. | Đã cài đặt |
| `GET /api/artworks/:slug` | Public | Hiện chỉ kiểm tra tranh `PUBLISHED`; **không kiểm tra xưởng APPROVED** như danh sách. Include batches có `publicVisible=true`. Không thấy tranh → 404. | Đã cài đặt; khác điều kiện visibility với list |
| `GET /api/artworks/mine` | ARTISAN | Từ JWT tìm xưởng rồi lấy tranh `workshopId` của xưởng đó, gồm DRAFT/PUBLISHED/ARCHIVED; chưa có xưởng → 404. | Đã cài đặt |
| `POST /api/artworks` | ARTISAN | `workshopId` suy từ xưởng owner trong JWT. DTO có thể đặt status; nếu không DB mặc định DRAFT. Chưa yêu cầu xưởng APPROVED/user ACTIVE. | Đã cài đặt |
| `PATCH /api/artworks/:id` | ARTISAN | `requireOwnArtwork`: xưởng từ JWT → tranh có cả ID và workshopId khớp. Không phải của mình/không có → 404. Không cho đổi workshopId qua DTO. | Đã cài đặt |
| `DELETE /api/artworks/:id` | ARTISAN | Cùng ownership với PATCH, thành công 204; cleanup file ảnh trước khi xóa còn TODO, ràng buộc DB có thể chặn xóa. | Đã cài đặt; còn TODO cleanup |
| `POST /api/artworks/:id/images` | ARTISAN | Kiểm tra artwork owner trước khi ghi ảnh; multipart `images`. Ảnh đầu làm cover nếu chưa có cover. | Đã cài đặt |
| `DELETE /api/artworks/:id/images/:imageId` | ARTISAN | Kiểm tra owner artwork trước, sau đó ảnh phải có cả `id=imageId` và `artworkId=id`; sai quan hệ → 404. Thành công 204. | Đã cài đặt |

ADMIN không có override cho các thao tác ARTISAN này. Không dùng ID/slug nhận từ URL để suy rằng người gọi sở hữu tranh.

### 3.4. Lô sản xuất, công đoạn và QR

Nguồn: [ProductionBatchesController và TraceController](../../backend/src/modules/production-batches/production-batches.controller.ts), [ProductionBatchesService](../../backend/src/modules/production-batches/production-batches.service.ts), [DTO](../../backend/src/modules/production-batches/dto/production-batches.dto.ts), [QrService](../../backend/src/modules/production-batches/qr.service.ts).

| Method và endpoint | Quyền route | Tài nguyên, điều kiện và phản hồi đáng chú ý | Thực thi |
|---|---|---|---|
| `GET /api/public/trace/:batchCode` | Public | Yêu cầu `publicVisible=true`, artwork `PUBLISHED` hoặc `ARCHIVED` với `firstPublishedAt` khác null, và workshop `APPROVED`; include artwork, workshop và steps/images theo query hiện có. Không đủ điều kiện → 404. Không lọc trạng thái tài khoản owner. | Đã cài đặt |
| `GET /api/batches` | ARTISAN | Xưởng của JWT → các batch có artwork thuộc xưởng đó. | Đã cài đặt |
| `POST /api/batches` | ARTISAN | `artworkId` trong body phải thuộc xưởng của JWT qua `requireOwnArtwork`; số lượng nguyên ≥1. Không kiểm tra approval/publication. | Đã cài đặt |
| `GET /api/batches/:id` | ARTISAN | `requireOwnBatch`: batch ID → artwork.workshopId → xưởng của JWT; sai owner/không có → 404. | Đã cài đặt |
| `PATCH /api/batches/:id` | ARTISAN | Cùng ownership; sửa quantity/status/publicVisible theo DTO. Chưa có state machine cho batch; tự ghi startedAt/completedAt khi đổi status còn TODO. | Đã cài đặt; còn TODO thời gian |
| `GET /api/batches/:id/qr` | ARTISAN | Cùng ownership; trả PNG. Không yêu cầu batch publicVisible. QR trỏ tới URL UI `{FRONTEND_URL}/trace/:batchCode`; quyền public trace được kiểm tra khi khách đọc API, không khi sinh ảnh QR. | Đã cài đặt |
| `POST /api/batches/:id/steps` | ARTISAN | Kiểm tra owner batch trước rồi tạo step gắn `batchId` từ URL; không nhận batchId thay thế từ body. | Đã cài đặt |
| `PATCH /api/batches/:id/steps/:stepId` | ARTISAN | `requireOwnBatch(owner,id)` rồi tìm step bằng cả `stepId` và `batchId=id`; khác batch dù cùng owner cũng trả 404. | Đã cài đặt |
| `DELETE /api/batches/:id/steps/:stepId` | ARTISAN | Cùng chuỗi ownership; thành công 204; xóa file minh chứng trong storage còn TODO. | Đã cài đặt; còn TODO cleanup |
| `POST /api/batches/:id/steps/:stepId/images` | ARTISAN | Cùng chuỗi ownership của step; multipart `images`. | Đã cài đặt |

### 3.5. RFQ

Nguồn: [RfqsController](../../backend/src/modules/rfqs/rfqs.controller.ts), [RfqsService](../../backend/src/modules/rfqs/rfqs.service.ts), [RfqsDto](../../backend/src/modules/rfqs/dto/rfqs.dto.ts), [state machine](../../backend/src/modules/rfqs/rfq-state-machine.ts).

| Method và endpoint | Quyền route | Tài nguyên, điều kiện và phản hồi đáng chú ý | Thực thi |
|---|---|---|---|
| `POST /api/rfqs` | BUYER | `buyerId` lấy từ JWT, không nhận từ body. DB mặc định DRAFT/version 0. `artworkId` tham khảo là optional UUID; service hiện không kiểm tra publication/approval của mẫu tranh. | Đã cài đặt |
| `GET /api/rfqs/mine` | BUYER | Lọc bằng buyerId từ JWT; status và phân trang. | Đã cài đặt |
| `GET /api/rfqs/invited` | ARTISAN | Xưởng của JWT phải có invitation của RFQ. Query chỉ include bid của chính xưởng đó; chưa có xưởng → 404. | Đã cài đặt |
| `GET /api/rfqs/:id` | JWT / mọi vai trò | ADMIN hoặc user có ID trùng buyerId được xem. ARTISAN phải có xưởng được mời; response artisan bỏ danh sách invitations. RFQ không có → 404; RFQ có nhưng không được phép → 403; artisan chưa có xưởng có thể gặp 404 từ helper. | Đã cài đặt |
| `PATCH /api/rfqs/:id` | BUYER | `requireOwnRfq(buyerId,id)`; RFQ khác owner/không có → 404. Chỉ sửa DRAFT, trạng thái khác → 409. DTO không cho sửa buyerId/status/version. | Đã cài đặt |
| `POST /api/rfqs/:id/send` | BUYER | Body `version`, `workshopIds?`; JWT/role/UUID/DTO được kiểm tra, nhưng service chưa kiểm tra owner hoặc tạo invitation. | **501** |
| `PATCH /api/rfqs/:id/status` | BUYER hoặc ADMIN | Service đọc RFQ: không có → 404; user không phải ADMIN và không trùng buyerId → 403. Body chỉ nhận target `IN_PRODUCTION`, `DELIVERED`, `CANCELLED` và version. Transition không hợp lệ hoặc lệch version → 409. Đồng bộ allocations còn TODO. | Đã cài đặt; còn TODO đồng bộ |

State hiện hành: `DRAFT → SENT → BIDDING → ACCEPTED → IN_PRODUCTION → DELIVERED`; hủy được từ DRAFT/SENT/BIDDING/ACCEPTED. Không có transition hủy từ IN_PRODUCTION hoặc DELIVERED. [Transition helper](../../backend/src/modules/rfqs/rfqs.service.ts#L150) cập nhật khi cả `version` và status nguồn còn khớp, tăng version 1 và ghi mốc thời gian tương ứng. Không dùng tên enum khác như `SENT_TO_ARTISANS`, `ARTISANS_BIDDING`, `BUYER_ACCEPTED` trong D1 baseline.

### 3.6. Bid và allocation

Nguồn: [BidsController](../../backend/src/modules/bids/bids.controller.ts), [BidsService](../../backend/src/modules/bids/bids.service.ts), [Bid DTO](../../backend/src/modules/bids/dto/bids.dto.ts), [AllocationsController](../../backend/src/modules/allocations/allocations.controller.ts), [AllocationsService](../../backend/src/modules/allocations/allocations.service.ts), [Allocation DTO](../../backend/src/modules/allocations/dto/allocations.dto.ts).

| Method và endpoint | Quyền route | Tài nguyên, điều kiện và phản hồi đáng chú ý | Thực thi |
|---|---|---|---|
| `POST /api/rfqs/:rfqId/bids` | ARTISAN | JWT/role/UUID/DTO được kiểm tra; service chưa kiểm tra xưởng owner, invitation hoặc RFQ status, chưa tạo bid. | **501** |
| `GET /api/rfqs/:rfqId/bids` | **Chỉ BUYER** | Service `requireOwnRfq`; chỉ buyer chủ RFQ xem được các bids và allocation kèm theo, RFQ khác owner/không có → 404. ADMIN và ARTISAN bị role guard trả 403, kể cả ADMIN xem được chi tiết RFQ. | Đã cài đặt |
| `GET /api/bids/mine` | ARTISAN | Xưởng của JWT → bids có workshopId khớp; include thông tin RFQ và allocation theo query. | Đã cài đặt |
| `PATCH /api/bids/:id/withdraw` | ARTISAN | Tìm bid bằng cả ID và workshopId của owner; sai owner/không có → 404. Chỉ `SUBMITTED` được rút, còn lại → 409. Service hiện không kiểm tra thêm status của RFQ. | Đã cài đặt |
| `POST /api/rfqs/:rfqId/accept` | BUYER | Body `version`, `items[{bidId,allocatedQuantity}]`; JWT/role/UUID/DTO được kiểm tra. Owner/bid/state/tổng lượng và tạo allocations chưa được thực thi. | **501** |
| `GET /api/rfqs/:rfqId/allocations` | JWT / mọi vai trò | Controller gọi `rfqs.findOne(user,rfqId)` để kiểm tra như quyền xem chi tiết RFQ; sau đó service trả **mọi allocation của RFQ**, include bid và workshop. ARTISAN được mời hiện cũng xem được mọi allocation, không chỉ phần của xưởng mình. | Đã cài đặt; cần review phạm vi dữ liệu |
| `PATCH /api/allocations/:id/status` | ARTISAN | Tìm allocation theo ID và `bid.workshopId` của xưởng JWT; sai owner/không có → 404. DTO chỉ nhận `IN_PRODUCTION` hoặc `COMPLETED`; service chưa kiểm tra transition nguồn và chưa cập nhật trạng thái RFQ tổng. | Đã cài đặt; còn TODO đồng bộ |

Buyer accept và chia số lượng nằm trong **cùng** endpoint `/accept`; baseline **không có** `POST /api/rfqs/:id/allocations` dành cho ADMIN. Allocation enum hiện hành gồm `ASSIGNED`, `IN_PRODUCTION`, `COMPLETED`, `CANCELLED`; DTO cập nhật chỉ mở hai target nêu trên.

### 3.7. Tin tức và health

Nguồn: [NewsController](../../backend/src/modules/news/news.controller.ts), [NewsService](../../backend/src/modules/news/news.service.ts), [HealthController](../../backend/src/health/health.controller.ts).

| Method và endpoint | Quyền route | Tài nguyên, điều kiện và phản hồi đáng chú ý | Thực thi |
|---|---|---|---|
| `GET /api/news` | Public | Chỉ `isPublished=true`, có q và phân trang. Không có điều kiện publishedAt phải ở quá khứ. | Đã cài đặt |
| `GET /api/news/:slug` | Public | Chỉ tìm slug có `isPublished=true`; không có/chưa công bố → 404. | Đã cài đặt |
| `GET /api/admin/news` | ADMIN | Xem mọi tin gồm draft; không giới hạn theo tác giả. | Đã cài đặt |
| `POST /api/admin/news` | ADMIN | `authorId` từ JWT; có thể tạo draft hoặc published theo DTO. | Đã cài đặt |
| `PATCH /api/admin/news/:id` | ADMIN | Admin sửa được tin của admin khác; không có author ownership check. Publish lần đầu ghi publishedAt; không có bản ghi → 404 qua Prisma filter. | Đã cài đặt |
| `DELETE /api/admin/news/:id` | ADMIN | Không giới hạn tác giả; không có → 404 qua Prisma filter, thành công 204. | Đã cài đặt |
| `GET /api/health` | Public | Chạy kiểm tra kết nối DB và trả status/database/time; không cần role. | Đã cài đặt |

## 4. Ba handler 501: quyền đang có và kiểm tra còn thiếu

Không đánh dấu TODO là kiểm soát đã tồn tại. Khi request hợp lệ đã qua guard và validation, cả ba service dưới đây ném 501 ngay, **chưa gọi helper ownership**:

| Handler | Quyền đã có | Kiểm tra dự kiến từ TODO, chưa cài đặt |
|---|---|---|
| [RFQ send](../../backend/src/modules/rfqs/rfqs.service.ts#L61) | BUYER; UUID path; DTO version và workshopIds | Chủ RFQ; DRAFT → SENT; các xưởng mời phải APPROVED hoặc được hệ thống chọn; tạo invitations và transition trong transaction. |
| [Bid submit](../../backend/src/modules/bids/bids.service.ts#L21) | ARTISAN; UUID RFQ; DTO đơn giá/số lượng/thời gian | Xưởng của owner phải được mời; RFQ SENT/BIDDING; unique RFQ+xưởng; tạo bid và SENT → BIDDING trong transaction. |
| [Accept và phân bổ](../../backend/src/modules/allocations/allocations.service.ts#L22) | BUYER; UUID RFQ; DTO version và danh sách items | Chủ RFQ; BIDDING → ACCEPTED; bid thuộc RFQ và SUBMITTED; allocatedQuantity ≤ offeredQuantity; tổng phân bổ = RFQ quantity; chọn/từ chối bids và tạo allocations trong transaction. |

Sai vai trò vẫn 403; thiếu JWT vẫn 401; path/body không hợp lệ có thể 400 **trước** 501. Không khẳng định request chéo owner hiện trả 404 ở ba handler này.

## 5. Ma trận ownership và kiểm tra IDOR

ID hợp lệ không tạo quyền truy cập. Các case A/B dưới đây mô tả điều kiện code hiện có, là đầu vào cho [checklist kiểm thử](SECURITY_CHECKLIST.md), chưa phải kết quả test đã chạy.

| Tài nguyên / nhóm request | Chuỗi xác minh hiện có | Khi đổi ID sang tài nguyên người khác |
|---|---|---|
| Xưởng `/workshops/me` | JWT user.id → `Workshop.ownerId`; không cho client chỉ định ownerId | Không có path xưởng để chọn owner khác; thiếu xưởng ở helper trả 404, riêng service của GET me trả null mà không ném 404. |
| Ảnh xưởng | Xưởng của JWT → ảnh có `imageId` **và** workshopId của xưởng | Ảnh xưởng B dùng trong request của A → 404. |
| Artwork mutations | JWT → xưởng owner → artwork có `id` **và** workshopId khớp | Artwork B dù UUID có thật → 404, kể cả nếu B thuộc xưởng đã duyệt. |
| Ảnh artwork | Owner artwork trước → ảnh có `imageId` **và** artworkId từ URL | Owner A dùng ảnh của tranh khác, kể cả tranh khác cùng xưởng, → 404. |
| Batch create/read/update/QR | Tạo: `requireOwnArtwork(owner,artworkId)`; còn lại: JWT → xưởng → batch có ID và `artwork.workshopId` khớp | Batch/artwork của B → 404. Public trace là route khác, không cho quyền sửa batch. |
| Step và ảnh minh chứng | Owner batch trước → step có `stepId` **và** batchId từ URL | Step B gắn vào URL batch A → 404; không chỉ kiểm tra stepId độc lập. |
| RFQ mine/update và list bids | Mine lọc buyerId JWT; update/list bids gọi `requireOwnRfq(buyerId,rfqId)` | Buyer A dùng RFQ B → 404. Role ADMIN vẫn bị chặn ở route BUYER-only. |
| RFQ detail và allocations read | RFQ có tồn tại → ADMIN hoặc buyerId trùng; nếu ARTISAN thì xưởng phải có invitation | RFQ không có → 404; có nhưng không được phép → 403; artisan không có xưởng có thể 404. Allocations read kế thừa kiểm tra này nhưng không lọc lại theo xưởng. |
| RFQ status | RFQ tồn tại → ADMIN hoặc buyerId trùng → kiểm tra state/version | Foreign buyer → 403; không có RFQ → 404; state/version sai → 409. |
| Bid withdraw | JWT → xưởng → bid có ID và workshopId khớp → status SUBMITTED | Bid B → 404; bid của A đã ACCEPTED/REJECTED/WITHDRAWN → 409. |
| Allocation update | JWT → xưởng → allocation có ID và `bid.workshopId` khớp | Allocation B → 404. Mối liên hệ RFQ đi qua bid, không lấy workshopId từ body. |
| User administration / news administration / workshop review | ADMIN role guard; service thao tác theo ID, không yêu cầu resource owner hoặc tác giả là người gọi | Người ngoài ADMIN → 403; ADMIN được quản trị tài nguyên khác chủ theo đúng route. Không tự mở quyền ADMIN vào module ARTISAN/BUYER. |

Nguồn các helper: [Workshop owner](../../backend/src/modules/workshops/workshops.service.ts#L92), [Artwork owner và ảnh](../../backend/src/modules/artworks/artworks.service.ts#L116), [Batch/step owner](../../backend/src/modules/production-batches/production-batches.service.ts#L151), [RFQ owner/read/transition](../../backend/src/modules/rfqs/rfqs.service.ts#L114), [Bid withdraw](../../backend/src/modules/bids/bids.service.ts#L58), [Allocation status](../../backend/src/modules/allocations/allocations.service.ts#L47).

## 6. Visibility và dữ liệu trả về: hành vi thực tế cần review riêng

Những điểm này không thay đổi role guard trong ma trận; chúng là khác biệt hoặc giới hạn đang tồn tại, chưa phải cam kết đã khắc phục:

1. **Danh sách và chi tiết tranh khác điều kiện**: list kiểm tra PUBLISHED + workshop APPROVED, detail chỉ PUBLISHED ([ArtworksService](../../backend/src/modules/artworks/artworks.service.ts#L23)). Người biết slug có thể thấy tranh PUBLISHED của xưởng chưa được duyệt dù list không trả tranh đó.
2. **Trace có public gate theo trạng thái nội dung**: ngoài `publicVisible`, lô chỉ đọc được khi tranh đang `PUBLISHED`, hoặc `ARCHIVED` sau khi đã từng `PUBLISHED`, và xưởng `APPROVED`. Không lọc trạng thái tài khoản owner. Response theo include/query trong [traceByCode](../../backend/src/modules/production-batches/production-batches.service.ts#L32).
3. **Allocation của xưởng khác trong cùng RFQ**: invited ARTISAN được `rfqs.findOne` cho đọc; `listForRfq` sau đó lấy tất cả allocation của RFQ, kèm bid/workshop, không lọc xưởng ([AllocationsController](../../backend/src/modules/allocations/allocations.controller.ts#L30), [AllocationsService](../../backend/src/modules/allocations/allocations.service.ts#L36)). Khác với `GET /rfqs/invited` chỉ include bid của xưởng mình và `GET /rfqs/:id` bỏ invitations khi trả artisan.
4. **Public không đồng nghĩa owner đang ACTIVE**: các query public workshop/artwork không lọc trạng thái tài khoản chủ; helper mutation của artisan cũng chỉ kiểm tra quan hệ owner, không yêu cầu APPROVED/ACTIVE. User ARTISAN PENDING đăng nhập được và có thể tạo hồ sơ, tác phẩm, batch của mình. Không tuyên bố “chưa duyệt không được publish/sinh trace” như kiểm soát đã có.
5. **URL ảnh tĩnh là đường truy cập riêng**: [main.ts](../../backend/src/main.ts#L25) phục vụ `/uploads/` bằng static middleware, không gắn ownership guard vào URL ảnh. Đổi cờ visibility trong DB không tự thu hồi một URL file đã biết. `/api/docs` cũng được setup Swagger, không có role gate riêng trong cấu hình baseline; ma trận endpoint controller không phải biện pháp bảo vệ hai bề mặt này.
6. **Trường user an toàn có triển khai ở đúng chỗ**: auth dùng `toPublicUser` bỏ passwordHash, admin users dùng publicSelect; public workshop chọn owner.fullName, trace có select workshop/owner như code. Không mở rộng nhận định này thành chính sách field-level cho mọi response hoặc mọi relation.

## 7. Khoảng trống enforcement và workflow

- JWT guard chưa đối chiếu trạng thái/role hiện tại trong DB; khóa user chưa thu hồi sessions trong `UsersService.updateStatus`. `mustChangePassword` được gán khi admin tạo tài khoản nhưng chưa có guard/flow bắt buộc đổi mật khẩu. Đây là khoảng trống code, không phải quyền mới trong D1.
- Admin review chưa chỉ cho xử lý xưởng PENDING; APPROVED sẽ đặt owner ACTIVE kể cả trạng thái trước đó là LOCKED. DTO chỉ hạn chế target APPROVED/REJECTED, không hạn chế trạng thái nguồn ([review](../../backend/src/modules/workshops/workshops.service.ts#L180)).
- Ba handler 501 chưa có ownership/transaction/side effects nêu ở mục 4. Không thể coi send → bid → accept đã chạy end-to-end.
- Batch update chưa kiểm tra chuỗi trạng thái; allocation update chưa kiểm tra trạng thái nguồn, nên không mô tả COMPLETED là trạng thái bất biến ở API hiện tại. Đồng bộ allocation khi đổi RFQ và RFQ khi hoàn thành allocation còn TODO.
- Rút bid kiểm tra SUBMITTED nhưng chưa kiểm tra trạng thái RFQ hiện tại. Sửa RFQ nháp có kiểm tra DRAFT nhưng chưa dùng optimistic lock như các thao tác đổi status.
- Xóa artwork/step còn TODO dọn file ảnh; các lỗi/ràng buộc DB và tính nguyên tử cần được kiểm thử riêng. Phần này không thay thế kiểm tra ownership vốn đã có.

## 8. Quy ước lỗi dùng khi review và kiểm thử

| HTTP | Khi nào theo baseline | Nguồn / giới hạn |
|---|---|---|
| 400 | UUID path hoặc DTO/query không hợp lệ, field không nằm whitelist; ảnh MIME không được phép; FK không tồn tại qua Prisma P2003 | [ValidationPipe](../../backend/src/main.ts#L17), [upload config](../../backend/src/storage/upload.config.ts), [Prisma filter](../../backend/src/common/filters/prisma-exception.filter.ts#L16). Upload không được tự động coi là đã kiểm tra nội dung ảnh chỉ vì MIME header hợp lệ. |
| 401 | Route cần JWT nhưng token thiếu/sai/hết hạn; login sai; refresh session không hợp lệ/thu hồi/hết hạn | [JWT guard/strategy](../../backend/src/common/guards/jwt-auth.guard.ts), [AuthService](../../backend/src/modules/auth/auth.service.ts#L66). Public route không bị access JWT guard chặn. |
| 403 | Vai trò không đúng; login/refresh user LOCKED; RFQ detail/status không có quyền theo nhánh service | [RolesGuard](../../backend/src/common/guards/roles.guard.ts#L27), [RFQ service](../../backend/src/modules/rfqs/rfqs.service.ts#L75). Không thay tất cả lỗi ownership thành 403: nhiều helper cố ý dùng 404. |
| 404 | Không thấy tài nguyên hoặc không đúng chuỗi owner ở workshop/artwork/batch/step/bid/allocation; public resource không thỏa visibility; Prisma P2025 | Theo từng bảng/IDOR; riêng service của GET workshop me trả null khi chưa có hồ sơ, không ném 404. RFQ có thật nhưng người ngoài không được xem có thể trả 403. |
| 409 | Email/xưởng trùng; sửa RFQ ngoài DRAFT; RFQ transition/version sai; bid không còn SUBMITTED; Prisma P2002 | Không áp dụng tùy tiện cho ba TODO 501. |
| 501 | Send RFQ, submit bid, accept + phân bổ khi đã qua guard/validation | Ba vị trí nêu ở mục 4. |

Upload hiện dùng `images`, tối đa 10 ảnh mỗi request, JPEG/PNG/WebP, giới hạn mặc định 10 MB/ảnh có thể cấu hình bằng `MAX_UPLOAD_MB`; không có endpoint upload ảnh RFQ trong baseline. Client không được thay owner bằng field trong body; global ValidationPipe bật `whitelist`, `forbidNonWhitelisted`, `transform`.

Khi sửa controller, guard, DTO, ownership helper hoặc visibility query, phải cập nhật ma trận này và các case tương ứng trong [SECURITY_CHECKLIST.md](SECURITY_CHECKLIST.md). Quyền hiển thị nút phía frontend chỉ hỗ trợ UX, không thay thế các kiểm tra backend đã phân biệt ở trên.

## 9. D6 — quyết định đích cho triển khai Tuần 2

**Ngày thiết kế: 05/12/2026.** Các mục 1–8 giữ nguyên baseline D1 với **57 operation hiện hành**. Mục này là hợp đồng bảo mật đích, chưa phải enforcement đã cài, test Pass hoặc xác nhận duyệt của nhóm. Orders và các route proof/reference-image mới vẫn **planned**, không cộng vào 57 operation. Đọc cùng [API contract](../api/API_CONTRACT.md), [upload D6](../api/UPLOAD_SPEC.md), [transaction/locking D6](../database/TRANSACTION_LOCKING.md) và [case D6](SECURITY_CHECKLIST.md#d6--bộ-case-nghiệm-thu-đích-chưa-chạy).

### 9.1. Giữ nguyên G1–G6, chốt cách xử lý và người phụ trách

Phân công thực tế: **TV1 — Frontend; TV3 — Backend; TV2 — DB và tài liệu**. “Sửa Tuần 2” là công việc được chốt cho triển khai, không có nghĩa đã sửa trong commit đối chiếu D1. Không đổi tên hoặc gộp G1–G5 thành các nhóm khác.

| Gap đúng ID D1 | Quyết định D6 / thời điểm | Người phụ trách | Điều kiện nghiệm thu đích |
|---|---|---|---|
| G1 — hiệu lực quyền và trạng thái phiên | Sửa Tuần 2: mỗi request có JWT nạp user hiện tại, dùng role/status trong DB; giữ cơ chế access JWT và refresh-session hiện có, không thêm bảng hoặc token-version mới. | TV3; TV1 xử lý 401/403; TV2 ghi nhận contract | User bị xóa → 401; LOCKED → 403; role đổi mất quyền cũ ngay ở request kế tiếp. Refresh rotation/logout giữ hành vi đã có. Public request không gửi JWT vẫn theo public gate. |
| G2 — mustChangePassword | Sửa Tuần 2 ở cả FE và BE. Phiên có cờ true chỉ dùng các thao tác auth cần cho xem bản thân, đổi mật khẩu và kết thúc/làm mới phiên hạn chế; chặn nghiệp vụ bằng 403. | TV1 + TV3; TV2 đối chiếu tài liệu | Không vượt chặn bằng gọi API trực tiếp; đổi mật khẩu thành công mới xóa cờ. Endpoint đổi mật khẩu phải được cài và ghi contract trước nghiệm thu, không suy rằng baseline đã có route đó. |
| G3 — approval và public gate | Sửa Tuần 2: đồng nhất list/detail/trace; artisan PENDING được tạo hồ sơ và soạn DRAFT của mình. Publish yêu cầu owner ACTIVE và xưởng APPROVED. | TV3; TV1 hiển thị trạng thái/nút; TV2 đối chiếu filter | PENDING/chưa APPROVED không publish được (403). Public artwork chỉ PUBLISHED + workshop APPROVED; trace yêu cầu batch.publicVisible=true, artwork PUBLISHED hoặc ARCHIVED đã từng PUBLISHED, workshop APPROVED; không đủ điều kiện → 404. Không coi ACTIVE của chủ là một filter public mới ngoài điều kiện đã chốt. |
| G4 — đọc allocation của xưởng khác | Sửa Tuần 2: invited artisan chỉ thấy allocation có bid.workshopId bằng xưởng của JWT. Buyer chủ RFQ và ADMIN vẫn xem toàn bộ RFQ. | TV3; TV1 dùng response đúng phạm vi | Fixture hai xưởng được mời: A1 không nhận AL2 hoặc bid/workshop của A2 trong list allocation; không được mời vẫn không đọc RFQ. |
| G5 — privacy batch và ảnh | Sửa Tuần 2: ảnh proof nằm trong storage private, đọc qua route có gate và thu hồi/cache đúng policy ở 9.4. Malware scan, audit nâng cao và load test nâng cao hoãn sau MVP. | TV3; TV1 đổi URL hiển thị; TV2 đặc tả | URL static không đọc được proof private; ẩn batch/thu hồi duyệt chặn request ảnh kế tiếp và không trả 304 từ quyền cũ. Chưa ghi Pass trước khi test. Không thêm bảng thứ 17 để phục vụ phần hoãn. |
| G6 — send/submit/accept | Triển khai ba handler 501 trong Tuần 2 theo ownership, invitation, state/version và transaction. Giữ BUYER accept + phân bổ trong một thao tác. | TV3; TV1 tích hợp; TV2 đối chiếu FK/locking | Owner/role/state sai không gây side effect; tổng phân bổ đúng; race có một commit hợp lệ. ADMIN không được accept thay BUYER. |

Route G2 đích bổ sung, **planned, ngoài 57 operation D1**: `POST /api/auth/change-password`, JWT của chính user, body `{currentPassword,newPassword}`; newPassword dài 8–72 ký tự. Thành công 200 `{user,accessToken,refreshToken}`, xóa mustChangePassword, thu hồi các refresh session cũ và cấp một refresh session mới trong luồng nhất quán. Không nhận userId/role/status từ body. Khi cờ còn true, allowlist là `/api/auth/me`, `/api/auth/logout`, `/api/auth/refresh`, `/api/auth/change-password`; refresh vẫn là phiên hạn chế, không xóa cờ. TV3 triển khai API và TV1 luồng UI Tuần 2; baseline chưa có route đổi mật khẩu này.

### 9.2. Orders planned — quyền route và ownership

Mọi route dưới đây cần JWT, user hiện tại không LOCKED và không bị chặn bởi mustChangePassword. **ADMIN có quyền đọc detail và hủy qua route admin được khai báo rõ**, không kế thừa route BUYER/ARTISAN khác. Danh sách không nhận buyerId/workshopId từ client để đổi phạm vi; detail và mutation của buyer/artisan phải tìm theo ID **và** owner. Với actor đúng role nhưng tài nguyên không thuộc mình, trả 404; sai role trả 403; JWT thiếu/sai/hết hạn trả 401. Read-only endpoint không mở quyền bằng việc biết UUID.

| Method và endpoint planned | Actor / phạm vi | Điều kiện đích |
|---|---|---|
| `POST /api/orders` | BUYER | buyerId từ JWT; một xưởng cho mọi item; server chốt giá, shippingFee=30000, kiểm bán/kho và giảm kho khi tạo PENDING. Bắt buộc `Idempotency-Key`. |
| `GET /api/orders/mine` | BUYER | Chỉ đơn buyerId bằng user hiện tại. |
| `GET /api/orders/:id` | BUYER chủ đơn, ARTISAN chủ xưởng của đơn hoặc ADMIN | Buyer/artisan sai owner hoặc không có → 404; ADMIN có quyền đọc rõ ràng để xem trước khi hủy, không kéo theo quyền mutation ở route artisan/buyer. |
| `POST /api/orders/:id/cancel` | BUYER chủ đơn | Chỉ PENDING và UNPAID; body có expectedStatus. |
| `GET /api/artisan/orders` | ARTISAN chủ xưởng | Chỉ workshop của JWT. |
| `POST /api/artisan/orders/:id/confirm` | ARTISAN chủ xưởng | PENDING → CONFIRMED, CAS trạng thái nguồn; ghi confirmedAt. |
| `POST /api/artisan/orders/:id/process` | ARTISAN chủ xưởng | CONFIRMED → PROCESSING; BANK_TRANSFER chỉ khi PAID đã được xác nhận. |
| `POST /api/artisan/orders/:id/ship` | ARTISAN chủ xưởng | PROCESSING → SHIPPING, CAS trạng thái nguồn. |
| `POST /api/artisan/orders/:id/deliver` | ARTISAN chủ xưởng | SHIPPING → DELIVERED, CAS trạng thái nguồn; không tự ghi COD PAID. |
| `POST /api/artisan/orders/:id/cancel` | ARTISAN chủ xưởng | PENDING hoặc CONFIRMED, chỉ UNPAID; body có expectedStatus. |
| `POST /api/admin/orders/:id/cancel` | ADMIN | Quyền hủy rõ ràng, chỉ PENDING/CONFIRMED/PROCESSING/SHIPPING và UNPAID; body có expectedStatus và reason bắt buộc. Không có override thanh toán/trạng thái kết thúc. |
| `POST /api/artisan/orders/:id/payment` | ARTISAN chủ xưởng | Xác nhận thực thu đúng điều kiện ở 9.3; buyer/ADMIN không có quyền tại route artisan này. |

`Idempotency-Key` theo regex **`^[A-Za-z0-9._:-]{1,128}$`**, phân biệt hoa/thường và không trim, phạm vi unique `(buyerId,idempotencyKey)`. Cùng buyer + key + payload chuẩn hóa giống nhau trả **200 cùng Order** (request đầu tạo mới 201); key đó với payload khác trả **409**, kể cả khi order đã chuyển trạng thái. Buyer khác được dùng cùng chuỗi key. `requestFingerprint` do server tính từ payload hợp lệ; client không được gửi fingerprint, giá, phí, total, owner, status hoặc mốc thời gian hệ thống. Không so fingerprint với giá hiện tại vì giá là snapshot lúc tạo. Request thất bại phải rollback cả kho, Order/OrderItem và key; timeout sau commit được retry bằng key cũ. Xử lý concurrent key/stock theo [locking](../database/TRANSACTION_LOCKING.md).

### 9.3. Hủy, hết hạn và thanh toán — giới hạn quyền nghiệp vụ

- Actor cancel phải gửi `expectedStatus`; `reason` tối đa 500 ký tự sau trim, ADMIN bắt buộc reason không trắng. ExpectedStatus ngoài tập nguồn của actor hoặc body sai → 400. Server CAS cùng trạng thái hiện tại, paymentStatus=UNPAID và phạm vi được phép trong transaction; stale expectedStatus/transition không hợp lệ → 409. Sau khi xác minh role/ownership/body, **đơn đã CANCELLED trả 200 cùng bản ghi**, không hoàn kho lần hai; không dùng quy tắc replay này để lộ đơn người khác. Hủy, ghi cancelledAt/cancelReason và restock là một transaction.
- Job hủy **PENDING + UNPAID** khi hạn xác nhận ban đầu tới (createdAt + 24 giờ), dùng CAS và cùng cơ chế restock một lần. Khi ARTISAN xác nhận PENDING BANK_TRANSFER, `expiresAt` được đặt lại thành `confirmedAt + 24 giờ` để buyer thanh toán. ARTISAN có thêm 48 giờ sau hạn thanh toán để ghi nhận khoản đã đối chiếu; nếu vẫn UNPAID, job tự hủy CONFIRMED và hoàn kho khi `expiresAt + 48 giờ` tới. PENDING PAID và CONFIRMED đã PAID không bị job hủy.
- BANK_TRANSFER: artisan chủ xưởng kiểm tra giao dịch thực tế ở ngoài hệ thống rồi xác nhận PAID ở đơn CONFIRMED; body `{receivedAmount,reference?}`, receivedAmount là money string đúng hai số lẻ bằng totalAmount gồm phí, `reference` dài 1–160 sau trim và bắt buộc với BANK_TRANSFER. Đây là xác nhận thủ công, không phải ngân hàng tự động xác minh. Chưa PAID không được PROCESSING. Không chấp nhận buyer tự khai đã trả hoặc provider URL làm chứng cứ thanh toán. Ghi paymentStatus và paidAt atomically; không cho client chọn paidAt. Sau kiểm quyền/body/số tiền/reference, lặp xác nhận cùng đơn đã PAID trả 200 cùng bản ghi và giữ paidAt kể cả đã sang PROCESSING; không áp lại điều kiện nguồn CONFIRMED lên replay. Số tiền sai/thiếu reference bắt buộc → 400; REFUNDED/CANCELLED hoặc điều kiện trạng thái khác không hợp lệ → 409. Ghi receipt log bền vững tối thiểu actor/order/method/amount/reference/time/correlation theo contract, che dữ liệu nhạy cảm; không thêm bảng hoặc coi log là xác minh tự động.
- COD: artisan chủ xưởng chỉ xác nhận đã thu khi đơn **DELIVERED**. Deliver không tự chuyển PAID. Payment/cancel đua nhau phải có một commit, loser 409; không được vừa PAID vừa restock.
- PAID hoặc REFUNDED không được tự hủy, job hủy hay tự hoàn tiền. Hoàn tiền/xử lý ngoại lệ thanh toán là thủ công ngoài MVP; route admin cancel cũng chịu giới hạn này. Không biến quyền ADMIN thành quyền sửa paymentStatus tùy ý.

### 9.4. Proof và RFQ reference image planned

| Tài nguyên / endpoint planned | Quyền đích và điều kiện |
|---|---|
| `GET /api/proof-images/:imageId?variant=large` | ARTISAN chủ workshop của batch hoặc ADMIN đọc được ảnh private. Người khác/anonymous chỉ đọc nếu **batch.publicVisible && artwork.status=PUBLISHED && workshop.approvalStatus=APPROVED**. JWT có gửi nhưng không hợp lệ → 401; không gửi JWT vẫn có thể qua public gate. Ảnh không có/không được phép/variant không còn tồn tại → 404; variant ngoài thumb/medium/large → 400. |
| `POST /api/rfqs/:id/reference-image` | BUYER chủ RFQ, RFQ còn DRAFT; multipart một ảnh và version hiện tại. Kiểm owner/state/version lại khi commit để không ghi ảnh vào RFQ đã gửi. Thay ảnh là atomic; stale version hoặc sai state → 409, foreign owner → 404. |
| `GET /api/rfqs/:id/reference-image` | Cần JWT: BUYER chủ RFQ, ADMIN, hoặc ARTISAN có xưởng được mời. Không có/sai/hết hạn JWT → 401; actor hợp lệ ngoài phạm vi, ảnh thiếu hoặc ref cũ → 404. URL canonical có `ref` UUID do server sinh khớp ảnh hiện hành và variant thumb/medium/large. Không có public reference image. |

**Không cấp quyền đọc proof private cho BUYER dựa vào allocation.** Schema hiện không có quan hệ allocation ↔ batch; không thể suy quyền chỉ vì cùng RFQ, cùng artwork hoặc có đơn mua. Public trace chỉ trả ảnh qua route có gate; không trả raw provider URL hoặc đường dẫn storage private. RFQ `referenceImageUrl` phải được thay bằng reference nội bộ có kiểm quyền hoặc bị từ chối khi là URL tùy ý; backend không fetch URL do client đưa, không có proxy SSRF.

Proof private không nằm trong `/uploads/` công khai hoặc cache public 30 ngày. Mọi lần đọc và revalidate phải kiểm lại quyền/visibility **trước** 200/304; mọi response proof/RFQ proxy dùng `Cache-Control: private, no-store`, không cấp URL public dài hạn có thể vượt thời điểm ẩn batch. Chi tiết storage, variant, cleanup và rollback theo [UPLOAD_SPEC](../api/UPLOAD_SPEC.md).

Đích upload D6: JPEG/PNG/WebP theo MIME thực và decode; **5 MiB/file**, tối đa **5 file/request** (RFQ **1**), kích thước mỗi cạnh **400–6000 px**, tổng **≤20 MP**; tổng ảnh workshop **10**, artwork **10**, step **6**, RFQ **1**. Phải kiểm ownership trước ghi và kiểm quota đồng thời tại commit. Baseline vẫn là giới hạn 10 ảnh/request, mặc định 10 MiB/file, local static cache 30 ngày; việc viết đặc tả không thay đổi runtime đó. Không nhận việc triển khai đã xong hoặc test đã Pass từ các con số đích này.
