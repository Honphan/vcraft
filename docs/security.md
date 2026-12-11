# Bảo mật, phân quyền và ảnh

Cập nhật **11/12/2026**, đối chiếu mã nguồn tại commit `770dab7`. **Hiện có** mô tả hành vi trong source, chưa phải kết quả chạy API. **Đích D6** là chính sách đã chốt nhưng còn phải triển khai. Đọc cùng [luồng nghiệp vụ và hợp đồng API](workflows.md), [thiết kế database](database.md) và [chỉ mục](README.md).

Backend chưa có module/controller/service Orders. Ba handler RFQ `send`, `submit bid`, `accept` vẫn ném `NotImplementedException` (501). Route mới chưa đăng ký trả 404 khi đến bước phân giải route; 404/501 đó không chứng minh đã kiểm ownership hoặc bảo đảm transaction.

## 1. Xác thực và hiệu lực phiên

Nguồn: [auth controller](../backend/src/modules/auth/auth.controller.ts), [auth service](../backend/src/modules/auth/auth.service.ts), [JWT strategy](../backend/src/modules/auth/strategies/jwt.strategy.ts), [cấu hình](../backend/src/config/configuration.ts).

| Nội dung | Hiện có | Yêu cầu khi hoàn thiện |
|---|---|---|
| Access token | JWT Bearer có `sub`, `email`, `role`, kiểm chữ ký/hết hạn; TTL mặc định 15 phút | Identity lấy từ JWT đã xác thực; quyền/trạng thái hiện tại phải theo DB theo G1 |
| Refresh token | Chuỗi ngẫu nhiên 48 byte; `auth_sessions` chỉ lưu HMAC-SHA256; TTL mặc định 7 ngày | Giữ rotation, không lưu/log token thô hoặc trả hash cho client |
| Rotation | Đọc session còn hiệu lực → ghi `revokedAt` → cấp session mới; chưa transaction/CAS toàn luồng | Kiểm thử refresh đồng thời; thu hồi có điều kiện và cấp phiên mới nguyên tử để tránh cùng token sinh nhiều phiên |
| Logout | `POST /api/auth/logout` nhận refresh token, thu hồi session khớp; trả 204 kể cả không khớp | Refresh đã thu hồi không dùng lại; logout không được mô tả là vô hiệu access JWT ngay |
| Tài khoản | Register BUYER→ACTIVE, ARTISAN→PENDING; không tự đăng ký ADMIN. Login/refresh chặn LOCKED bằng 403; PENDING vẫn đăng nhập được | PENDING được lập hồ sơ/soạn nháp; không suy rằng PENDING có quyền publish |
| Cấp tài khoản | ADMIN tạo user ACTIVE với `mustChangePassword=true`; chưa có guard hoặc endpoint đổi mật khẩu | Hoàn thiện G2; có cột/cờ DB chưa bảo đảm đổi mật khẩu bắt buộc |

`JwtStrategy.validate()` hiện chỉ trả claims, không đọc lại user/status/role. Vì vậy access token cấp trước khi khóa/đổi role có thể giữ quyền cũ đến hết hạn; user bị xóa chưa bị strategy từ chối. `GET /api/auth/me` đọc DB và bỏ `passwordHash`, nhưng không thay cho guard toàn hệ thống.

Frontend hiện lưu access/refresh token trong localStorage qua [auth store](../frontend/src/stores/auth.store.ts). Đây không phải cookie HttpOnly; XSS có thể đọc token. Ẩn nút hoặc sửa role trong localStorage không phải phân quyền server. Không đưa token, mật khẩu, Cloudinary secret hoặc nội dung ảnh vào log/bằng chứng kiểm thử.

**Đích G2:** `POST /api/auth/change-password` nhận `{currentPassword,newPassword}`, mật khẩu mới dài 8–72, chỉ sửa user từ JWT. Thành công 200 `{user,accessToken,refreshToken}`: đổi hash, xóa cờ, thu hồi mọi refresh session cũ và cấp một phiên mới. Sai currentPassword→401; body/field lạ→400; không nhận userId/role/passwordHash.

Khi `mustChangePassword=true`, chặn API nghiệp vụ bằng 403; cho phép me/logout/refresh/change-password để hoàn tất đổi mật khẩu. Refresh không được làm mất cờ. Thu hồi refresh không tự chứng minh access JWT cũ mất hiệu lực; hiệu lực quyền vẫn phải được kiểm theo G1.

