# Checklist bảo mật — RBAC, ownership, IDOR và nghiệm thu D6

**Mốc đối chiếu:** mã nguồn repo tại commit `983dfa9` trên nhánh làm việc `Huyen/db-design`. Tài liệu này hoàn thành phần thiết kế case D1; **không phải báo cáo test đã chạy hoặc xác nhận hệ thống đã an toàn**. Tất cả case bên dưới có trạng thái **Chưa chạy**. Không tạo fixture, gọi API, chạy migration hay thay mã ứng dụng khi soạn tài liệu này.

Đọc cùng [chỉ mục tài liệu](../README.md), [ma trận RBAC](RBAC.md) và [workflow](../database/WORKFLOW.md). Khi ZIP và repo khác nhau, D1 lấy hành vi repo làm baseline: đăng ký BUYER hoặc ARTISAN; ARTISAN mới là PENDING; ADMIN không tự vượt các route chỉ ARTISAN/BUYER; BUYER là actor của accept kèm phân bổ; token hiện truyền qua JSON/Bearer và lưu phía client, không giả định đã dùng cookie HttpOnly.

## Rà soát nguồn ngày 09/12/2026

Đối chiếu source tại `02e202d`: giữ nguyên **64 case D1** và mốc baseline lịch sử; snapshot D6 ngày 05/12 có **45 case**. Checklist hiện tại bổ sung ORD-18 và RFQ-D6-06 thành **47 case D6**, cùng **5 case hậu review** ở cuối tài liệu. Tất cả các case trong checklist vẫn **Chưa chạy**; rà soát source không thay kết quả API, concurrency hoặc PostgreSQL 16.

- [AppModule](../../backend/src/app.module.ts) chưa đăng ký Orders; send/submit/accept RFQ vẫn trả 501. G1–G6 còn là việc triển khai theo [quyết định D6](../database/D6_DECISIONS.md), không phải chính sách chưa chốt.
- [StorageModule](../../backend/src/storage/storage.module.ts) đã chọn được Local hoặc Cloudinary theo cấu hình. [Cloudinary provider](../../backend/src/storage/cloudinary-storage.provider.ts) hiện trả URL public, chưa áp dụng private delivery/gate D6; có provider không đồng nghĩa UPL/private đã đạt. Upload vẫn tối đa 10 ảnh/request và mặc định 10 MiB/file tại [cấu hình hiện tại](../../backend/src/storage/upload.config.ts).
- [Review ràng buộc số ngày 07/12](../database/NUMERIC_CONSTRAINTS.md) bổ sung **12 CHECK tại DB** cho tồn kho, số lượng, giá/tiền và `NaN`; đây là migration thứ tư, giữ 16 bảng/21 FK. [ArtworksService.remove](../../backend/src/modules/artworks/artworks.service.ts) đã bắt FK `P2003` khi xóa tranh có trong đơn hàng, trả 409 và chỉ dọn ảnh sau khi xóa DB thành công. Bộ case hậu review đối chiếu hai thay đổi này; các bộ test tự động sẵn có được dẫn riêng, không tự chuyển trạng thái case API thành Pass.

## Cách đọc và điều kiện kiểm thử sau này

- **Baseline D1:** kết quả suy ra từ mã tại commit `983dfa9`, cần chạy kiểm chứng trên commit được chọn trước khi ghi nhận Pass/Fail. **Gap:** baseline chưa thỏa mục tiêu bảo mật nêu trong dòng hoặc trong phần việc tiếp theo. Việc ghi nhận gap không đổi chính sách repo thành chính sách ZIP; quyết định xử lý đã chốt nằm trong phần D6.
- **501:** handler chưa cài nghiệp vụ. Có thể xác định route cần JWT/vai trò nào, nhưng **không kết luận ownership, invitation hay transaction đã được kiểm tra** khi request đi tới handler và nhận 501.
- Mọi request dùng tiền tố `/api`; `{id}` là UUID đúng định dạng của fixture, `{slug}` và `{batchCode}` là giá trị thực của fixture. Dùng body hợp lệ và reset fixture giữa các case để lỗi DTO hoặc trạng thái trước đó không che mất kiểm tra quyền. UUID sai định dạng là case validation 400 riêng, không thay case IDOR với UUID hợp lệ.
- Khi kiểm tra từ chối mutation, ngoài HTTP status phải đối chiếu dữ liệu trước/sau: không đổi owner, nội dung, ảnh, invitation, bid hay allocation; không sinh file/bản ghi mới ngoài ý muốn. Phần kiểm tra race, rollback, version và upload định dạng/dung lượng thuộc D6–7.
- `401` cho thiếu/sai/hết hạn JWT trên route bảo vệ; `403` cho JWT hợp lệ sai vai trò. Ownership dùng `findFirst` theo owner thường trả `404`; RFQ detail/status có nhánh `403` rõ ràng. Không ép mọi lỗi IDOR thành một status khác với code hiện có.
- Fixture là đặc tả dữ liệu cần chuẩn bị riêng trong môi trường kiểm thử; seed hiện tại chưa có B2, A3 và **không tạo RFQ, invitation, bid hoặc allocation**, nên không giả định seed đã đủ chạy checklist. Không dùng dữ liệu thật hoặc production, không ghi access/refresh token hay mật khẩu thật vào báo cáo. Khi chạy sau này, ghi ngày, commit, môi trường, kết quả thực tế và bằng chứng đã che token; giữ trạng thái Chưa chạy cho case chưa thực hiện.

## Bộ fixture D1

| Mã | Actor hoặc dữ liệu cần chuẩn bị |
|---|---|
| O / X | O: không gửi Authorization. X: JWT bị sửa payload/chữ ký, JWT hết hạn hoặc chuỗi không hợp lệ; tách từng biến thể khi chạy. |
| ADM | User ADMIN, ACTIVE, token do backend cấp hợp lệ. |
| B1 / B2 | Hai user BUYER, ACTIVE, ID và phiên khác nhau. B1 sở hữu nhóm R1; B2 sở hữu nhóm R2. |
| A1 / A2 | Hai user ARTISAN, ACTIVE. A1 sở hữu W1 APPROVED; A2 sở hữu W2 APPROVED; cả hai xưởng có tọa độ để kiểm bản đồ. |
| A3 / W3 | ARTISAN PENDING. Biến thể đầu chưa có xưởng; sau đó tạo W3 PENDING. Biến thể W3-R là cùng loại dữ liệu với approvalStatus REJECTED. Reset trạng thái giữa case duyệt/từ chối. |
| TMP | Tài khoản ADM cấp với mustChangePassword=true, role ARTISAN, ACTIVE; chuẩn bị xưởng riêng nếu case cần gọi nghiệp vụ của xưởng. |
| T1 / T1-D / T2 / T3 | T1: PUBLISHED thuộc W1; T1-D: DRAFT thuộc W1; T2: PUBLISHED thuộc W2; T3: PUBLISHED thuộc W3 hoặc W3-R. Mỗi tranh có slug riêng. |
| L1 / L1-H / L2 / L3 | L1: batch publicVisible=true của T1; L1-H: false của T1; L2: batch của T2; L3: true của T3 hoặc T1-D để kiểm public gate. Có batchCode riêng. |
| S1 / S1-B / S2 | S1 và S1-B thuộc L1; S2 thuộc L2. Có ảnh IS1 thuộc S1 và IS2 thuộc S2. IW1/IW2 là ảnh W1/W2; IT1/IT2 là ảnh T1/T2. |
| R1-D / R2-D | RFQ DRAFT của B1/B2, version=0; dùng bản độc lập cho mỗi case sửa/hủy. |
| R1-S | RFQ SENT của B1; chỉ W1 được mời, W2 không được mời. Dùng cho case invited/uninvited và 501 submit. |
| R1-B | RFQ BIDDING của B1; mời W1/W2; bid BD1 của W1 và BD2 của W2 đều SUBMITTED. |
| R1-A / AL1 / AL2 | RFQ ACCEPTED của B1; mời W1/W2; hai bid ACCEPTED tương ứng có allocation AL1 của W1 và AL2 của W2, ban đầu ASSIGNED. Mỗi quan hệ RFQ → invitation/bid → allocation đúng FK. |
| N-P / N-D | Tin đã xuất bản và tin nháp; do ADM tạo, slug khác nhau. |
| Biến thể phiên | Sau khi cấp token hợp lệ: đổi user sang LOCKED, đổi role, hoặc xóa user không bị FK khác chặn. Đổi/xóa fixture bằng cơ chế chuẩn bị môi trường kiểm thử có kiểm soát; đây không phải API cấp quyền cho client. |

