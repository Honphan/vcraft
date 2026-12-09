# Đặc tả upload ảnh D6

**Rà soát/cập nhật: 09/12/2026. Trạng thái: đã chốt thiết kế D6; provider Cloudinary public đã có trong source, chính sách D6/private delivery còn phải triển khai.** Nguồn yêu cầu là [quyết định D6](../database/D6_DECISIONS.md) ngày 05/12 và [hướng dẫn được ghi trong hồ sơ](https://chatgpt.com/share/6b13a773-43ac-83ec-ab95-e93cda025f71); nguồn hành vi hiện tại là backend trong repo. [Snapshot D7](../database/FREEZE_D7.md) giữ bối cảnh lịch sử 05/12. Tài liệu này chọn backend kiểm tra ảnh rồi upload Cloudinary, giữ schema 16 model. Việc có provider trong source không xác nhận cấu hình production, API mới, DB đã migrate, kiểm thử runtime đạt hoặc nhóm đã ký duyệt.

## 1. Phân biệt baseline với đích triển khai

| Chủ đề | Source hiện tại (rà soát 09/12/2026) | Thiết kế D6 phải triển khai |
|---|---|---|
| Nhận file | Multipart field `images`, `multer.memoryStorage()`, tối đa 10 file/request, mặc định 10 MiB/file qua `MAX_UPLOAD_MB` | Vẫn `images`; tối đa 5 file/request, 5 MiB/file; RFQ đúng 1 file |
| Loại ảnh | Lọc `file.mimetype` khai báo JPEG/PNG/WebP; Sharp decode khi chuyển ảnh | Đối chiếu MIME khai báo, signature thực và decode đầy đủ trước Cloudinary; không tin extension |
| Quota/kích thước | Chưa có quota tổng ảnh theo parent hoặc kiểm tra dimension/pixel riêng | Workshop 10, artwork 10, step 6, RFQ 1; kích thước đã xoay 400–6000 px mỗi chiều, tối đa 20 MP |
| Biến thể | WebP quality 80, width 320/800/1600, không phóng lớn | Giữ ba biến thể này, strip metadata nhạy cảm |
| Storage | [StorageModule](../../backend/src/storage/storage.module.ts) chọn `LocalStorageProvider` hoặc `CloudinaryStorageProvider` theo `storage.driver`; Cloudinary hiện chỉ upload/public URL | Cloudinary qua backend; gallery public, proof và RFQ dùng delivery không public |
| Đọc ảnh | [main.ts](../../backend/src/main.ts) phục vụ `/uploads/*` public, cache 30 ngày, immutable | Proof/RFQ qua proxy kiểm quyền; `Cache-Control: private, no-store`; không trả URL Cloudinary private |
| RFQ reference | Chỉ có `referenceImageUrl` do DTO nhận URL, chưa có upload/read route riêng | Thêm POST/GET `/api/rfqs/:id/reference-image`; POST owner DRAFT và CAS version |
| Nhất quán | Ghi file trước `createMany`; chưa compensation/reconciliation. Xóa artwork đã xóa DB trước dọn ảnh gallery, FK OrderItem chặn→409 và giữ ảnh; cleanup proof khi cascade/xóa step còn thiếu | Hai transaction DB ngắn, Cloudinary ở ngoài transaction, cleanup bền vững và đối soát |

Nguồn source hiện tại: [upload config](../../backend/src/storage/upload.config.ts), [image processing](../../backend/src/storage/image-processing.service.ts), [storage provider](../../backend/src/storage/storage.provider.ts), [artworks service](../../backend/src/modules/artworks/artworks.service.ts), [production batches service](../../backend/src/modules/production-batches/production-batches.service.ts). Baseline D1/snapshot D7 dùng local; không dùng nhận định lịch sử đó để kết luận repo hiện chưa có Cloudinary. Mọi chính sách trong các mục còn lại là **đích D6**, trừ đoạn được ghi rõ là hiện hành/baseline.

[Configuration](../../backend/src/config/configuration.ts) nhận `STORAGE_DRIVER=local|cloudinary`; khi không chỉ định, tự chọn cloudinary nếu đủ `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, nếu thiếu thì local. Folder mặc định `vcraft`, có thể cấu hình `CLOUDINARY_FOLDER`. Provider yêu cầu đủ credential khi được chọn; không đưa secret vào API hoặc tài liệu cấu hình thực tế. Provider public hiện chưa gửi delivery type private/authenticated, chưa fetch/stream private; cả local và Cloudinary delete đều log lỗi rồi trả về, chưa đáp ứng durable cleanup D6. `/uploads/*` vẫn được phục vụ public ngay cả khi driver đã đổi; đổi driver không di chuyển hay thu hồi ảnh cũ.

## 2. Giới hạn đầu vào và biến thể

| Thuộc tính | Quy tắc D6 |
|---|---|
| Content-Type request | `multipart/form-data` có boundary hợp lệ; chỉ nhận file ở field `images` |
| Loại ảnh | JPG/JPEG có MIME `image/jpeg`; PNG `image/png`; WebP `image/webp` |
| Dung lượng | Mỗi file 1–5.242.880 byte, tức tối đa **5 MiB**; đúng ngưỡng được nhận |
| Số file/request | 1–5; endpoint RFQ bắt buộc đúng 1, kể cả khi thay ảnh cũ |
| Tổng dữ liệu file/request | Tối đa 25 MiB; còn phải cấu hình giới hạn body, field và overhead multipart tại parser/proxy |
| Kích thước | Sau áp orientation EXIF, **400 ≤ width ≤ 6000**, **400 ≤ height ≤ 6000**, `width × height ≤ 20.000.000` pixel |
| Ảnh tĩnh | Từ chối ảnh nhiều frame/animation; không âm thầm lấy frame đầu |
| Metadata | Xoay đúng hướng, chuyển màu sRGB phù hợp, bỏ EXIF/GPS/XMP/IPTC khỏi ảnh xuất; không lưu bản gốc |
| Tên/key | Server sinh UUID và folder theo parent đã kiểm quyền; không dùng tên gốc, extension, path hoặc publicId do client gửi |

Extension `.jpg`/`.jpeg` không tạo hai MIME khác nhau; `image/jpg` không nằm allowlist. GIF, SVG, PDF, HTML, file rỗng và các định dạng khác không được chấp nhận. Transparency hợp lệ của PNG/WebP được giữ trong ảnh xuất.

Các giá trị D6 là trần enforce ở server; cấu hình triển khai không được vô tình nâng ngưỡng 5 MiB/5 file so với hợp đồng. Repo hiện vẫn có mặc định `MAX_UPLOAD_MB=10`; tài liệu này không đổi biến môi trường hoặc code đó. Khi parent cũ đã vượt quota D6, chặn upload thêm bằng 409 và cho owner dọn ảnh; không tự xóa dữ liệu để đạt quota.

Kiểm tra theo thứ tự: kiểm request/giới hạn byte → đối chiếu MIME khai báo và signature → đọc metadata có giới hạn tài nguyên → kiểm dimension/pixel/frame → decode toàn bộ bằng thư viện ảnh → tạo WebP mới. Cả ba nguồn phải nhất quán: một file PNG khai `image/jpeg` vẫn bị từ chối dù decode được. Không dùng kiểm tra extension hoặc MIME header thay cho kiểm tra nội dung. Decoder phải có giới hạn pixel, thời gian và số tác vụ đồng thời để tránh ảnh nén nhỏ nhưng tốn RAM; metadata hợp lệ chưa chứng minh decode thành công.

| Variant | Width tối đa | Đầu ra |
|---|---|---|
| `thumb` | 320 px | WebP, quality 80 |
| `medium` | 800 px | WebP, quality 80 |
| `large` | 1600 px | WebP, quality 80 |

Giữ aspect ratio, không crop và không phóng lớn. Quy tắc tên nội bộ giữ dạng `${folder}/${serverUuid}-${variant}.webp`. Mỗi ảnh logic chiếm một quota, không tính ba variant là ba ảnh. Không trả thành công nếu thiếu một variant. Mọi file trong cùng request phải hợp lệ trước khi upload bất kỳ file nào lên Cloudinary; không nhận một phần request.

## 3. Endpoint ghi, parent và quota

Các đường dẫn dưới đây gồm prefix `/api`. Ba POST gallery/proof đã có route trong baseline nhưng **chưa thực thi chính sách D6**; POST RFQ là **planned**, hiện chưa có controller/route, không phải một handler TODO 501.

| Endpoint POST | Actor/phạm vi | Số file/request | Tổng ảnh logic đang gắn parent |
|---|---|---|---|
| `/api/workshops/me/images` | ARTISAN, xưởng có `ownerId = JWT.sub` | 1–5 | Tối đa 10/workshop |
| `/api/artworks/:id/images` | ARTISAN, artwork thuộc xưởng của mình | 1–5 | Tối đa 10/artwork |
| `/api/batches/:id/steps/:stepId/images` | ARTISAN, step thuộc đúng batch, batch thuộc artwork của xưởng mình | 1–5 | Tối đa 6/step |
| `/api/rfqs/:id/reference-image` **planned** | BUYER, `rfq.buyerId = JWT.sub`, chỉ DRAFT | Đúng 1 | Tối đa 1/RFQ; thay thế nguyên tử |

Route workshop là **`/workshops/me/images`**, không phải `/workshops/mine/images`. Không nhận ownerId, workshopId, artworkId, stepId, folder, publicId hoặc URL từ body để thay parent của route. ADMIN không có quyền upload thay ARTISAN/BUYER qua các POST này.

JWT/role được kiểm trước nhận file; guard theo parent phải kiểm ownership, chuỗi parent và quota sơ bộ trước xử lý ảnh hoặc gọi storage. Không ghi object Cloudinary rồi mới kiểm quyền. Với request gallery/proof, `currentCount + incomingCount` phải không vượt quota; không tự xóa ảnh cũ để đủ chỗ. Parent không tồn tại hoặc ngoài phạm vi owner trả 404. Đếm và cập nhật phải dùng lock chung trên parent, kể cả upload/delete đồng thời; chỉ `count()` rồi `createMany()` độc lập là chưa đủ.

RFQ POST nhận `images` đúng một file và field text `version` là số nguyên thập phân không âm. Field ngoài hợp đồng trả 400; file thứ hai trả 413. Client không tự ghi `referenceImageUrl`; khi triển khai D6 phải loại quyền ghi trực tiếp field này khỏi Create/UpdateRFQ và chuyển việc thay ảnh sang POST riêng. Đây là thay đổi API dự kiến, chưa thay DTO hiện hành.

Trong transaction hoàn tất RFQ, kiểm lại buyer, DRAFT và `version` hiện hành; CAS bằng `{id, buyerId, status: DRAFT, version: expectedVersion}`, tăng `version` một lần đồng thời cập nhật reference. Stale version hoặc RFQ vừa send/cancel trả 409, không đổi reference đang có và dọn object mới. Lần thay ảnh hợp lệ giữ reference cũ cho tới khi commit, sau đó dọn đủ ba variant cũ. Không xóa ảnh cũ trước khi đã thay reference thành công. RFQ create/update/send và các mutation liên quan cũng phải tuân thủ lock/version chung; helper CAS hiện có không tự sửa race của hàm update DRAFT đang chỉ update theo id.

POST thành công dùng 201, không thêm wrapper `data`: workshop giữ entity workshop kèm images; artwork và step giữ array ảnh của parent; RFQ mới trả entity RFQ với `version` mới và `referenceImageUrl` nội bộ. Với ảnh private, response phải serialize DTO công khai có chọn field, không trả thẳng mọi scalar DB.

## 4. Storage, URL và quyền đọc

### 4.1. Phân loại Cloudinary và dữ liệu trả về

| Ảnh | Delivery lưu trữ | URL trả cho client |
|---|---|---|
| Workshop/artwork gallery | Có thể public, chỉ bản WebP đã xử lý | URL variant Cloudinary public; ngẫu nhiên và không chứa tên người/file gốc |
| Production step proof | Authenticated/private; direct unauthenticated delivery phải bị chặn | `/api/proof-images/:imageId?variant=large` và các variant cùng gate |
| RFQ reference | Authenticated/private, kể cả RFQ đã gửi | `/api/rfqs/:id/reference-image?ref=<serverUuid>&variant=large` |

Chỉ đánh dấu `private` trong tên folder hoặc giấu URL không làm object trở thành private. Provider phải được cấu hình chế độ delivery thực sự không public; chứng minh GET trực tiếp không chữ ký không tải được cả original/variant/derived asset. Không để CDN hoặc transformation public mở đường vòng. Backend fetch có xác thực ở phía server rồi stream byte; không redirect 302 tới URL ký và không trả URL delivery ký/public lâu dài cho proof/RFQ.

Interface `StorageProvider` hiện chỉ có `put`, `delete`, `publicUrl`; chưa có access mode hoặc authenticated fetch/stream. [Cloudinary implementation hiện có](../../backend/src/storage/cloudinary-storage.provider.ts) dùng upload_stream và public URL, chưa thực thi private delivery. Các khả năng private/proxy nêu trên phải mở rộng cả interface/provider và các caller; chỉ chọn `STORAGE_DRIVER=cloudinary` vẫn giữ ngữ nghĩa public hiện tại.

Schema vẫn 16 model. WorkshopImage/ArtworkImage/ProductionStepImage giữ `cloudinaryPublicId` làm base key **nội bộ**. Với proof, sinh image UUID trước khi upload; trường `url` lưu gate URL theo UUID đó. JSON cho proof không được lộ `cloudinaryPublicId`, provider key, URL gốc, URL ký, thư mục private hoặc biến thể đường Cloudinary; các nơi include image trong trace/batch cũng phải qua cùng serializer. Có thể trả `id`, gate `url`, `alt`, `sortOrder` và gate `variants`.

RFQ không có bảng ảnh riêng. D6 chọn tận dụng `referenceImageUrl` hiện có để lưu canonical gate URL gồm `ref` UUID ngẫu nhiên do server cấp. Backend lấy **ref đang lưu trong DB**, kiểm cú pháp chuẩn rồi derive storage base key `rfqs/<rfqId>/<ref>`; không fetch URL tùy ý từ giá trị client và không cho query đổi key/folder. `ref` là định danh phiên bản ảnh, không phải bearer secret hay quyền đọc. GET chỉ nhận `ref` khớp reference hiện hành; ref cũ hoặc chưa gắn vào RFQ trả 404. Điều này tránh URL cũ bỗng hiển thị nội dung ảnh thay thế. Không thêm model thứ 17 để lưu mapping.

`variant` chỉ nhận `thumb`, `medium`, `large`, mặc định `large`; giá trị khác trả 400. Query này không nhận transformation, dimension, folder hoặc remote URL tùy ý. Tên/key Cloudinary và credential không xuất hiện trong JSON, log công khai hoặc thông báo lỗi. URL nội bộ được FE resolve theo origin API, không biến thành URL provider bằng thay chuỗi.

### 4.2. GET proof: gate public và quyền private

**GET `/api/proof-images/:imageId` là route planned.** Đọc lại quan hệ `image → step → batch → artwork → workshop` tại mỗi lần đọc; không tin trạng thái chụp trong URL hoặc request trước.

| Người gọi | Điều kiện cho phép |
|---|---|
| Không JWT | Chỉ khi đồng thời `batch.publicVisible = true`, `artwork.status = PUBLISHED`, `workshop.approvalStatus = APPROVED` |
| ARTISAN có JWT hợp lệ | Owner của workshop chứa proof; hoặc thỏa cả ba gate public |
| ADMIN có JWT hợp lệ | Được cấp quyền đọc private proof rõ ràng trong thiết kế D6; đây là quyền mới cần khai báo, không là override ngầm |
| BUYER/người khác có JWT hợp lệ | Chỉ theo ba gate public; không tự có quyền private proof |

Schema chưa có quan hệ liên kết production batch/step với RFQ hoặc allocation. Vì vậy một buyer có bid/allocation, mua tranh hoặc biết UUID **không được** đọc private proof. Mở quyền buyer trong tương lai cần liên kết/grant kiểm chứng được và quyết định thiết kế bổ sung; không suy quyền từ cùng workshop hoặc artwork.

Không có ảnh hoặc không đủ quyền private trả 404. Request không JWT có thể dùng gate public; **nếu có gửi JWT nhưng sai/hết hạn thì trả 401**, kể cả proof đang public. Cần auth tùy chọn có validate token khi hiện diện; không chỉ gắn `@Public()` rồi dựa vào JWT guard hiện hành, vì guard đó bỏ qua token ở public route.

Public trace chỉ trả gate URL của proof khi cả ba điều kiện public đúng; không trả provider key/URL hoặc raw scalar private. Nếu gate không đúng, trace public phải 404 hoặc loại proof theo chính sách thống nhất trong API; không dựa riêng `publicVisible` rồi lộ URL. D6 chọn **404 cho public trace khi thiếu một trong ba gate**. Owner vẫn dùng endpoint batch có JWT để xem dữ liệu của mình.

### 4.3. GET RFQ reference: luôn cần JWT

**GET `/api/rfqs/:id/reference-image` là route planned.** Cho phép BUYER chủ RFQ, ADMIN được cấp quyền đọc RFQ rõ ràng, hoặc ARTISAN có workshop thực sự nằm trong `rfq_invitations` của RFQ đó. Đọc lại quyền sở hữu/lời mời và reference hiện hành ở mỗi request; không nhận workshopId/buyerId từ client. Không có JWT/sai/hết hạn trả 401; tài nguyên/reference thiếu, ref cũ hoặc ngoài scope trả 404. Không public theo artwork/gallery hoặc theo việc biết link.

RFQ JSON chỉ trả canonical gate URL, không trả URL file tùy ý. Người không được xem RFQ không được lấy reference qua list, bids, allocations, error body hoặc trace. Lời mời bị thu hồi thì request tiếp theo của artisan phải bị chặn.

### 4.4. Cache và thu hồi

Cả hai GET proxy trả `Content-Type: image/webp`, `Cache-Control: private, no-store` và `X-Content-Type-Options: nosniff`; không cache shared ở reverse proxy/CDN/service worker. Áp dụng cùng chính sách cho lỗi quyền đọc, không để 304/cache của URL từng public bỏ qua gate. Public proof cũng đi qua proxy với chính sách này để lần đọc sau xét visibility mới nhất.

Ẩn batch, chuyển artwork khỏi PUBLISHED, hạ approval workshop hoặc đổi owner phải tác động đến **lần request tiếp theo**. Không hứa thu hồi byte người dùng đã tải, screenshot, bản lưu hoặc cache cũ ở client. Baseline `/uploads` từng public/cache 30 ngày không tự trở thành private sau khi thêm proxy: rollout phải chuyển các object nhạy cảm sang authenticated/private, gỡ đường static cũ, xử lý bản sao/derived assets và purge cache có thể quản lý. Tài liệu không xác nhận bước chuyển này đã làm xong.

## 5. Giao dịch, bù trừ và đối soát

Không giữ DB transaction/row lock trong thời gian decode hoặc gọi Cloudinary. Không cố thực hiện giao dịch ACID xuyên DB và storage. Luồng triển khai bắt buộc:

1. Xác thực JWT/role; resolve parent từ route. Trong transaction ngắn, lock parent bằng truy vấn tham số hóa, kiểm owner/chuỗi parent, state/version khi có và quota hiện tại. Đóng transaction trước bước xử lý chậm. Đây là kiểm sớm, chưa giữ chỗ quota.
2. Nhận multipart có giới hạn bộ nhớ/body, kiểm toàn bộ file theo mục 2, sinh trước operation UUID, image UUID và key cho tất cả variant. Không dùng client path. Không gọi Cloudinary nếu một file không hợp lệ.
3. Ghi manifest tác vụ vào **persistent job queue/nhật ký tác vụ bền vững ngoài 16 bảng DB ứng dụng** trước lần put đầu tiên; gồm operation, parent, actor, expected version, image IDs, key và delivery mode cần dọn. Không ghi credential, ảnh gốc hoặc signed URL vào log. Nếu không ghi bền vững được manifest, dừng trước upload.
4. Gửi các WebP lên Cloudinary với concurrency bị chặn; toàn bộ proof/RFQ dùng private delivery từ đầu. Nếu một put thất bại, request không tạo ảnh DB, bù trừ mọi object có thể đã được tạo, kể cả put bị timeout chưa rõ kết quả.
5. Trong transaction DB ngắn thứ hai, lock lại cùng parent, kiểm lại ownership, state/version và **đếm quota lại**. Kiểm parent chưa bị xóa/đổi owner. Tạo các bản ghi ảnh, cập nhật cover nếu cần, hoặc CAS thay reference RFQ trong cùng commit. Không chỉ tin kết quả bước 1.
6. Commit rồi đánh dấu manifest hoàn tất; tác vụ xóa ảnh cũ được giữ bền vững cho tới khi dọn xong. Nếu rollback/quota/CAS thất bại, dọn đủ object mới và giữ nguyên ảnh cũ. Không báo thành công nếu DB chưa commit.
7. Worker retry delete với backoff có giới hạn mỗi đợt và chuyển sang đối soát/đánh dấu cần xử lý nếu lỗi kéo dài. Tác vụ chưa giải quyết không bị mất khi process restart. Reconciler đọc DB hiện hành để phân biệt object còn được tham chiếu với orphan; không xóa chỉ vì job chưa kịp ghi trạng thái thành công.

Hai upload song song có thể cùng vượt kiểm sớm, nhưng lock và kiểm quota ở bước 5 khiến chỉ request còn chỗ được commit; request còn lại trả 409 và bù trừ object mới. Mọi writer thay quota, delete cha/ảnh, đổi parent hoặc thay RFQ reference phải dùng cùng quy ước lock. Khi phải lock nhiều parent, lock theo thứ tự ID ổn định; tránh deadlock và không giữ Cloudinary call trong lock.

Khi kết quả commit không rõ do mất kết nối, phải tra DB bằng image/operation IDs và reference hiện hành trước quyết định dọn hoặc retry. Không xóa object có thể đã được commit. Queue cần lưu danh sách key **trước** put để xử lý crash ngay sau storage thành công; audit log chỉ ghi console/file tạm không đáp ứng yêu cầu bền vững. Không thêm bảng outbox/job thứ 17 trong phạm vi D6 này; triển khai phải cung cấp hạ tầng queue/manifest ngoài schema trước mở upload mới.

Worker dùng lease/trạng thái tác vụ và khoảng chờ đối soát để không dọn object của request còn đang chạy. Job chưa terminal phải được kiểm lại DB sau khi lease hết hạn; việc chưa thấy reference trong lúc request đang xử lý không đủ kết luận object là orphan. Giữ manifest cleanup cho tới khi DB outcome đã rõ và toàn bộ key đã được xử lý.

Delete ảnh gallery/proof đã có route chỉ được cập nhật để xóa DB/đổi cover trong transaction ngắn và lưu nhiệm vụ cleanup bền vững trước mất reference. Xóa artwork/step và cascade phải liệt kê toàn bộ key con trước xóa và dọn ba variant theo cùng cơ chế. Không coi DB cascade là storage cleanup. Nếu ảnh cover bị xóa, chọn ảnh còn lại theo sortOrder/id hoặc đặt null trong cùng transaction. Object gallery public cần xóa/purge theo khả năng provider; byte đã tải không thể thu hồi.

Retry storage/DB nội bộ không tự tạo image UUID/key mới. Delete phải idempotent: object đã mất được coi là đã dọn, nhưng lỗi provider không được nuốt rồi đánh dấu hoàn tất. Không trả lỗi Cloudinary có credential cho client.

## 6. Retry của client và mã lỗi

Upload gallery/proof chưa có idempotency record/key trong schema. Gửi lại cùng file là request mới và có thể tạo ảnh trùng nếu vẫn đủ quota; không quảng bá exactly-once/content dedup. Sau timeout/mất response, client tải lại danh sách ảnh rồi để người dùng quyết định; không tự retry POST mù. Server dùng cùng manifest/key cho retry **cùng một tác vụ nội bộ**. RFQ replay với version cũ trả 409, không thay reference thêm lần nữa; client tải lại RFQ/version, không tự ghi đè ảnh mới của request khác.

| HTTP | Trường hợp thiết kế | Side effect yêu cầu |
|---|---|---|
| 400 | UUID/variant/version/multipart sai; thiếu `images`; field lạ; body sai cấu trúc | Không tạo ảnh/đổi reference |
| 401 | Endpoint cần JWT mà thiếu/sai/hết hạn; proof GET có gửi JWT sai/hết hạn | Không đọc byte private hoặc ghi storage |
| 403 | Sai role ở POST; ADMIN không có quyền upload thay chủ | Không tạo object/bản ghi |
| 404 | Parent không tồn tại/ngoài scope owner; private GET ngoài scope; reference/ref không còn hiện hành | Không lộ URL/provider key hoặc byte |
| 409 | Vượt quota tổng parent; RFQ không DRAFT/stale version; parent/state đổi giữa xử lý | Rollback DB, giữ ảnh cũ; dọn object mới |
| 413 | File vượt 5 MiB, hơn 5 file/request, RFQ hơn 1 file, hoặc vượt giới hạn tổng body đã cấu hình | Dừng nhận/xử lý; không nhận một phần |
| 415 | MIME không hỗ trợ, signature không thuộc allowlist hoặc MIME khai báo khác loại thực | Không gọi Cloudinary |
| 422 | Loại hỗ trợ nhưng file rỗng/hỏng/decode lỗi, animation, dimension/pixel không hợp lệ | Không tạo object/bản ghi |
| 429 | Vượt rate/concurrency budget của upload/proxy | Trả `Retry-After`; không giữ lock/khởi tạo tác vụ chậm mới |
| 502 | Cloudinary put/fetch/delete đồng bộ thất bại hoặc queue bắt buộc không sẵn sàng | Không commit ảnh mới nếu put/manifest thất bại; cleanup còn lại được ghi bền vững |

Với delete đã commit DB và đã ghi nhiệm vụ cleanup bền vững, lỗi xóa Cloudinary được worker tiếp tục xử lý; không trả 502 làm client hiểu rằng DB chưa xóa. Với proxy, lỗi upstream sau khi đã bắt đầu stream cần đóng stream và log correlation ID; không hứa đổi được status sau khi đã gửi header. Lỗi DB không được giả thành lỗi Cloudinary; lỗi bất ngờ trả 500 theo handler chuẩn và phải rollback/bù trừ phù hợp.

Bảng này là error mapping **phải triển khai**, không phải hành vi parser/Multer/Sharp hiện tại. Nest error shape dự kiến `{statusCode, message, error}`; không trả stack, request buffer, metadata riêng hoặc signed URL. Rate/concurrency budget được cấu hình ở triển khai và kiểm thử trước phát hành; tài liệu này không xác nhận đã có rate limiter.

## 7. Kịch bản nghiệm thu sau triển khai

Tất cả case dưới đây **chưa chạy**. Mỗi case từ chối phải kiểm HTTP, DB trước/sau, manifest và object storage; chỉ status đúng chưa đủ chứng minh không có side effect.

| ID | Trường hợp | Kỳ vọng D6 |
|---|---|---|
| IMG-01 | JPEG/PNG/WebP hợp lệ; filename có path/Unicode/extension giả | 201, server key ngẫu nhiên; ba WebP đúng width/quality, không phóng lớn; không lộ metadata gốc |
| IMG-02 | File đúng 5 MiB rồi 5 MiB + 1 byte; 5 file rồi 6 file; RFQ 0/1/2 file | Nhận các ngưỡng hợp lệ; lần lượt 413 khi quá ngưỡng, RFQ thiếu ảnh 400 |
| IMG-03 | JPEG khai PNG, HTML khai JPEG, GIF/SVG, signature đúng nhưng phần ảnh hỏng | 415 với sai loại/MIME; 422 khi decode file thuộc loại hỗ trợ thất bại; không gọi put |
| IMG-04 | Dimension 399/400/6000/6001, EXIF xoay đổi chiều, đúng/vượt 20 MP, animation | Kiểm theo kích thước đã xoay; chỉ nhận khi đồng thời mọi giới hạn đúng; còn lại 422 |
| IMG-05 | Workshop/artwork đang 9 ảnh nhận 1 rồi 2; step đang 5 nhận 1 rồi 2 | Tổng đúng 10/6 được nhận; vượt quota 409, không tạo ảnh một phần |
| IMG-06 | Hai request cùng parent còn một chỗ; upload đua delete/cascade | Không vượt quota; FK/reference đúng; request thua dọn đủ object mới; không orphan bị bỏ quên |
| IMG-07 | A1 upload parent A2; step S2 gắn batch L1 không đúng chuỗi; giả owner trong body | 404 hoặc 400 tương ứng, không có storage side effect; sai role 403 |
| IMG-08 | RFQ owner thay ảnh; replay version; upload đua send/cancel hoặc owner update | Chỉ một commit đúng version/state; 409 cho stale; ref cũ không bị xóa trước commit; GET ref cũ 404 |
| IMG-09 | Cloudinary lỗi ở variant/file giữa request; DB rollback; mất kết nối quanh commit | Không thành công một phần; manifest còn bền vững; đối soát trước xóa khi commit chưa rõ |
| IMG-10 | Crash sau put trước insert; crash sau commit trước mark done; restart worker; delete lỗi | Orphan được dọn, object có reference được giữ, retry không mất nhiệm vụ/không nhân bản ảnh |
| IMG-11 | GET proof public qua đủ ba gate; lần lượt tắt từng gate; gọi URL cũ/direct Cloudinary | Public chỉ đọc khi đủ gate; owner/admin vẫn đọc theo quyền; ngoài scope 404; direct unsigned bị chặn |
| IMG-12 | Proof public không JWT, JWT hợp lệ, JWT hết hạn; buyer có allocation nhưng proof private | Anonymous được theo gate; JWT sai/hết hạn 401; buyer private 404 |
| IMG-13 | RFQ reference: owner/admin/artisan invited và người lạ; thu hồi invitation; thử ref/key tùy ý | Chỉ scope được phép nhận byte; ngoài scope/ref cũ 404; không JWT 401; không fetch URL tùy ý |
| IMG-14 | Kiểm JSON trace/batch/RFQ/list/error và headers proxy | Chỉ gate URL cho ảnh private; không publicId/provider/signed URL; `private, no-store`, MIME WebP, nosniff |
| IMG-15 | Xóa cover, xóa artwork/step có ảnh, delete retry và queue/provider gián đoạn | Cover đúng/null; reference DB nhất quán; ba variant/cascade được dọn bền vững; không tuyên bố thu hồi bản đã tải |
| IMG-16 | Quá rate/concurrency budget; response upload mất rồi client gửi lại | 429/Retry-After khi quá budget; không vượt quota; nêu rõ gallery replay có thể tạo trùng, RFQ stale 409 |

## 8. Phối hợp và giới hạn bàn giao

TV3 mở rộng provider Cloudinary hiện có cho private delivery, triển khai parser/validator, lock, serializers, GET proxy và queue/reconciler trên **nhánh tính năng**; chạy kiểm thử rồi review trước merge. Việc chốt tài liệu không xác nhận cấu hình driver hoặc hoàn tất rollout privacy. TV1 dùng multipart `images`, điều chỉnh giới hạn UI, chỉ render gate URL cho private image và xử lý 409 bằng tải lại dữ liệu. Kiểm tra ở UI chỉ hỗ trợ trải nghiệm; backend vẫn là nơi enforce.

Phải đồng bộ [API contract](API_CONTRACT.md), [RBAC](../security/RBAC.md), [checklist bảo mật](../security/SECURITY_CHECKLIST.md) và đặc tả transaction khi triển khai. Số operation baseline không tự tăng vì tài liệu thêm route planned. Guide và hồ sơ cũ có thể dùng nhãn `G5` cho phạm vi khác nhau: **giữ nguyên ID và ý nghĩa gap D1**, tham chiếu theo tên/mục cụ thể, không ghi đè nhãn cũ để tạo kết luận đã khắc phục.

Hồ sơ D6 này chốt các lựa chọn upload; API Freeze D7, xác nhận TV1/TV3, hạ tầng private delivery/queue, migration chuyển ảnh cũ và bằng chứng kiểm thử vẫn là các đầu việc có trạng thái riêng. Không có thay đổi schema/runtime hoặc DB nào được thực hiện bởi việc tạo tài liệu này.