## 2. Ma trận quyền theo nhóm route

Mọi endpoint nghiệp vụ dưới đây dùng prefix **`/api`**. Public là thuộc tính route, không phải role thứ tư. Thứ tự hiện có: [JWT guard](../backend/src/common/guards/jwt-auth.guard.ts) → [roles guard](../backend/src/common/guards/roles.guard.ts) → validate → service kiểm ownership/workflow. `ADMIN` chỉ có quyền khai báo, không kế thừa BUYER/ARTISAN.

| Nhóm route hiện có | Public | BUYER | ARTISAN | ADMIN |
|---|---|---|---|---|
| GET health; list/detail workshop, artwork, news; workshop map; `GET /api/public/trace/:batchCode` | Có | Có | Có | Có |
| POST register/login/refresh/logout tại `/api/auth/*` | Theo thông tin/token trong body | Có | Có | Có |
| `GET /api/auth/me` | Không | Chính mình | Chính mình | Chính mình |
| `/api/admin/users`; `/api/admin/workshops` và `PATCH /api/admin/workshops/:id/review`; `/api/admin/news` | Không | Không | Không | Có |
| Hồ sơ `GET/POST/PATCH /api/workshops/me`, ảnh `/api/workshops/me/images`; quản lý artwork và batch/step/QR | Không | Không | Xưởng của mình | Không |
| Tạo/list/sửa RFQ: `POST /api/rfqs`, `GET /api/rfqs/mine`, `PATCH /api/rfqs/:id` | Không | Chủ RFQ | Không | Không |
| `POST /api/rfqs/:id/send` và `POST /api/rfqs/:rfqId/accept` | Không | Chủ RFQ theo đích D6; hiện 501 | Không | Không |
| `GET /api/rfqs/:id`, `GET /api/rfqs/:rfqId/allocations` | Không | Chủ RFQ | Xưởng được mời; xem G4 | Có |
| `PATCH /api/rfqs/:id/status` | Không | Chủ RFQ | Không | Có, theo đồ thị cho phép |
| `GET /api/rfqs/:rfqId/bids` | Không | Chủ RFQ | Không | Không |
| `GET /api/rfqs/invited`, `POST /api/rfqs/:rfqId/bids` (501), `GET /api/bids/mine`, `PATCH /api/bids/:id/withdraw` | Không | Không | Xưởng của mình/được mời theo nghiệp vụ | Không |
| `PATCH /api/allocations/:id/status` | Không | Không | Chủ xưởng được phân bổ | Không |

Các đường dẫn public chính xác là `/api/workshops`, `/api/workshops/map`, `/api/workshops/:slug`, `/api/artworks`, `/api/artworks/:slug`, `/api/news`, `/api/news/:slug`, `/api/health` và trace nêu trên. Route UI `/trace/:batchCode` không phải API trace. Route workshop dùng `me`, RFQ dùng `invited`.

Nguồn quyền: controller trong [workshops](../backend/src/modules/workshops/workshops.controller.ts), [artworks](../backend/src/modules/artworks/artworks.controller.ts), [production-batches](../backend/src/modules/production-batches/production-batches.controller.ts), [rfqs](../backend/src/modules/rfqs/rfqs.controller.ts), [bids](../backend/src/modules/bids/bids.controller.ts), [allocations](../backend/src/modules/allocations/allocations.controller.ts), [users](../backend/src/modules/users/users.controller.ts), [news](../backend/src/modules/news/news.controller.ts).

`/api/docs` và `/uploads/*` được cấu hình riêng tại [main.ts](../backend/src/main.ts), hiện công khai. `@Public()` bỏ JWT guard nên các route public hiện hành không buộc 401 khi có token lỗi; proxy proof D6 phải dùng kiểm tra JWT tùy chọn có xác thực token khi hiện diện.

**Orders planned:** BUYER tạo/list/hủy đơn mình; ARTISAN list và confirm/process/ship/deliver/cancel/payment cho xưởng mình. `GET /api/orders/:id` cho buyer owner, artisan owner hoặc ADMIN; ADMIN chỉ hủy qua `POST /api/admin/orders/:id/cancel`, không có quyền tạo/list/payment/override route artisan. Hủy của ADMIN vẫn chịu trạng thái, UNPAID, expectedStatus và lý do; xem payload/chính sách tiền trong [workflows](workflows.md).