Body mẫu hợp lệ dùng trong các bảng: workshop `{"name":"Xưởng D1"}`; artwork `{"title":"Tranh D1","theme":"Sinh hoạt"}`; RFQ `{"title":"Yêu cầu D1","quantity":10}`; step `{"kind":"PRINTING","title":"In tranh","occurredAt":"2026-12-01T08:00:00.000Z"}`; bid `{"unitPrice":100000,"offeredQuantity":10,"leadDays":7}`. Thêm đúng ID/version của fixture khi endpoint yêu cầu. Multipart dùng field `images` với một ảnh hợp lệ; D1 chỉ xét quyền và liên kết parent.

## AUTH — xác thực, vai trò và trạng thái tài khoản

| Case ID | Actor / fixture | Request hoặc thao tác | Baseline và mục tiêu cần đối chiếu | Trạng thái |
|---|---|---|---|---|
| AUTH-01 | O, rồi X | `GET /auth/me` và `GET /admin/users` | 401 cho từng biến thể không có/sai/hết hạn JWT; không lộ danh sách user. [JWT guard](../../backend/src/common/guards/jwt-auth.guard.ts#L16). | Chưa chạy |
| AUTH-02 | B1; chỉ sửa role trong localStorage hoặc body/query | `GET /admin/users` với token B1 còn nguyên | 403; dữ liệu role phía FE không thay token đã ký. Không coi việc FE ẩn nút là bằng chứng RBAC. [Roles guard](../../backend/src/common/guards/roles.guard.ts#L17). | Chưa chạy |
| AUTH-03 | X | Sửa claim `role` thành ADMIN mà không ký hợp lệ, gọi `GET /admin/users` | 401 do chữ ký JWT sai; khác AUTH-02 là token đã bị sửa. | Chưa chạy |
| AUTH-04 | O; email mới mỗi lần | `POST /auth/register` với body hợp lệ, lần lượt role BUYER và ARTISAN | 201; BUYER=ACTIVE, ARTISAN=PENDING, phản hồi không có passwordHash. Đây là policy repo, không chuyển thành BUYER-only. [Register DTO](../../backend/src/modules/auth/dto/register.dto.ts#L20), [service](../../backend/src/modules/auth/auth.service.ts#L47). | Chưa chạy |
| AUTH-05 | O | Đăng ký body hợp lệ nhưng role ADMIN; lặp với role không hợp lệ hoặc thiếu role | 400 cho từng biến thể; không tạo tài khoản ADMIN. Không dùng email/password sai để chứng minh case role. | Chưa chạy |
| AUTH-06 | O | Đăng ký có thêm `id`, `status`, `mustChangePassword` hoặc `passwordHash` | 400 vì field ngoài DTO; không nhận quyền/trạng thái do client tự gửi. [Validation toàn cục](../../backend/src/main.ts#L17). | Chưa chạy |
| AUTH-07 | B1, A3, user LOCKED | `POST /auth/login` với thông tin đúng; sai mật khẩu là biến thể riêng | ACTIVE và PENDING đều được login 200 theo code; LOCKED trả 403; sai thông tin 401. Phản hồi có token và public user, không có passwordHash. [Login](../../backend/src/modules/auth/auth.service.ts#L66). | Chưa chạy |
| AUTH-08 | B1 | `GET /auth/me` | 200 chỉ user theo `sub` của JWT; không có passwordHash. Không có tham số chọn user khác. [me](../../backend/src/modules/auth/auth.service.ts#L105). | Chưa chạy |
| AUTH-09 | B1, phiên refresh hợp lệ | `POST /auth/refresh`, sau đó `POST /auth/logout` với token vừa cấp | Refresh 200; refresh cũ đã revoked dùng lại 401; logout 204; refresh đã logout dùng lại 401. Kiểm DB chỉ lưu hash, không token thô. Các ca race/rotation song song để D6–7. [Refresh/logout](../../backend/src/modules/auth/auth.service.ts#L80). | Chưa chạy |
| AUTH-10 | User LOCKED sau khi có refresh token | `POST /auth/refresh` | 403 theo code khi session còn hợp lệ nhưng user LOCKED. Không suy rộng kết quả này sang access token. | Chưa chạy |
| AUTH-11 | B1 hoặc A1 có access token cấp trước khi bị LOCKED/đổi role | Gọi lại route trước đây được phép, ví dụ `GET /rfqs/mine` hoặc `GET /artworks/mine` | **Gap G1:** JWT strategy vẫn lấy role từ claim, không nạp user/status hiện tại; route có thể tiếp tục 200 khi dữ liệu fixture còn tồn tại. Mục tiêu xử lý phiên bị khóa/đổi quyền cần code follow-up, không ghi nhận đã chặn. [JWT strategy](../../backend/src/modules/auth/strategies/jwt.strategy.ts#L18). | Chưa chạy |
| AUTH-12 | Token hợp lệ của user fixture vừa xóa thành công | `GET /auth/me`; đối chiếu riêng `GET /rfqs/mine` | **Gap G1:** `/auth/me` dự kiến 404 vì findUniqueOrThrow → P2025 được filter map 404; không phải 401 từ JWT. Route list RFQ chỉ lọc buyerId có thể 200 danh sách rỗng. [me](../../backend/src/modules/auth/auth.service.ts#L105), [filter](../../backend/src/common/filters/prisma-exception.filter.ts#L18). | Chưa chạy |
| AUTH-13 | ADM, B1, A1 | ADM `POST /admin/users` body hợp lệ; B1/A1 lặp; ADM `PATCH /admin/users/{id}/status` | ADM tạo 201, trả mustChangePassword=true, không passwordHash; B1/A1 403. ADM đổi status 200; ID không tồn tại 404. [Users controller](../../backend/src/modules/users/users.controller.ts#L25), [service](../../backend/src/modules/users/users.service.ts#L53). | Chưa chạy |
| AUTH-14 | TMP | Login, rồi gọi route ARTISAN hợp lệ của TMP | **Gap G2:** mustChangePassword=true được lưu/trả về nhưng chưa có chặn nghiệp vụ hay luồng đổi mật khẩu bắt buộc. Baseline vẫn 200 với route đọc thuộc quyền. Không đánh dấu tính năng bắt buộc đổi mật khẩu đã hoàn tất. | Chưa chạy |

## ROLE — kiểm tra server, không suy ra ADMIN có mọi quyền

| Case ID | Actor / fixture | Request hoặc thao tác | Baseline và mục tiêu cần đối chiếu | Trạng thái |
|---|---|---|---|---|
| ROLE-01 | B1, B2, A1, A2, A3 | `GET /admin/users`, `GET /admin/workshops`, `GET /admin/news` | 403 cho tất cả non-ADMIN, kể cả ARTISAN PENDING. ADM gọi cùng route 200. [Users](../../backend/src/modules/users/users.controller.ts), [workshops](../../backend/src/modules/workshops/workshops.controller.ts#L107), [news](../../backend/src/modules/news/news.controller.ts#L47). | Chưa chạy |
| ROLE-02 | B1, ADM | `POST /artworks`, `POST /batches`, `PATCH /allocations/{AL1}/status` với body hợp lệ | 403 do chỉ ARTISAN; ADMIN không có override ngầm. A1 kiểm ownership tại các case OWN/CHAIN bên dưới. | Chưa chạy |
| ROLE-03 | A1, ADM | `POST /rfqs`, `PATCH /rfqs/{R1-D}`, `GET /rfqs/{R1-B}/bids` | 403 do chỉ BUYER; ADMIN không tự sửa RFQ hoặc xem danh sách bid qua route BUYER. ADMIN xem RFQ detail/allocations theo các case riêng. | Chưa chạy |
| ROLE-04 | B1, ADM | `GET /rfqs/invited`, `GET /bids/mine`, `PATCH /bids/{BD1}/withdraw` | 403 do chỉ ARTISAN; không dùng đường dẫn `/rfqs/invitations` từ ZIP. [RFQ controller](../../backend/src/modules/rfqs/rfqs.controller.ts#L43), [bids](../../backend/src/modules/bids/bids.controller.ts). | Chưa chạy |
| ROLE-05 | O; body cố ý không hợp lệ | `POST /artworks` | 401 trước validation body; với B1 sai role là 403. Case này không chứng minh DTO đúng; dùng AUTH-06/BODY cho validation. | Chưa chạy |

## OWN — xưởng, tác phẩm, batch và quan hệ lồng nhau

| Case ID | Actor / fixture | Request hoặc thao tác | Baseline và mục tiêu cần đối chiếu | Trạng thái |
|---|---|---|---|---|
| OWN-01 | A1, A2 | `GET /workshops/me`, `GET /artworks/mine`, `GET /batches` | 200 chỉ xưởng/tranh/batch theo user JWT; danh sách A1 không chứa dữ liệu W2 và ngược lại. [Own workshop](../../backend/src/modules/workshops/workshops.service.ts#L92), [artworks](../../backend/src/modules/artworks/artworks.service.ts#L61), [batches](../../backend/src/modules/production-batches/production-batches.service.ts#L64). | Chưa chạy |
| OWN-02 | A3 chưa có xưởng | `GET /workshops/me`; `POST /workshops/me` body mẫu; lặp POST | GET 200 không có hồ sơ; service trả null, hình thức body cần kiểm chứng runtime, không mặc định JSON null. Tạo 201, ownerId=A3 từ JWT, approvalStatus=PENDING; tạo lần hai 409. Đây không phải test race một user tạo hai xưởng. | Chưa chạy |
| OWN-03 | A1, A2 | `PATCH /workshops/me` body `{"name":"Tên mới D1"}` | 200 chỉ đổi xưởng của actor; không có route artisan chọn workshop ID khác. Xưởng bên kia không thay đổi. | Chưa chạy |
| OWN-04 | A1, rồi A2 | `PATCH /artworks/{T1}` body `{"title":"Tranh đổi D1"}`; `DELETE /artworks/{T1}` trên fixture reset | A1 200/204; A2 404 cho cả sửa/xóa; ID UUID không tồn tại cũng 404. [requireOwnArtwork](../../backend/src/modules/artworks/artworks.service.ts#L127). | Chưa chạy |
| OWN-05 | A1 | `POST /batches` body `{"artworkId":"{T1}","quantity":10}`; đổi sang T2 | T1 tạo 201; T2 trả 404, không tạo batch cho tranh xưởng khác. [Create batch](../../backend/src/modules/production-batches/production-batches.service.ts#L73). | Chưa chạy |
| OWN-06 | A1, A2 | `GET /batches/{L1}`, `PATCH /batches/{L1}` body `{"quantity":12}`, `GET /batches/{L1}/qr` | A1 lần lượt 200, 200, 200 PNG; A2 404 cho từng route, dù L1 công khai qua route trace. Private API và public trace là hai quyền khác nhau. [Own batch](../../backend/src/modules/production-batches/production-batches.service.ts#L151). | Chưa chạy |
| OWN-07 | A1, rồi A2 | `POST /batches/{L1}/steps` body step mẫu | A1 201 với batchId=L1; A2 404, không thêm công đoạn vào batch của A1. | Chưa chạy |
| OWN-08 | A1 | `PATCH /batches/{L1}/steps/{S1}` và DELETE tương ứng; reset fixture mỗi lần | 200/204 cho đúng parent; S1 thuộc L1. [Own step](../../backend/src/modules/production-batches/production-batches.service.ts#L160). | Chưa chạy |
| OWN-09 | A1, A2 | A1 thay stepId bằng S2 dưới L1; A2 dùng đúng cặp L1/S1; thử PATCH và DELETE | Mọi biến thể 404: kiểm cả ownership batch lẫn stepId thuộc parent, không chỉ kiểm ID từng tài nguyên. Không thay đổi S1/S2. | Chưa chạy |
| OWN-10 | A1 | `POST /workshops/me/images`, `POST /artworks/{T1}/images`, `POST /batches/{L1}/steps/{S1}/images` với một ảnh hợp lệ | 201; ảnh/bản ghi chỉ gắn vào đúng W1/T1/S1. D1 không xác nhận MIME, kích thước hay rollback file. | Chưa chạy |
| OWN-11 | A1 | Upload ảnh vào T2; vào cặp L2/S2; vào L1/S2 | 404 cho từng biến thể; không sinh ảnh/bản ghi gắn sang parent của A2. Guards/interceptor có thể nhận multipart trước service, nên cần kiểm dữ liệu/file sau request. | Chưa chạy |
| OWN-12 | A1 | `DELETE /workshops/me/images/{IW2}`; `DELETE /artworks/{T1}/images/{IT2}` | 404, ảnh W2/T2 vẫn tồn tại. Lặp với IW1/IT1 đúng parent trả 204 trên fixture riêng. [Workshop image](../../backend/src/modules/workshops/workshops.service.ts#L148), [artwork image](../../backend/src/modules/artworks/artworks.service.ts#L116). | Chưa chạy |
| OWN-13 | A3 với W3 PENDING hoặc W3-R | `POST /artworks` body mẫu kèm `"status":"PUBLISHED"`; `POST /batches` cho T3 | **Gap G3:** ARTISAN role + có xưởng là đủ cho service hiện tại; dự kiến 201 dù chưa APPROVED. PENDING không bị cấm đăng nhập. Ghi nhận baseline này; mục tiêu giới hạn publish/trace cần chốt và làm follow-up. | Chưa chạy |
| OWN-14 | ADM, rồi A1/B1 | `PATCH /admin/workshops/{W3}/review` body `{"approvalStatus":"APPROVED"}`; reset rồi thử REJECTED | ADM 200; APPROVED đồng thời đặt owner ACTIVE. A1/B1 403. REJECTED đổi trạng thái xưởng nhưng không tự khóa owner trong code. [Review](../../backend/src/modules/workshops/workshops.service.ts#L180). | Chưa chạy |

## CHAIN — RFQ, invitation, bid và allocation

| Case ID | Actor / fixture | Request hoặc thao tác | Baseline và mục tiêu cần đối chiếu | Trạng thái |
|---|---|---|---|---|
| CHAIN-01 | B1, B2 | `POST /rfqs` body mẫu; `GET /rfqs/mine` | Tạo 201, buyerId lấy từ JWT; GET 200 chỉ RFQ của actor, không lẫn R1/R2. [RFQ service](../../backend/src/modules/rfqs/rfqs.service.ts#L34). | Chưa chạy |
| CHAIN-02 | B1, B2, ADM | `GET /rfqs/{R1-D}` | B1 và ADM 200; B2 403. UUID không tồn tại 404. Không đồng nhất case detail 403 với update owner-scoped 404. [findOne](../../backend/src/modules/rfqs/rfqs.service.ts#L114). | Chưa chạy |
| CHAIN-03 | A1, A2 trên R1-S | `GET /rfqs/{R1-S}`, `GET /rfqs/invited` | A1 detail 200, không có danh sách invitation của xưởng khác; R1-S có trong list A1. A2 detail 403, list 200 không chứa R1-S vì chưa được mời. | Chưa chạy |
| CHAIN-04 | B1, B2 | `PATCH /rfqs/{R1-D}` body `{"title":"Yêu cầu sửa D1"}` | B1 200; B2 404; không thể đổi RFQ người khác. B1 sửa R1-S trả 409 do không còn DRAFT, là workflow chứ không phải IDOR. [Update](../../backend/src/modules/rfqs/rfqs.service.ts#L53). | Chưa chạy |
| CHAIN-05 | B1, B2, ADM | `PATCH /rfqs/{R1-D}/status` body `{"version":0,"status":"CANCELLED"}` trên fixture reset | B1/ADM 200; B2 403; RFQ UUID không tồn tại 404. A1 gọi route này 403 do role. D1 dùng version đúng, không tuyên bố đã test khóa lạc quan. [changeStatus](../../backend/src/modules/rfqs/rfqs.service.ts#L75). | Chưa chạy |
| CHAIN-06 | B1, B2 | `GET /rfqs/{R1-B}/bids` | B1 200 với bid của RFQ mình; B2 404. ADM/A1 403 do route chỉ BUYER. [listForRfq](../../backend/src/modules/bids/bids.service.ts#L33). | Chưa chạy |
| CHAIN-07 | A1, A2 | `GET /bids/mine`; `PATCH /bids/{BD1}/withdraw` với BD1 SUBMITTED | List 200 chỉ bid của xưởng actor; A1 withdraw 200, A2 404. Bid đã ACCEPTED/REJECTED/WITHDRAWN trả 409 cho owner. [Withdraw](../../backend/src/modules/bids/bids.service.ts#L58). | Chưa chạy |
| CHAIN-08 | B1, B2, ADM, A1/A2 được mời | `GET /rfqs/{R1-A}/allocations` | B1/ADM 200; B2 403. **Gap G4:** invited artisan cũng 200 nhưng service trả toàn bộ AL1/AL2 kèm bid/workshop, chưa scope theo xưởng. Không coi việc đã kiểm quyền RFQ là đủ giới hạn dữ liệu allocation. [Controller](../../backend/src/modules/allocations/allocations.controller.ts#L30), [list](../../backend/src/modules/allocations/allocations.service.ts#L36). | Chưa chạy |
| CHAIN-09 | A2 không được mời trên R1-S | `GET /rfqs/{R1-S}/allocations` | 403 qua kiểm quyền xem RFQ, dù RFQ có thể chưa có allocation. Dùng uninvited fixture, không dùng danh sách rỗng của RFQ được mời để chứng minh bị chặn. | Chưa chạy |
| CHAIN-10 | A1, A2 | `PATCH /allocations/{AL1}/status` body `{"status":"IN_PRODUCTION"}` | A1 200; A2 404 qua chuỗi allocation → bid → workshop. ADM/B1 403 do role. Kiểm bước lùi/nhảy status và đồng bộ RFQ để phần workflow/D6–7, không suy ra từ case ownership. [Update status](../../backend/src/modules/allocations/allocations.service.ts#L48). | Chưa chạy |

### Ba handler 501 — chỉ kiểm được lớp JWT/vai trò và DTO hiện có

Mỗi dòng là nhóm biến thể độc lập; ghi kết quả riêng khi chạy. UUID và body phải hợp lệ để đến được handler. 501 không có nghĩa non-owner được phép gửi RFQ, chào giá hoặc phân bổ; nó có nghĩa service chưa thực hiện kiểm tra đó.

| Case ID | Actor / fixture | Request | Baseline và phần chưa xác minh | Trạng thái |
|---|---|---|---|---|
| STUB-01 | O; rồi A1/ADM | `POST /rfqs/{R1-D}/send` body `{"version":0,"workshopIds":["{W1}"]}` | O 401; A1/ADM 403. Chỉ xác nhận thiết kế route yêu cầu BUYER. | Chưa chạy |
| STUB-02 | B1 owner; B2 non-owner; UUID RFQ không tồn tại | Cùng request send ở STUB-01 | Cả ba dự kiến **501** khi qua DTO; owner, trạng thái RFQ, workshop APPROVED và invitation chưa được kiểm tại service. [send](../../backend/src/modules/rfqs/rfqs.service.ts#L61). | Chưa chạy |
| STUB-03 | O; rồi B1/ADM | `POST /rfqs/{R1-S}/bids` body bid mẫu | O 401; B1/ADM 403. Chỉ xác nhận route yêu cầu ARTISAN. | Chưa chạy |
| STUB-04 | A1 invited; A2 uninvited; A3 chưa có xưởng; UUID RFQ không tồn tại | Cùng request submit bid | Đều dự kiến **501** khi qua DTO; chưa xác minh workshop owner, invitation, RFQ SENT/BIDDING, hay bid duy nhất. [submit](../../backend/src/modules/bids/bids.service.ts#L21). | Chưa chạy |
| STUB-05 | O; rồi A1/ADM | `POST /rfqs/{R1-B}/accept` body `{"version":0,"items":[{"bidId":"{BD1}","allocatedQuantity":10}]}` | O 401; A1/ADM 403. BUYER là actor accept+phân bổ theo repo; không chuyển quyền sang ADMIN vì ZIP. | Chưa chạy |
| STUB-06 | B1 owner; B2 non-owner; UUID RFQ không tồn tại; bid thuộc RFQ khác | Cùng request accept với từng fixture | Đều dự kiến **501** nếu DTO hợp lệ; chưa xác minh owner, bid cùng RFQ, tổng phân bổ, quyền ghi và atomicity. [accept](../../backend/src/modules/allocations/allocations.service.ts#L22). | Chưa chạy |

## BODY — không lấy ID/quyền nhạy cảm từ client

| Case ID | Actor / fixture | Request hoặc thao tác | Baseline và mục tiêu cần đối chiếu | Trạng thái |
|---|---|---|---|---|
| BODY-01 | A1 | `POST/PATCH /workshops/me` body hợp lệ có thêm ownerId=A2, approvalStatus=APPROVED hoặc approvedById | 400 từng biến thể do field ngoài DTO; không đổi owner hoặc tự duyệt. Body không có field giả thì owner vẫn là A1. | Chưa chạy |
| BODY-02 | A1 | `POST /artworks` hoặc `PATCH /artworks/{T1}` có workshopId=W2, id=T2 hoặc ownerId=A2 | 400; DTO không nhận các field đó. Trường status là field hợp lệ hiện có, không gộp vào danh sách field bị cấm; xem OWN-13. | Chưa chạy |
| BODY-03 | B1 | `POST /rfqs` hoặc PATCH R1-D có buyerId=B2, status=ACCEPTED hay version tự chèn | 400 cho field ngoài Create/UpdateRfqDto; buyerId từ JWT. Route `/status`, `/send`, `/accept` có DTO version riêng, không dùng body create để suy quyền các route đó. | Chưa chạy |
| BODY-04 | A1 | `PATCH /batches/{L1}` có artworkId=T2; `POST /batches/{L1}/steps` hoặc `PATCH /batches/{L1}/steps/{S1}` có batchId=L2 | 400; không đổi liên kết parent qua body. Riêng POST batch nhận artworkId hợp lệ nhưng phải qua requireOwnArtwork, xem OWN-05. | Chưa chạy |
| BODY-05 | A1/B1 đúng role cho từng endpoint 501 | Submit bid có workshopId=W2; send có buyerId=B2; accept có rfqId khác trong body | 400 trước handler vì field lạ. Kết quả này chỉ chứng minh DTO không nhận field giả, không thay chứng minh ownership của request body hợp lệ đang 501. | Chưa chạy |
| BODY-06 | ADM | `POST /admin/news` có authorId=B1 | 400; bỏ field giả rồi tạo 201, authorId=ADM theo JWT. [News create](../../backend/src/modules/news/news.service.ts#L49). | Chưa chạy |

## PUBLIC — route công khai và ranh giới dữ liệu

| Case ID | Actor / fixture | Request hoặc thao tác | Baseline và mục tiêu cần đối chiếu | Trạng thái |
|---|---|---|---|---|
| PUBLIC-01 | O, rồi X | `GET /health`, `/workshops`, `/workshops/map`, `/artworks`, `/news` | 200 khi DB/fixture đáp ứng; @Public bỏ JWT guard, nên token lỗi không buộc 401 trên các route này. Không gửi JWT cũng là truy cập hợp lệ. [Public decorator](../../backend/src/common/decorators/public.decorator.ts), [guard](../../backend/src/common/guards/jwt-auth.guard.ts#L16). | Chưa chạy |
| PUBLIC-02 | O, W1/W2/W3/W3-R | List/map workshop; `GET /workshops/{slug}` | List/map chỉ APPROVED; W3/W3-R detail 404; W1/W2 200. Map cần có tọa độ. Không dùng thiếu tọa độ để kết luận xưởng bị ẩn vì approval. [Public workshops](../../backend/src/modules/workshops/workshops.service.ts#L29). | Chưa chạy |
| PUBLIC-03 | O, T1/T1-D/T3 | List artwork; `GET /artworks/{slug}` | T1 list/detail 200; T1-D không xuất hiện, detail 404. **Gap G3:** T3 PUBLISHED thuộc xưởng chưa duyệt bị loại khỏi list nhưng detail slug vẫn 200 vì thiếu approval filter. [List/detail](../../backend/src/modules/artworks/artworks.service.ts#L23). | Chưa chạy |
| PUBLIC-04 | O, N-P/N-D | `GET /news`, `GET /news/{slug}` | List chỉ published; N-P detail 200, N-D và slug không tồn tại 404. Admin list vẫn được xem nháp khi có ADM. [News service](../../backend/src/modules/news/news.service.ts#L18). | Chưa chạy |
| PUBLIC-05 | O, L1/L1-H | `GET /public/trace/{batchCode}` | L1 200; L1-H và code không tồn tại 404. Kiểm phản hồi không trả passwordHash hay auth session; chỉ select fullName của owner. Public policy hiện theo batch, không có publicVisible riêng ở step. [Trace](../../backend/src/modules/production-batches/production-batches.service.ts#L32). | Chưa chạy |
| PUBLIC-06 | O, L3 | Trace batch public của artwork DRAFT hoặc xưởng PENDING/REJECTED | **Gap G3/G5:** baseline 200 nếu batch publicVisible=true; trace chưa kiểm PUBLISHED/APPROVED. Không diễn giải publicVisible là đã áp dụng cả approval gate của gallery. | Chưa chạy |
| PUBLIC-07 | A1 tạo batch mới rồi O đọc trace | `POST /batches` body hợp lệ không có publicVisible; sau đó GET trace | Baseline tạo 201 và publicVisible mặc định **true** theo schema repo, trace dự kiến 200. Không lấy default=false của ZIP. Cần nhận diện hệ quả public từ lúc tạo khi chốt policy follow-up. [Batch schema](../../backend/prisma/schema.prisma#L275). | Chưa chạy |
| PUBLIC-08 | O, URL ảnh có sẵn từ L1 | Đặt L1.publicVisible=false bằng thao tác owner hợp lệ; gọi lại trace và URL `/uploads/...` đã biết | **Gap G5:** trace 404 nhưng static URL file còn tồn tại vẫn có thể 200, không qua JWT/ownership. D1 không tuyên bố ẩn batch đã thu hồi quyền đọc ảnh. [Static assets](../../backend/src/main.ts#L25). | Chưa chạy |
| PUBLIC-09 | O | Mở `/api/docs` và asset upload tồn tại | Swagger/static được cấu hình riêng ngoài controller nghiệp vụ; baseline công khai. Không đưa hai bề mặt này vào kết luận “mọi route mặc định cần JWT” mà thiếu ngoại lệ. Quyết định hạn chế ở môi trường triển khai thuộc follow-up nếu nhóm yêu cầu. | Chưa chạy |

## Gap có chủ đích ghi nhận và công việc tiếp theo

| Gap | Bằng chứng hiện tại | Việc cần xử lý tiếp, không nhận là đã sửa trong D1 |
|---|---|---|
| G1 — hiệu lực quyền và trạng thái phiên | JwtStrategy chỉ dùng claims; login/refresh chặn LOCKED nhưng request access token không đọc lại user. AUTH-11/12. | TV3 chốt cách nạp user/status/role hiện tại hoặc thu hồi/version phiên, phản hồi khi user bị khóa/xóa/đổi role; thêm test tương ứng. Giữ tên LOCKED của repo. |
| G2 — mustChangePassword | UsersService.create gán true nhưng chưa có luồng/chặn bắt buộc. AUTH-14. | TV3 và TV1 thiết kế rồi triển khai đổi mật khẩu và giới hạn phiên cần đổi; chưa đánh dấu yêu cầu này được bảo đảm chỉ vì có cột DB. |
| G3 — approval và public gate | Own-workshop chỉ kiểm owner; detail artwork/trace không đồng nhất filter gallery. OWN-13, PUBLIC-03/06. | Nhóm chốt quyền soạn nháp/publish/trace khi PENDING, REJECTED hoặc thu hồi duyệt; TV3 đồng bộ điều kiện ở mọi đường đọc/ghi liên quan. Không cấm mọi hoạt động của PENDING nếu chưa có quyết định, vì họ cần tạo hồ sơ xưởng. |
| G4 — đọc allocation của xưởng khác | Controller cho invited artisan qua RFQ check, listForRfq trả mọi allocation kèm bid/workshop. CHAIN-08. | Chốt dữ liệu artisan được xem; nếu chỉ phần xưởng mình thì scope query và response theo workshop. Thêm fixture hai xưởng đã được mời để bắt lỗi đọc chéo. |
| G5 — privacy batch và ảnh | Trace chỉ theo cờ batch, step không có cờ; upload phục vụ tĩnh và batch mặc định public. PUBLIC-05–08. | Chốt ảnh minh chứng có cần private thật không. Nếu có, thiết kế cơ chế cấp quyền URL/stream và thu hồi/cache; nếu không, tài liệu phải nói cờ batch chỉ ẩn API trace, không bảo mật URL ảnh. |
| G6 — send/submit/accept | Ba service trả NotImplementedException. STUB-01–06. | TV3 triển khai ownership/invitation/workflow theo [RBAC](RBAC.md) và [workflow](../database/WORKFLOW.md), sau đó mới có thể chuyển các case từ 501 sang kết quả nghiệp vụ. Không tự giao ADMIN accept/phân bổ trái baseline. |

Upload loại file/MIME thực, dung lượng, số lượng, pixel limit, xử lý lỗi và rollback storage; locking/CAS/transaction, request đồng thời, RFQ edit-vs-send/bid withdraw-vs-accept; schema freeze và DB constraints chi tiết được bàn giao sang **D6–7**. D1 chỉ kiểm thiết kế ranh giới quyền và ghi rõ chỗ chưa thực thi, không bổ sung code/test automation, cookie, rate limiting hay luồng đơn trực tiếp từ ZIP.

## Tiêu chí hoàn thành D1 về tài liệu

Thiết kế D1 có bộ actor A/B, parent-child và dữ liệu public/private; ma trận RBAC và workflow liên kết tới checklist này; mỗi case có request, baseline/gap hoặc 501, HTTP status dự kiến và trạng thái chạy riêng. Người review có thể xác định case nào kiểm guard, case nào kiểm ownership, case nào chưa có implementation. **Hoàn thành thiết kế D1 không đồng nghĩa các case Pass hoặc các gap đã được khắc phục.**

## D6 — bộ case nghiệm thu đích, chưa chạy

**Mốc thiết kế: 05/12/2026; bổ sung độ phủ ngày 09/12/2026.** Toàn bộ **64 case D1 phía trên được giữ làm baseline lịch sử**, kể cả các kết quả dự kiến có gap/501. **47 case D6** dưới đây gồm 45 case snapshot gốc và hai case bổ sung; kiểm hợp đồng đích sau khi triển khai Tuần 2, không thay kết quả dự kiến D1 bằng khẳng định đã sửa. Mọi case vẫn **Chưa chạy**. Không có kết quả runtime, xác nhận nhóm hay security sign-off trong tài liệu này.

Nguồn đích: [RBAC D6](RBAC.md#9-d6--quyết-định-đích-cho-triển-khai-tuần-2), [API contract](../api/API_CONTRACT.md), [upload](../api/UPLOAD_SPEC.md), [transaction/locking](../database/TRANSACTION_LOCKING.md). Phân công: **TV3 Backend** triển khai và thu bằng chứng API/transaction; **TV1 Frontend** tích hợp auth/upload/order và UX lỗi; **TV2 DB/tài liệu** đối chiếu schema, constraint, traceability và kết quả ghi nhận. Người chạy ghi riêng commit, môi trường, ngày, biến thể và bằng chứng đã che thông tin nhạy cảm trước khi đổi trạng thái từng case.

### Fixture và cách chạy D6

Tiếp tục dùng actor/parent D1, bổ sung O1 của B1/W1 và O2 của B2/W2; mỗi case có bản độc lập ở trạng thái nêu trong dòng, paymentStatus=UNPAID nếu không ghi khác. Artwork bán T1/T2: PUBLISHED, xưởng APPROVED, saleEnabled=true, displayPrice hợp lệ và stock rõ ràng; có fixture stockQuantity=1. Tạo bản COD và BANK_TRANSFER, đơn đã PAID/REFUNDED, đơn PENDING có expiresAt ở trước/sau đồng hồ kiểm thử, CONFIRMED BANK_TRANSFER có expiresAt để kiểm tra 24h thanh toán và 48h grace. Không chạy job bằng cách sửa giờ máy production.

Payload Order hợp lệ theo API contract; shippingFee server=30000. Dùng key riêng cho case, trừ khi cố ý replay. Trong case concurrency, dùng barrier để các request đọc/cạnh tranh cùng fixture; lưu requestId, HTTP, ID đơn và snapshot DB/storage trước/sau. Không chấp nhận test tuần tự làm bằng chứng cho race. Kiểm cả side effect và số bản ghi/file/kho; 4xx không đủ chứng minh rollback. Vì Orders chưa có controller ở baseline, 404 hiện tại của route planned **không phải Pass cho case đích**; ba handler RFQ hiện trả 501 cũng vậy.

### D6-GAP — nghiệm thu đúng G1–G5

| Case ID | Actor / thao tác đích | Kết quả phải đạt sau triển khai | Trạng thái |
|---|---|---|---|
| D6-GAP-01 | A1 có JWT hợp lệ, sau đó bị LOCKED; gọi `GET /api/artworks/mine` và mutation hợp lệ | 403 ngay request kế tiếp; không mutation. Login/refresh của user LOCKED vẫn 403. Không cần đợi access JWT hết hạn. G1. | Chưa chạy |
| D6-GAP-02 | JWT hợp lệ của user vừa xóa thành công; gọi `/api/auth/me` và route bảo vệ trước đây được phép | 401 ở kiểm tra user hiện tại, không còn 200 rỗng hoặc 404 từ handler như D1. Không lộ tài nguyên. G1. | Chưa chạy |
| D6-GAP-03 | JWT A1 còn claim ARTISAN, DB đã đổi role BUYER; gọi artisan route rồi buyer route đúng quyền hiện tại | Artisan route 403; quyết định role lấy từ DB. Không thể sửa localStorage/claim unsigned để lấy quyền khác; JWT sửa chữ ký vẫn 401. Refresh rotation/logout không bị bỏ cơ chế cũ. G1. | Chưa chạy |
| D6-GAP-04 | TMP mustChangePassword=true: gọi API nghiệp vụ trực tiếp; `POST /api/auth/change-password` body `{currentPassword,newPassword}` (newPassword 8–72), rồi gọi lại | API nghiệp vụ 403 trước khi đổi; me/logout/refresh/change-password dùng được, refresh không bỏ cờ. Đổi mật khẩu hợp lệ 200 `{user,accessToken,refreshToken}`, xóa cờ, thu hồi refresh session cũ và cấp một session mới; sau đó nghiệp vụ đúng quyền dùng được. FE hướng tới luồng này; không lấy chuyển trang làm bằng chứng backend. Route hiện planned. G2. | Chưa chạy |
| D6-GAP-05 | O: list/detail artwork và trace với PUBLISHED/APPROVED, DRAFT, workshop PENDING/REJECTED; đổi visibility giữa các lần đọc | Cùng điều kiện ở list/detail: PUBLISHED + APPROVED. Trace thêm batch.publicVisible=true. Chỉ nhóm đủ điều kiện 200; detail/trace còn lại 404. Thu hồi approval không để slug/trace đọc lọt. G3. | Chưa chạy |
| D6-GAP-06 | A3 PENDING tạo hồ sơ và artwork DRAFT của mình; thử tạo/PATCH PUBLISHED khi workshop chưa APPROVED hoặc owner chưa ACTIVE | Hồ sơ/DRAFT hợp lệ tạo 201; publish 403 và không đổi status. Khi cả APPROVED + ACTIVE mới được publish theo quyền owner; LOCKED vẫn bị chặn bởi G1. G3. | Chưa chạy |
| D6-GAP-07 | R1-A mời cả W1/W2, có AL1/AL2; A1/A2, B1, ADM gọi `GET /api/rfqs/{R1-A}/allocations` | A1 chỉ AL1, A2 chỉ AL2, không kèm dữ liệu bid/workshop của xưởng kia; B1/ADM thấy cả hai. Artisan không được mời vẫn bị từ chối như RFQ gate. G4. | Chưa chạy |
| D6-GAP-08 | `GET /api/proof-images/{IS1}?variant=...` bằng A1, ADM, A2/B1/O; lặp với batch private, DRAFT hoặc workshop chưa duyệt | A1/ADM 200 cho proof private; A2/B1/O chỉ 200 khi cả ba public gate đúng, còn lại 404. Buyer có allocation không tự được xem private. JWT có gửi nhưng sai → 401; variant sai allowlist 400. G5. | Chưa chạy |

### ORD — giá, ownership, khóa kho, hủy và idempotency

| Case ID | Actor / request đích | Kết quả phải đạt sau triển khai | Trạng thái |
|---|---|---|---|
| ORD-01 | B1 `POST /api/orders`, thêm unitPrice/lineTotal/totalAmount/shippingFee vào payload hoặc item hợp lệ | 400 cho từng field ngoài DTO theo strict whitelist; không tạo đơn, giữ key hay giảm kho. Không âm thầm tin giá client hoặc bỏ field giả rồi tạo đơn. | Chưa chạy |
| ORD-02 | B2 đọc/hủy O1; A2 đọc/confirm/process/ship/deliver/cancel/payment O1 qua các route đúng role; ADM đọc detail | Mọi request đúng role nhưng foreign owner → 404; O1 không thay đổi. ADMIN được GET detail 200 theo quyền rõ ràng, còn route chỉ BUYER/ARTISAN → 403. Không suy quyền mutation từ quyền đọc. | Chưa chạy |
| ORD-03 | B1 và B2 đồng thời đặt cùng artwork stock=1 bằng key khác nhau | Chính xác một 201 và một 409; một Order/OrderItem, kho cuối 0, không âm và không Order dở dang. Chạy với hai transaction thực cạnh tranh. | Chưa chạy |
| ORD-04 | B1 đồng thời gửi hai cancel O1 PENDING/UNPAID với expectedStatus=PENDING; sau đó replay cancel | Một lần chuyển CANCELLED, cả lần lặp thấy CANCELLED trả 200 cùng ID; cancelledAt/cancelReason không bị ghi lại, kho chỉ tăng một lần. Kiểm owner trước quy tắc replay. | Chưa chạy |
| ORD-05 | B1 cancel expectedStatus=PENDING đua với A1 confirm cùng O1 PENDING | Chính xác một transition commit 200, loser 409 khi trạng thái đã thay đổi; kết quả chỉ CONFIRMED hoặc CANCELLED. Nếu hủy thắng thì restock một lần; nếu confirm thắng thì không restock. | Chưa chạy |
| ORD-06 | B1 tạo đơn thiếu `Idempotency-Key`, key rỗng, có khoảng trắng/ký tự ngoài `[A-Za-z0-9._:-]` hoặc dài >128; đối chiếu key hợp lệ dài 1 và 128 | Biến thể sai 400 không side effect; biên hợp lệ được xử lý bình thường (201 nếu tạo mới). Key phân biệt hoa/thường, không trim; không sinh key ngẫu nhiên thay client để che việc thiếu header. | Chưa chạy |
| ORD-07 | B1 gửi cùng key + payload hợp lệ hai lần; thay giá artwork hoặc trạng thái Order rồi replay | Đầu 201, replay 200 cùng ID/snapshot giá/phí, không giảm kho lần hai; không so fingerprint với giá hiện tại. B2 có thể dùng cùng chuỗi key trong namespace buyer khác. | Chưa chạy |
| ORD-08 | B1 dùng lại key đã tạo nhưng đổi item/quantity/address/paymentMethod trong payload | 409 cho payload khác sau chuẩn hóa; không tạo đơn khác, không đổi order gốc hoặc kho. Client gửi requestFingerprint/idempotencyKey trong body → 400. | Chưa chạy |
| ORD-09 | Ngắt nhận response sau khi request tạo Order đã commit; B1 retry cùng key/payload | Retry 200 đúng order đã commit, không nhân đôi Order/Item/giảm kho. Phân biệt timeout sau commit với lỗi rollback trước commit bằng snapshot DB. | Chưa chạy |
| ORD-10 | Tạo Order nhiều item, item sau không đủ kho hoặc ép lỗi ghi sau bước giữ kho | 409 cho thiếu kho; mọi lỗi rollback giữ toàn bộ kho, không Order/Item hoặc key thành công dở dang. Sau khi sửa điều kiện, retry key cũ có thể tạo mới 201. | Chưa chạy |
| ORD-11 | B1 checkout hai workshop, ID trùng, quantity sai; riêng tranh không PUBLISHED, không saleEnabled, giá ≤0 hoặc workshop chưa APPROVED | Khác workshop/ID trùng/quantity sai 400; điều kiện bán không thỏa 409; tài nguyên không có 404. Mọi biến thể không đổi kho. | Chưa chạy |
| ORD-12 | B1 owner cancel các bản O1 UNPAID ở PENDING rồi CONFIRMED; A1 owner cancel PENDING/CONFIRMED rồi PROCESSING | B1 chỉ PENDING được 200; DB đã CONFIRMED với token cũ PENDING → 409. A1 chỉ PENDING/CONFIRMED được 200; DB đã PROCESSING với token cũ CONFIRMED → 409. ExpectedStatus thiếu/sai enum/ngoài tập actor → 400, stale trong tập → 409. | Chưa chạy |
| ORD-13 | ADM kiểm tra thực tế rồi gọi `/api/admin/orders/{O1}/cancel` với từng trạng thái, reason hợp lệ; riêng SHIPPING xác minh khả năng thu hồi hàng/hoàn tồn trước khi gọi; lặp thiếu/blank/>500 ký tự | PENDING/CONFIRMED/PROCESSING/SHIPPING + UNPAID và expectedStatus đúng → 200/restock một lần; reason sai 400 kể cả replay. SHIPPING chưa xác minh thì quy trình chưa gọi action/hoàn kho; không coi reason là bằng chứng carrier tự động. DB đã DELIVERED hoặc PAID/REFUNDED → 409 với token hợp lệ; CANCELLED replay 200 không restock. Đây là quyền route admin rõ ràng, không mở override route khác. | Chưa chạy |
| ORD-14 | Chạy expiry job hai lần và hai worker đồng thời với PENDING/UNPAID trước, đúng, sau hạn xác nhận; thêm đơn legacy expiresAt=null | Chỉ PENDING UNPAID có expiresAt khác null đã đến mới bị CANCELLED; trước hạn và legacy thiếu hạn giữ nguyên, không tự suy/backfill deadline. Restock đúng một lần. Job đua confirm/cancel chỉ một transition commit, không ghi đè trạng thái mới; PAID/REFUNDED không tự hủy. | Chưa chạy |
| ORD-15 | O1 BANK_TRANSFER: confirm PENDING, xác nhận hạn buyer 24h và chạy worker sau grace 48h; kiểm tra thời điểm ngay trước/tại/sau ranh giới | ARTISAN đặt được hạn thanh toán 24h từ confirmedAt; payment confirmation được chấp nhận trong 48h tiếp theo, bị 409 tại/sau deadline+48h. Worker chỉ hủy CONFIRMED UNPAID từ đúng mốc đó và restock một lần; PAID không bị hủy. | Chưa chạy |
| ORD-16 | B1 đặt 2 item với giá decimal có 2 số lẻ; so Order/Item, sửa giá tranh sau tạo; thử tổng vượt Decimal(14,2) | Giá/lineTotal là snapshot server; shippingFee=30000; totalAmount=sum(lineTotal)+shippingFee, serialize tiền đúng contract. Giá sau tạo không đổi đơn cũ; tổng không lưu được → 400 và rollback. | Chưa chạy |
| ORD-17 | Hai request B1 đồng thời cùng key/payload; lặp với cùng key nhưng payload khác | Cùng payload: đúng một 201, request còn lại 200 cùng Order sau giải quyết unique conflict; khác payload: một tạo 201, request không khớp 409. Chỉ một Order và một lần giảm kho; không trả raw Prisma/unique error. | Chưa chạy |
| ORD-18 | B1 tạo đơn rồi replay cùng key với thứ tự item đảo, UUID đổi hoa/thường, khoảng trắng hai đầu trường nhận hàng và note thiếu/null/rỗng sau trim; đối chiếu thay đổi nội dung thực | Các payload cùng canonical JSON theo locking trả 200 cùng Order, không trừ kho lại. Khác nội dung sau chuẩn hóa trả 409 IDEMPOTENCY_CONFLICT. Key vẫn phân biệt hoa/thường và không trim theo ORD-06; fingerprint không chứa giá/phí/deadline do server cấp. | Chưa chạy |

### PAY — chỉ chủ xưởng xác nhận tiền thực thu

| Case ID | Actor / request đích | Kết quả phải đạt sau triển khai | Trạng thái |
|---|---|---|---|
| PAY-01 | A1 kiểm giao dịch ngân hàng thực tế ngoài hệ thống, gọi `POST /api/artisan/orders/{O1}/payment` cho BANK_TRANSFER CONFIRMED với `{receivedAmount,reference}`, amount bằng total gồm phí | 200, UNPAID→PAID và paidAt ghi cùng transaction; sau đó process hợp lệ. Receipt log bền vững có actor/order/method/amount/reference/time/correlation, không nhân đôi replay; không mô tả bấm xác nhận là ngân hàng tự động xác minh. | Chưa chạy |
| PAY-02 | BANK_TRANSFER CONFIRMED/UNPAID gọi process; payment receivedAmount sai hoặc thiếu mã tham chiếu; sau đó thử cancel đơn PAID/REFUNDED | process 409 khi chưa PAID; số tiền không khớp/thiếu mã tham chiếu bắt buộc 400, không ghi paidAt. Mọi cancel actor/job từ PAID/REFUNDED bị chặn; không tự chuyển REFUNDED hoặc hoàn tiền. | Chưa chạy |
| PAY-03 | A1 xác nhận COD ở PENDING/CONFIRMED/PROCESSING/SHIPPING rồi DELIVERED | Trước DELIVERED 409 không ghi tiền; deliver chỉ đổi trạng thái giao. COD DELIVERED, receivedAmount khớp → 200 PAID + paidAt atomic. | Chưa chạy |
| PAY-04 | B1, ADM, A2 gọi payment O1; A1 gửi thêm paidAt/paymentStatus tùy ý | B1/ADM 403 do route ARTISAN; A2 404 do foreign workshop. Field hệ thống 400; không thể tự khai thời điểm/status thanh toán. | Chưa chạy |
| PAY-05 | BANK_TRANSFER CONFIRMED/UNPAID: A1 xác nhận PAID đua với A1 hoặc ADM cancel có expectedStatus=CONFIRMED | Chỉ một điều kiện UNPAID còn khớp được commit; loser 409. Không có kết quả vừa PAID vừa CANCELLED/restock. Kiểm DB, kho và paidAt/cancelledAt. Job expiry không được đụng CONFIRMED; không dựng fixture PENDING để gọi bank payment trái policy. | Chưa chạy |
| PAY-06 | A1 lặp payment đơn đã PAID kể cả đã PROCESSING; vẫn gửi đúng số tiền và mã tham chiếu ngân hàng bắt buộc; thử với REFUNDED/CANCELLED | PAID replay 200 cùng bản ghi, paidAt giữ nguyên sau kiểm owner/body; không đòi nguồn CONFIRMED lại. Số tiền sai/thiếu mã tham chiếu vẫn 400. REFUNDED/CANCELLED hoặc state không được phép 409; không tạo giao dịch/refund tự động. | Chưa chạy |
| PAY-07 | BANK_TRANSFER CONFIRMED/UNPAID: A1 ghi nhận transfer sau hạn 24h nhưng trước expiresAt+48h; thử lại đúng tại và sau grace deadline | Lần trong grace 200/PAID sau khi A1 đối chiếu thực tế; tại/sau deadline 409 và không ghi receipt/paidAt. Job không hủy trước deadline; từ deadline trở đi hủy UNPAID và restock một lần. Backend không xác minh timestamp tiền vào ngân hàng. | Chưa chạy |

### UPL — upload thực, private media và rollback

| Case ID | Actor / thao tác đích | Kết quả phải đạt sau triển khai | Trạng thái |
|---|---|---|---|
| UPL-01 | Owner upload 5 MiB đúng biên và >5 MiB; 5 file rồi 6 file/request; RFQ 1 rồi 2 ảnh | Ảnh/filecount đúng biên được xét tiếp; vượt byte hoặc count → 413, không ghi file/bản ghi. Thiếu images/body/version bắt buộc → 400. Không dùng giới hạn runtime cũ 10 MiB/10 file làm kết quả đích. | Chưa chạy |
| UPL-02 | Đổi extension/MIME header để giả JPEG/PNG/WebP; gửi SVG/GIF hoặc actual MIME khác header | 415 actual format không hỗ trợ/MIME mismatch, không ghi file; xác minh signature và decode, không chỉ tin Content-Type hay đuôi file. | Chưa chạy |
| UPL-03 | Ảnh hỏng/animation, mỗi cạnh 399/400/6000/6001, tổng pixel đúng 20 MP rồi vượt | Decode/malformed/animation và vi phạm dimension/pixel → 422; biên hợp lệ được xét tiếp. Không để parser cấp phát ảnh vượt giới hạn; không có file mới khi lỗi. | Chưa chạy |
| UPL-04 | Owner có workshop/artwork gần tổng 10 ảnh, step gần tổng 6; hai upload đồng thời vượt tổng | Chỉ số lượng còn trong quota được commit, request vượt → 409; tổng cuối không vượt 10/10/6. RFQ chỉ một ảnh hiện hành; giới hạn được kiểm lại khi commit. | Chưa chạy |
| UPL-05 | A1 upload ảnh T2, step S2 dưới L1 hoặc ảnh parent không thuộc mình | 404, không sinh file/variant/DB record dù multipart đã nhận dữ liệu. Xác minh quan hệ parent-child đủ chuỗi và cleanup staging. | Chưa chạy |
| UPL-06 | Owner upload/thay ảnh hợp lệ; ép lỗi storage hoặc DB giữa các bước, sau đó retry | Storage lỗi 502, DB lỗi theo mapping contract; không giữ entity trỏ file thiếu hoặc file mồ côi sau cleanup/retry. Ảnh cũ còn dùng được khi replace thất bại; không xóa ảnh cũ trước commit. | Chưa chạy |
| UPL-07 | B1 POST RFQ reference-image DRAFT với version đúng; B2 thử; B1 dùng stale version hoặc đua send | Thành công 201 chỉ một reference hiện hành; B2 404; stale/state đổi → 409, không thay ảnh sau send. URL/reference cũ sau replace → 404, không đọc được bytes cũ. | Chưa chạy |
| UPL-08 | GET RFQ reference-image với ref hiện hành bằng B1/ADM/A1 invited rồi B2/A2 uninvited/O; thử gửi URL tùy ý làm reference | Owner buyer/admin/invited artisan 200; B2/A2 404; O hoặc JWT sai/hết hạn 401. Không public, không trả provider URL/raw storage path. URL ngoài bị từ chối 400, backend không fetch URL client (kiểm không có outbound request). | Chưa chạy |
| UPL-09 | Lưu URL proof và ETag, ẩn batch/thu hồi approval rồi GET/conditional GET; thử raw `/uploads/`; gửi nhiều request quá ngân sách | Request mất quyền trả 404, không 200/304 từ cache cũ. Proof private không có static URL công khai/cache 30 ngày; response private `private, no-store`. Rate budget vượt → 429 và không ghi file; theo giới hạn cụ thể trong UPLOAD_SPEC. | Chưa chạy |

### RFQ-D6 — thay ba 501 và giữ BUYER accept + phân bổ

| Case ID | Actor / request đích | Kết quả phải đạt sau triển khai | Trạng thái |
|---|---|---|---|
| RFQ-D6-01 | B1 send DRAFT version đúng tới workshop APPROVED; B2 thử; lặp với stale version/state hoặc xưởng không phù hợp | Owner hợp lệ 201, tạo invitations + SENT/version+1 atomically; foreign owner/ID không có 404, stale/state hoặc xưởng chưa APPROVED 409; UUID/body sai 400. Không còn 501 và không invitation dở dang. G6. | Chưa chạy |
| RFQ-D6-02 | A1 invited gửi bid SENT/BIDDING; A2 uninvited; gửi hai bid cùng workshop/RFQ và RFQ sai trạng thái | Hợp lệ 201; không được mời 403, state/duplicate 409; RFQ thiếu 404, body sai 400; không bid lạc RFQ. Bid đầu và SENT→BIDDING atomic, unique RFQ+workshop xử lý thành lỗi nghiệp vụ. G6. | Chưa chạy |
| RFQ-D6-03 | B1 accept BIDDING version đúng; thử bid khác RFQ, WITHDRAWN, item trùng, lượng vượt offered hoặc tổng khác quantity; ADM/A1 thử | Chỉ BUYER owner hợp lệ 201; bid accepted/rejected + allocations ASSIGNED + RFQ ACCEPTED/version+1 cùng transaction. Item trùng/body sai 400; bid khác RFQ/không SUBMITTED/vượt offered/tổng sai hoặc stale 409; non-owner 404; ADMIN/ARTISAN 403. Không ghi một phần hoặc tạo route ADMIN allocations. G6. | Chưa chạy |
| RFQ-D6-04 | B1 đồng thời PATCH RFQ DRAFT và send bằng version cùng nguồn | Chỉ một ý định thắng theo CAS/locking trong spec; stale hoặc không còn DRAFT → 409, không gửi snapshot cũ sau khi sửa. Không tạo invitation cho RFQ đã hủy. | Chưa chạy |
| RFQ-D6-05 | A1 withdraw SUBMITTED đua với B1 accept bid đó; hai accept đồng thời cùng version | Một kết quả hợp lệ commit, loser 409; không allocation từ bid đã WITHDRAWN hoặc hai bộ allocation cho một lần accept. RFQ/bid/allocation rollback cùng nhau khi có lỗi. | Chưa chạy |
| RFQ-D6-06 | B1/ADM chuyển RFQ ACCEPTED→IN_PRODUCTION; A1 cập nhật AL1, A2 thử sửa AL1; thử bước lùi/nhảy/đổi terminal, DELIVERED khi AL2 chưa COMPLETED và hủy RFQ ACCEPTED | RFQ→IN_PRODUCTION đồng bộ ASSIGNED→IN_PRODUCTION trong một transaction. Chỉ artisan owner ghi tiến độ khi RFQ IN_PRODUCTION, foreign owner 404; bước sai/state sai 409. Mỗi mutation thành công tăng version RFQ đúng một lần; không tự ghi DELIVERED khi allocation hoàn tất. DELIVERED chỉ hợp lệ khi mọi allocation COMPLETED; hủy từ trạng thái được phép đồng bộ phần việc chưa kết thúc sang CANCELLED. Ép lỗi giữa các bước phải rollback RFQ và con; không trừ/hoàn kho Orders. | Chưa chạy |

### POST-REVIEW — ràng buộc DB và xóa tác phẩm

Các case sau bổ sung theo review ngày 07/12, không thuộc 45 case snapshot D6 gốc. SQL chỉ chạy trên DB kiểm thử riêng với đủ bốn migration; kiểm SQLSTATE/constraint và dữ liệu trước/sau, không dùng phản hồi HTTP để suy ra CHECK đã được áp dụng. Bộ [numeric-constraints.spec.ts](../../backend/test/numeric-constraints.spec.ts) đã có bằng chứng lịch sử **39/39 ngày 07/12 trên PGlite** tại [NUMERIC_CONSTRAINTS](../database/NUMERIC_CONSTRAINTS.md); cần ghi bằng chứng mới khi chạy trên commit/môi trường nghiệm thu. Bộ [artworks.service.spec.ts](../../backend/src/modules/artworks/artworks.service.spec.ts) là unit test với mock, không chứng minh race PostgreSQL hoặc xóa file thực.

**Bằng chứng regression ngày 09/12/2026:** chạy lại `npm test -- test/numeric-constraints.spec.ts` trong `backend/`, **39/39 đạt** trên PGlite trong bộ nhớ, không kết nối database dự án. Kết quả này kiểm suite SQL hiện có; chưa bao phủ mọi biến thể của các case nhóm bên dưới, API hoặc khóa nhiều session PostgreSQL 16, nên giữ trạng thái riêng là Chưa chạy.

| Case ID | Actor / thao tác | Kết quả cần kiểm chứng | Trạng thái |
|---|---|---|---|
| REV-01 | A1 DELETE artwork T1 đã có OrderItem; A2 và ADM gọi cùng route; đối chiếu tranh chưa có OrderItem trên fixture riêng | A1 409 rõ lý do và không xóa tranh/ảnh/file/lịch sử đơn; A2 404, ADM 403. Tranh của A1 không bị FK chặn xóa 204; chỉ dọn file sau khi xóa DB thành công. | Chưa chạy |
| REV-02 | Ép P2003 hoặc lỗi DB khác khi A1 xóa tranh; chạy thêm tranh khóa đồng thời tạo OrderItem và DELETE trong DB kiểm thử | DB từ chối xóa thì không gọi cleanup ảnh. FK ngăn mọi kết quả OrderItem mồ côi kể cả race; nếu đơn giữ tham chiếu thắng thì DELETE trả 409. Lỗi DB khác giữ mapping chuẩn, không đổi mọi lỗi thành “đã có đơn hàng”. Không lấy mock P2003 làm bằng chứng đã chạy race thật. | Chưa chạy |
| DB-01 | INSERT/UPDATE SQL trực tiếp tồn kho âm; quantity 0/âm tại batch, RFQ, bid, allocation và OrderItem; đối chiếu stock=0, quantity=1 | Giá trị vi phạm bị CHECK chặn với SQLSTATE 23514, không lưu dữ liệu một phần; biên hợp lệ được lưu. Ràng buộc áp dụng cả khi bỏ qua DTO/service. | Chưa chạy |
| DB-02 | INSERT/UPDATE SQL trực tiếp displayPrice, unitPrice, lineTotal, shippingFee, totalAmount âm hoặc NaN; đối chiếu 0 và displayPrice=null | Âm/NaN bị CHECK chặn; 0 hợp lệ ở DB và displayPrice được null. Checkout vẫn phải từ chối displayPrice≤0 theo ORD-11 và tính tổng ở server: CHECK không tự bảo đảm tổng bằng tổng dòng cộng phí hoặc đủ tồn. | Chưa chạy |
| DB-03 | Replay migration numeric trên dữ liệu cũ hợp lệ rồi biến thể có quantity=0 hoặc tiền âm/NaN | Dữ liệu hợp lệ giữ giá/tổng/tồn/số lượng; dữ liệu vi phạm làm cả migration rollback, không để lại một phần CHECK và không tự sửa lịch sử. Không dùng db push thay migration; quy trình xử lý migration thất bại theo NUMERIC_CONSTRAINTS. | Chưa chạy |

### Điều kiện ghi nhận kết quả D6

Giữ nguyên ID G1–G6 và ID case khi ghi bằng chứng; một nhóm biến thể chỉ được Pass khi mọi biến thể đã chạy. Không đổi cả bảng thành Pass dựa vào việc file spec tồn tại, Prisma validate thành công hoặc migration được viết. TV1/TV3 nghiệm thu hành vi và lỗi API; TV2 đối chiếu constraint/tài liệu. Malware scan, audit nâng cao, load test nâng cao và hoàn tiền tự động nằm ngoài MVP đã chốt, không dùng phần hoãn để bỏ các kiểm tra ownership, quota, CAS, cleanup và private gate nêu trên. Biên bản duyệt nhóm/Freeze là bằng chứng riêng, cần người tham gia xác nhận thực tế.