## 3. Ownership và chống IDOR

ID actor lấy từ JWT đã xác thực. UUID hợp lệ hoặc có link không tạo ra quyền. Các chuỗi phải được kiểm đủ:

- Workshop: `workshop.ownerId = actor.id`; artwork: `artwork.workshopId → workshop.ownerId`.
- Batch: `batch.artworkId → artwork.workshopId → workshop.ownerId`; step còn phải có `step.batchId = batchId` trên URL.
- Ảnh: kiểm đúng parent trước, rồi `imageId + workshopId/artworkId/stepId`; không chỉ tìm ảnh theo UUID.
- RFQ: `buyerId = actor.id`, hoặc quyền đọc ADMIN/artisan có invitation thực. Bid/allocation phải thuộc đúng RFQ và xưởng của actor; kiểm RFQ không thay cho scope response allocation.
- Orders planned: `buyerId = actor.id` hoặc `order.workshop.ownerId = actor.id`; auth/role/owner/body phải qua trước replay idempotent, hủy lặp hoặc payment lặp.

Sai JWT trên route bảo vệ→401, sai role→403. Query theo owner thường trả 404 khi không có/ngoài scope; RFQ detail/status hiện có nhánh 403 cho người ngoài. Không dùng UUID sai định dạng để thay test IDOR: UUID/body sai→400 trước khi đến kiểm owner.

[ValidationPipe](../backend/src/main.ts) bật `whitelist` và `forbidNonWhitelisted`: field ngoài DTO phải 400. Không nhận ownerId, buyerId, approval, giá/tổng Order, status thanh toán, timestamp hoặc storage key tùy ý. Những field vốn hợp lệ trong DTO hiện tại vẫn cần service kiểm nghiệp vụ; D6 phải loại input `referenceImageUrl` tùy ý của RFQ khi chuyển sang upload riêng.

Mỗi lần từ chối phải kiểm cả DB/storage trước–sau: không đổi owner/parent, không tạo file, không tăng allocation, không giảm/hoàn kho. [ArtworksService.remove](../backend/src/modules/artworks/artworks.service.ts) đã bắt FK P2003→409 khi tranh có OrderItem và chỉ dọn ảnh gallery sau khi xóa DB thành công; không coi điều này đã giải quyết cleanup proof/cascade.

## 4. Upload và quyền truy cập ảnh

### Hiện có và đích D6

Nguồn: [upload config](../backend/src/storage/upload.config.ts), [image processing](../backend/src/storage/image-processing.service.ts), [storage module](../backend/src/storage/storage.module.ts), [Cloudinary provider](../backend/src/storage/cloudinary-storage.provider.ts), [storage interface](../backend/src/storage/storage.provider.ts).

| Thuộc tính | Hiện có trong source | Đích D6 phải triển khai |
|---|---|---|
| Multipart | Field `images`, memoryStorage, tối đa 10 file/request; mặc định 10 MiB/file qua MAX_UPLOAD_MB | 1–5 file/request, 1–5.242.880 byte/file (5 MiB); RFQ đúng 1 file; file data tối đa 25 MiB/request, parser/proxy giới hạn cả overhead |
| Loại ảnh | Allowlist MIME header JPEG/PNG/WebP; sharp decode khi biến đổi | MIME khai báo khớp signature/magic bytes và decode thật; từ chối GIF/SVG/HTML/PDF, file hỏng/rỗng hoặc animation |
| Kích thước/quota | Chưa kiểm dimension/pixel/quota tổng riêng | Sau xoay EXIF: mỗi chiều 400–6000 px, ≤20.000.000 pixel; tổng workshop 10/artwork 10/step 6/RFQ 1 ảnh logic |
| Variant | WebP thumb320/medium800/large1600, quality80; giữ tỷ lệ, không phóng lớn | Giữ ba variant; bỏ EXIF/GPS/XMP/IPTC, xử lý sRGB; không lưu bản gốc; một variant lỗi thì cả request thất bại |
| Lưu/đọc | Local hoặc Cloudinary theo cấu hình, cả hai còn URL public; local `/uploads/*` cache 30 ngày, immutable | Gallery có thể public; proof/RFQ thật sự private/authenticated và backend stream qua gate |
| RFQ reference | DTO nhận `referenceImageUrl`; chưa có upload/read route riêng | POST/GET riêng, reference nội bộ do server cấp; không fetch URL client |
| Nhất quán | Ghi file trước DB, chưa compensation/queue bền vững; delete provider log lỗi rồi trả về | Kiểm quyền trước ghi, kiểm lại owner/state/quota khi commit; cleanup và reconciliation bền vững |

Đích POST giữ ba route hiện có: `/api/workshops/me/images`, `/api/artworks/:id/images`, `/api/batches/:id/steps/:stepId/images` (ARTISAN owner). Thêm **planned** `POST /api/rfqs/:id/reference-image`: BUYER owner DRAFT, multipart một ảnh và text `version` integer≥0; CAS RFQ/version và tăng version một lần, trả 201 RFQ. Stale/state đổi→409, ngoài owner→404. ADMIN không upload thay owner.

Tên/folder/key do server tạo theo parent đã kiểm quyền và UUID; không dùng path/filename/publicId client. Kiểm mọi file trước put; không nhận một phần request. Chặn vượt quota bằng lock parent và kiểm lại ở commit, kể cả upload/delete cùng lúc; parent cũ quá quota thì chặn upload mới 409, không tự xóa ảnh cũ.

### Gate đọc ảnh planned

| Route planned | Quyền và kiểm tra mỗi lần đọc |
|---|---|
| `GET /api/proof-images/:imageId?variant=large` | ARTISAN owner/ADMIN được đọc private. Anonymous và người khác chỉ đọc khi đồng thời batch.publicVisible=true, artwork=PUBLISHED, workshop=APPROVED |
| `GET /api/rfqs/:id/reference-image?ref=<uuid>&variant=large` | Luôn cần JWT; BUYER owner, ADMIN hoặc ARTISAN có workshop được mời. `ref` phải khớp reference hiện hành; ref cũ/ngoài scope→404 |

Proof tra đủ chuỗi `image → step → batch → artwork → workshop`. BUYER có Order/RFQ/allocation không tự được đọc proof private: schema chưa liên kết allocation với batch. Proof có gửi JWT sai/hết hạn→401 kể cả đang public; không gửi JWT được xét public gate. RFQ thiếu/sai JWT→401; private không tồn tại/ngoài scope→404.

`variant` chỉ `thumb|medium|large`, mặc định large; sai→400. Cả hai proxy trả `image/webp`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`. Kiểm quyền trước 200/304; không redirect tới URL ký, không để cache tiếp tục phát byte sau khi mất quyền. Public trace D6 trả 404 nếu thiếu một trong ba public gate.

`no-store` áp cả lỗi đọc và mọi lớp proxy/CDN/service worker. Nếu upstream lỗi sau khi đã gửi headers, đóng stream và ghi correlation để đối soát; không đổi mã HTTP giữa chừng. Decoder phải có hạn RAM/pixel/thời gian để chặn ảnh gây cạn tài nguyên.

JSON trace/batch/RFQ/list/upload phải qua serializer: chỉ trả gate URL cho proof/reference, không lộ cloudinaryPublicId/provider key/signed URL/private path. `ref` là version ảnh do server cấp, không phải bearer secret. RFQ dùng field referenceImageUrl hiện có để lưu canonical gate URL; backend derive key từ RFQ/ref đang lưu, không dùng URL/key tùy ý hoặc query transformation để proxy tài nguyên ngoài.

Chọn Cloudinary không tự tạo privacy: provider hiện chưa có access mode/fetch private; cần mở rộng interface và kiểm direct unauthenticated GET tới original/variant/derived đều bị chặn. Chuyển driver không thu hồi file local/URL cũ; cần di chuyển nguồn, dọn object public và purge cache. Byte người dùng đã tải không thể thu hồi.

### Cleanup, retry và lỗi đích

Storage call nằm ngoài transaction DB dài. Trước put phải có manifest/nhiệm vụ bền vững ghi các key; transaction commit kiểm lại parent/quota/version rồi gắn ảnh. Lỗi file/variant/DB thì rollback và xóa toàn bộ object mới; thay ảnh thất bại giữ ảnh cũ, chỉ dọn ảnh cũ sau commit. Xóa cha/cascade phải giữ đủ danh sách key để dọn cả ba variant; DB cascade không dọn storage.

Worker có retry/lease/reconciliation sau crash. Commit chưa rõ kết quả thì tra reference DB theo operation/image ID trước khi dọn; không xóa object có thể đã commit hoặc request còn chạy. Delete object đã mất là thành công, lỗi provider không được nuốt rồi đánh dấu xong. Dùng hạ tầng queue/manifest ngoài schema, **không thêm model thứ 17**.

Khi xóa ảnh cover artwork, cập nhật cover sang ảnh còn lại hoặc null cùng transaction xóa liên kết DB; cleanup storage diễn ra sau commit. Đích này chưa được bảo đảm bởi removeImage hiện hành.

Gallery/proof upload chưa có idempotency record: gửi lại cùng file có thể tạo ảnh trùng. Sau timeout client tải lại danh sách thay vì tự POST mù; retry nội bộ cùng tác vụ dùng lại key. RFQ stale version→409 và tải lại RFQ. Rate limit, concurrency decoder/proxy và body budget phải được cấu hình/kiểm thử trước phát hành.

Mã lỗi **đích D6**: 400 cấu trúc/field/version/variant; 401 JWT; 403 role; 404 parent/scope/ref; 409 quota/state/CAS; 413 byte/filecount/body; 415 MIME/signature; 422 decode/frame/dimension; 429 rate budget kèm Retry-After; 502 lỗi storage/queue bắt buộc. Lỗi DB giữ mapping riêng; không trả stack/credential. Sau DB delete đã commit và nhiệm vụ cleanup đã lưu bền vững, worker tiếp tục xóa, không trả 502 làm client hiểu DB chưa xóa. Đây chưa phải mapping parser/Sharp hiện hành (MIME header ngoài allowlist hiện 400).

## 5. Các gap còn mở

Giữ mã G1–G6 để theo dõi sửa và nghiệm thu; mọi dòng dưới đây **chưa có bằng chứng API đạt**. Quyết định đã chốt, không cần đổi quyền ADMIN hoặc mở rộng schema để lấp gap.

| Gap | Nguồn và ảnh hưởng hiện tại | Điều kiện chấp nhận bản sửa |
|---|---|---|
| G1 — trạng thái/quyền phiên | [JWT strategy](../backend/src/modules/auth/strategies/jwt.strategy.ts) chỉ lấy claim: LOCKED/đổi role/xóa user chưa chặn request kế tiếp | Nạp user/role/status hiện tại hoặc cơ chế tương đương: LOCKED→403, đã xóa→401, role mới quyết định quyền ngay; token giả vẫn 401 |
| G2 — mật khẩu tạm | [UsersService](../backend/src/modules/users/users.service.ts) đặt cờ nhưng [AuthController](../backend/src/modules/auth/auth.controller.ts) chưa có change-password; user tiếp tục gọi nghiệp vụ | Allowlist và change-password như mục 1; đổi hash/cờ và rotation nguyên tử, không bỏ cờ qua refresh |
| G3 — duyệt/publish/public gate | [ArtworksService](../backend/src/modules/artworks/artworks.service.ts) list lọc APPROVED nhưng detail thiếu; create/update chưa chặn publish. [Trace](../backend/src/modules/production-batches/production-batches.service.ts) chỉ lọc publicVisible | Publish cần owner ACTIVE + workshop APPROVED; PENDING vẫn soạn DRAFT. List/detail PUBLISHED+APPROVED; trace thêm publicVisible; thu hồi duyệt chặn lần đọc kế tiếp |
| G4 — scope allocation | [AllocationsController](../backend/src/modules/allocations/allocations.controller.ts) kiểm quyền RFQ, [service](../backend/src/modules/allocations/allocations.service.ts) trả mọi allocation kèm bid/workshop: invited artisan đọc phần xưởng khác | Artisan chỉ thấy allocation của xưởng mình; BUYER owner/ADMIN thấy toàn RFQ; serializer không lộ dữ liệu xưởng khác |
| G5 — privacy ảnh | [main](../backend/src/main.ts) static public/cache 30 ngày; [Cloudinary](../backend/src/storage/cloudinary-storage.provider.ts) public; trace/include còn URL/key. Ẩn batch chưa thu hồi byte | Gate, private delivery, serializer/cache, quota/validator và cleanup mục 4; direct URL cũ không bypass; buyer không tự có quyền proof private |
| G6 — RFQ chưa hoàn chỉnh | [RFQ](../backend/src/modules/rfqs/rfqs.service.ts), [bid](../backend/src/modules/bids/bids.service.ts), [allocation](../backend/src/modules/allocations/allocations.service.ts): ba handler 501; update DRAFT/bid withdraw/progress chưa đủ khóa và đồng bộ | Bỏ 501 bằng owner/invitation/state validation; BUYER accept+phân bổ; CAS toàn aggregate và rollback theo workflows; không coi JWT/DTO qua được là nghiệp vụ đã an toàn |

Orders còn phải triển khai quyền/giá/kho/idempotency/payment/expiry theo [workflows](workflows.md), ngoài sáu mã gap của module hiện có. Numeric CHECK tại DB và FK bảo vệ dữ liệu không thay được các guard/service này.

## 6. Bộ nghiệm thu chọn lọc

Tất cả 16 nhóm dưới đây **Chưa chạy API/nghiệm thu đích**. Dùng BUYER B1/B2, ARTISAN A1/A2 mỗi người một xưởng, ADMIN; RFQ mời cả hai xưởng và variant chỉ mời A1; parent công khai/private, Order đủ trạng thái và tồn kho=1. Seed hiện chưa tạo đủ RFQ/bid/allocation, nên phải chuẩn bị fixture riêng.

Reset fixture giữa biến thể; body/UUID hợp lệ khi kiểm quyền. Mỗi lần chạy ghi commit, môi trường, ngày, HTTP và snapshot DB/storage; che token/PII. Một nhóm chỉ đạt khi mọi biến thể đã chạy. Concurrency dùng barrier/hai transaction thật, không lấy test tuần tự hoặc mock làm bằng chứng tranh khóa.

| Nhóm | Thao tác và điều phải chứng minh | Trạng thái |
|---|---|---|
| SEC-01 JWT/role | Route bảo vệ: thiếu/sai/hết hạn token → 401; đúng token sai role → 403; sửa role localStorage không tăng quyền; ADMIN không gọi artisan/buyer route | Chưa chạy |
| SEC-02 Rotation | Refresh hợp lệ cấp phiên mới, token cũ/logout không dùng lại; refresh song song cùng token không tạo nhiều phiên hợp lệ; DB không lưu token thô | Chưa chạy |
| SEC-03 Hiệu lực quyền | JWT cấp trước LOCKED/đổi role/xóa user: request kế tiếp theo G1; login/refresh LOCKED → 403; không đợi JWT hết hạn | Chưa chạy |
| SEC-04 Mật khẩu tạm | G2 chặn nghiệp vụ 403, allowlist hoạt động; mật khẩu sai 401; đổi thành công xóa cờ/thu hồi refresh cũ/cấp phiên mới, không lộ hash | Chưa chạy |
| SEC-05 IDOR/parent | A2 sửa/xóa/upload tài nguyên A1; step/ảnh đúng UUID nhưng sai parent; B2 RFQ B1. Từ chối đúng scope, không DB/file side effect | Chưa chạy |
| SEC-06 Mass assignment | Field ngoài DTO như owner/approval/giá/tổng/paidAt/storage key → 400; actor/giá/thời điểm do server. Không lộ hash/stack, storage/idempotency key hoặc token ngoài response auth được phép | Chưa chạy |
| SEC-07 Public gate | Đổi từng PUBLISHED/APPROVED/publicVisible; list/detail/trace thống nhất G3. Owner soạn DRAFT được, publish trái điều kiện bị chặn | Chưa chạy |
| SEC-08 Scope RFQ | B1/ADMIN xem toàn RFQ; A1/A2 chỉ allocation của mình; uninvited bị chặn. BUYER owner accept, ADMIN/ARTISAN không accept | Chưa chạy |
| SEC-09 RFQ atomic | Send/edit CAS; submit duplicate; withdraw-vs-accept; hai accept; progress/terminal và đồng bộ allocation. Một kết quả hợp lệ, lỗi rollback toàn aggregate | Chưa chạy |
| SEC-10 Checkout | Client giả giá/owner, nhiều xưởng/item trùng, điều kiện bán sai; tồn 1, hai buyer đua. Chỉ một đơn, kho không âm; lỗi item sau rollback cả đơn/kho | Chưa chạy |
| SEC-11 Replay Orders | Thiếu/key sai → 400; cùng buyer/key/canonical payload → 200 cùng đơn, khác payload → 409; UUID case/item order/trim tương đương; timeout sau commit không giảm kho lại | Chưa chạy |
| SEC-12 Hủy/tiền/hạn | Hủy-vs-confirm/payment, lặp hủy/worker không hoàn kho hai lần; PAID/REFUNDED chặn hủy. COD chỉ ghi thực thu DELIVERED; chuyển khoản khớp tổng/reference; hạn 24h, rà soát 48h và legacy null đúng workflows | Chưa chạy |
| SEC-13 Upload đầu vào | Biên 5 MiB/5 file, RFQ 1; MIME/signature giả, hỏng/animation, cạnh 399/400/6000/6001 và 20 MP; vượt quota cùng parent bằng hai request; đúng mã lỗi, không nhận một phần | Chưa chạy |
| SEC-14 Private read | Owner/ADMIN/invited RFQ đúng scope; buyer có allocation vẫn không đọc proof private. Tắt gate/thu hồi invitation/ref cũ, JWT lỗi, conditionalGET/directURL không bypass; private,no-store | Chưa chạy |
| SEC-15 Storage recovery | Lỗi variant/DB; crash trước/sau commit; replace/delete/cascade; restart queue và lease. Giữ ảnh có reference, dọn orphan đủ 3 variant, không mất ảnh cũ khi replace lỗi; quá budget → 429 | Chưa chạy |
| SEC-16 DB/FK | SQL bỏ qua DTO vẫn chặn số âm/quantity 0/NaN; nullable/biên hợp lệ; migration lỗi rollback, lịch sử giữ nguyên. Xóa tranh có OrderItem → 409 và không dọn ảnh khi DB chưa xóa | Chưa chạy |

## 7. Bằng chứng và phạm vi còn lại

Ngày **09/12/2026** đã chạy `npm test -- test/numeric-constraints.spec.ts` từ backend: **39/39 đạt** trên PGlite trong bộ nhớ, không kết nối database dự án. [Suite SQL](../backend/test/numeric-constraints.spec.ts) kiểm 12 CHECK, biên, nullable, INSERT/UPDATE và rollback migration. Ngày **11/12/2026**, lần cấu hình Prisma/NestJS chạy lại toàn bộ unit test **62/62 đạt**, gồm suite SQL này; áp đủ bốn migration lên PostgreSQL local và đọc catalog xác nhận 16 bảng/21 FK/12 CHECK, xem [bằng chứng database](database.md#7-bằng-chứng-kiểm-tra-và-giới-hạn).

[Ba smoke e2e](../backend/test/app.e2e-spec.ts) ngày 11/12 đạt **3/3** với PostgreSQL local: health truy vấn DB, thiếu JWT trên route bảo vệ trả 401 và input đăng ký sai trả 400. Đây là kiểm tra kết nối/wiring cơ bản, chưa bao phủ mọi biến thể của SEC-01/06/16 hoặc các nhóm nghiệm thu khác; giữ bảng trên ở trạng thái Chưa chạy cho toàn nhóm.

[Unit test xóa artwork](../backend/src/modules/artworks/artworks.service.spec.ts) dùng mock; [test Cloudinary provider](../backend/src/storage/cloudinary-storage.provider.spec.ts) không xác nhận private delivery thật. Chưa có bằng chứng nghiệm thu đầy đủ API/RBAC/IDOR, PostgreSQL 16 nhiều session, worker expiry hoặc private proxy trong tài liệu này. Không đổi case thành Pass từ Prisma validate, CHECK hợp lệ hoặc việc spec tồn tại.

Backend triển khai guard/transaction/private media và thu bằng chứng; frontend đồng bộ token/form/version/ảnh và UX lỗi; tài liệu/database theo dõi constraint và kết quả. Malware scan chuyên dụng, audit nâng cao, load test nâng cao, cổng thanh toán/hoàn tiền/đổi trả tự động ngoài MVP; ownership, decode ảnh, quota, CAS, cleanup bền vững và private gate vẫn bắt buộc.
