# Tài liệu vCraft

Cập nhật **11/12/2026**, đối chiếu source tại `770dab7` và [góp ý PR #6](https://github.com/Honphan/vcraft/pull/6#issuecomment-7543988213). vCraft chọn làng tranh Đông Hồ; ba vai trò là ARTISAN (nghệ nhân), BUYER (khách mua) và ADMIN (BQL). Khách chưa đăng nhập được xem nội dung công khai.

## Đọc tài liệu nào?

| File | Nội dung |
|---|---|
| [vCraft.pdf](vCraft.pdf) | Đề bài gốc, gồm yêu cầu chức năng và tiêu chí chấm điểm. |
| [erd.drawio](erd.drawio), [erd.pdf](erd.pdf) | ERD chỉnh sửa được và bản xem/in: 16 bảng, 21 FK; 7 trang, có bảng tham chiếu lặp. |
| [database.md](database.md) | Vai trò bảng, quan hệ/chính sách xóa, ràng buộc DB và service, cách tạo/áp migration. Kiểu và từng field xem trực tiếp trong [schema Prisma](../backend/prisma/schema.prisma). |
| [workflows.md](workflows.md) | State machine, actor, điều kiện, API và locking; cuối file ghi quyết định thiết kế cùng lý do. |
| [security.md](security.md) | Xác thực/phiên, ma trận quyền, ownership/IDOR, upload, các gap còn mở và ca nghiệm thu. |

Hướng dẫn cài/chạy, tài khoản mẫu và lệnh phát triển nằm trong [README gốc](../README.md). API hiện có xem tại Swagger `/api/docs`; nguồn DTO/controller/service trong [backend/src/modules](../backend/src/modules). Không sao chép danh sách field hoặc toàn bộ API sang nhiều tài liệu.

## Yêu cầu đề bài → tính năng → API → màn hình

Các path API dưới đây có prefix **`/api`**; path màn hình không có prefix này. **Có** nghĩa phần mô tả đã có logic/API và UI tương ứng trong source, **Một phần** nghĩa còn thiếu phần được nêu, **Chưa** nghĩa mới thiết kế hoặc chưa có handler thực thi. Đây là đối chiếu source, không phải kết quả chạy e2e hay xác nhận nghiệm thu. Các màn hình dùng dữ liệu mẫu/fallback không chứng minh API đã thành công.

### Chức năng theo vai trò (mục 3, trang 3)

| Mã | Gạch đầu dòng trong đề | Module và API liên quan | Màn hình | Trạng thái |
|---|---|---|---|---|
| A1 | Hồ sơ xưởng: lịch sử gia đình, ảnh, chứng nhận chất lượng | [workshops](../backend/src/modules/workshops/workshops.controller.ts): `GET/POST/PATCH /workshops/me`, `POST /workshops/me/images`, `DELETE /workshops/me/images/:imageId` | `/artisan/profile`, `/workshops/:slug` | **Một phần**: có hồ sơ/ảnh; chưa có dữ liệu hoặc quy trình chứng nhận chất lượng riêng. |
| A2 | Đăng sản phẩm có giá và nhật ký sản xuất | [artworks](../backend/src/modules/artworks/artworks.controller.ts): `POST /artworks`, `PATCH /artworks/:id`, `POST /artworks/:id/images`; [production-batches](../backend/src/modules/production-batches/production-batches.controller.ts): tạo lô/công đoạn | `/artisan/artworks`, `/artisan/artworks/new`, `/artisan/batches/:id` | **Một phần**: tạo tranh có form; sửa tranh, tạo lô/công đoạn và ảnh minh chứng còn thiếu form. |
| A3 | Nhận và phản hồi/chào giá RFQ từ khách sỉ | [rfqs](../backend/src/modules/rfqs/rfqs.controller.ts): `GET /rfqs/invited`; [bids](../backend/src/modules/bids/bids.controller.ts): `POST /rfqs/:rfqId/bids`, `GET /bids/mine`, `PATCH /bids/:id/withdraw` | `/artisan/invitations` và dialog chào giá | **Một phần**: có UI/route, submit bid vẫn **501**. |
| B1 | Xem danh mục theo hộ gia đình hoặc phân loại | [artworks](../backend/src/modules/artworks/artworks.controller.ts): `GET /artworks?workshopId=…&theme=…`, `GET /artworks/:slug`; [workshops](../backend/src/modules/workshops/workshops.controller.ts): `GET /workshops/:slug` | `/artworks`, `/artworks/:slug`, `/workshops/:slug` | **Có**: gallery, bộ lọc chủ đề và tranh từng xưởng; detail còn gap public gate trong security.md. |
| B2 | Xem bản đồ và xưởng cho tham quan/trải nghiệm | [workshops](../backend/src/modules/workshops/workshops.controller.ts): `GET /workshops/map`; owner cập nhật cờ/giờ đón khách qua `PATCH /workshops/me` | `/map`, `/artisan/profile` | **Có**: lọc theo cờ đón khách; chưa tính mở cửa tự động theo giờ thực tế. |
| B3 | Tạo RFQ và gửi đến hộ phù hợp để bidding | [rfqs](../backend/src/modules/rfqs/rfqs.controller.ts): `POST /rfqs`, `PATCH /rfqs/:id`, `POST /rfqs/:id/send` | `/buyer`, `/buyer/rfqs/new`, `/buyer/rfqs/:id` | **Một phần**: tạo/sửa nháp có logic; gửi/matching xưởng vẫn **501**. |
| C1 | BQL kiểm duyệt và cấp tài khoản hộ gia đình | [users](../backend/src/modules/users/users.controller.ts): `GET/POST /admin/users`, `PATCH /admin/users/:id/status`; [workshops](../backend/src/modules/workshops/workshops.controller.ts): `GET /admin/workshops`, `PATCH /admin/workshops/:id/review` | `/admin`, `/admin/users` | **Một phần**: duyệt xưởng/khóa user có UI; cấp tài khoản có API, dialog còn TODO; ép đổi mật khẩu chưa thực thi. |
| C2 | BQL quản lý tin tức cộng đồng | [news](../backend/src/modules/news/news.controller.ts): `GET/POST /admin/news`, `PATCH/DELETE /admin/news/:id`, `GET /news`, `GET /news/:slug` | `/admin/news`, `/news`, `/news/:slug` | **Một phần**: có API CRUD và UI đăng/gỡ tin; form soạn/sửa còn TODO. |

### Yêu cầu kỹ thuật (mục 4, trang 3–4)

| Mã | Gạch đầu dòng trong đề | Module và API liên quan | Màn hình | Trạng thái |
|---|---|---|---|---|
| T1 | Lưu vòng đời lô: các mốc thời gian và ảnh minh chứng | [production-batches](../backend/src/modules/production-batches/production-batches.controller.ts): `GET/POST /batches`, `GET/PATCH /batches/:id`, `POST /batches/:id/steps`, `PATCH/DELETE /batches/:id/steps/:stepId`, `POST /batches/:id/steps/:stepId/images` | `/artisan/batches`, `/artisan/batches/:id` | **Một phần**: có schema/API/timeline; thiếu form ghi nhật ký và state guard đầy đủ. |
| T2 | Một QR/lô; quét QR mở landing kể toàn bộ quá trình | [QR](../backend/src/modules/production-batches/qr.service.ts): `GET /batches/:id/qr`; trace `GET /public/trace/:batchCode` | `/artisan/batches/:id`, `/trace/:batchCode` | **Có** cho lô có sẵn: PNG QR và landing timeline/ảnh; privacy/public gate còn phải sửa. |
| T3 | RFQ: Draft → Sent → Bidding → Buyer Accepted → In Production → Delivered | [rfqs](../backend/src/modules/rfqs/rfq-state-machine.ts), [bids](../backend/src/modules/bids/bids.controller.ts), [allocations](../backend/src/modules/allocations/allocations.controller.ts): send/bids/accept/status và `PATCH /allocations/:id/status` | `/buyer/rfqs/:id`, `/artisan/invitations`; chưa có màn hình điều phối BQL | **Một phần**: có đồ thị; send/submit/accept **501**, UI chọn/chia bid còn TODO, chưa đồng bộ RFQ–allocation. |
| T4 | Khóa bản ghi và cập nhật trạng thái RFQ phức tạp | [RfqsService.transition](../backend/src/modules/rfqs/rfqs.service.ts), các API của T3; [thiết kế khóa](workflows.md) | Các thao tác T3; cần tải lại khi 409 | **Một phần**: transition có CAS version/status; sửa nháp, withdraw, allocation chưa khóa toàn aggregate. |
| T5 | Frontend tích hợp API/thư viện bản đồ | [WorkshopMap](../frontend/src/features/map/components/WorkshopMap.tsx): Leaflet/react-leaflet và tile OpenStreetMap; dữ liệu từ `GET /workshops/map` | `/map` | **Có** trong source; không yêu cầu Google Maps riêng. |
| T6 | Ghim tọa độ xưởng; bấm ghim xem popup thông tin | [workshops](../backend/src/modules/workshops/workshops.controller.ts): `GET /workshops/map`; DTO nhận tọa độ qua hồ sơ owner | `/map`: Marker/Popup, link chi tiết xưởng | **Có**; nhập tọa độ thủ công, chọn tọa độ bằng click bản đồ chưa có. |
| T7 | Giao diện đẹp, tập trung hình ảnh | [home](../frontend/src/features/home/pages/HomePage.tsx), [gallery](../frontend/src/features/artworks/pages/ArtworkListPage.tsx), [ImageGallery](../frontend/src/components/common/ImageGallery.tsx); `GET /artworks`, `/workshops`, `/news` | `/`, `/artworks`, các trang detail | **Có source** bố cục responsive/hình ảnh; mức đẹp/dễ dùng cần review trực quan, fallback mẫu không phải bằng chứng DB. |
| T8 | Upload nhiều ảnh, tối ưu/resize ở backend | [storage](../backend/src/storage/image-processing.service.ts); `POST /workshops/me/images`, `/artworks/:id/images`, `/batches/:id/steps/:stepId/images` | Upload xưởng ở `/artisan/profile`; upload proof chưa có form | **Một phần**: có 3 WebP 320/800/1600, quality 80; quota/MIME thực/private delivery D6 chưa thực thi. |

Mô tả tổng quan ở trang 2 còn nêu **BQL phân bổ đơn lớn cho nhiều hộ**. Repo hiện cho ADMIN xem RFQ/allocations và đổi trạng thái qua quyền đã khai báo; **BUYER chủ RFQ accept kèm chia số lượng**, chưa có API ADMIN phân bổ riêng hoặc màn hình BQL tương ứng. Phần này được ghi nhận là khác biệt phạm vi cần nghiệm thu, không tự đánh dấu hoàn thành yêu cầu BQL. Actor và lý do lựa chọn được ghi trong [quyết định thiết kế](workflows.md).

## Đối chiếu tiêu chí chấm điểm (trang 2)

| Tiêu chí | Hệ số | Nguồn đối chiếu / việc còn phải kiểm |
|---|---:|---|
| Chức năng/features đã cài đặt | 0.35 | Các hàng A1–T8 ở trên; chưa hoàn thành toàn bộ RFQ và các form quản trị. |
| Thiết kế logic, dễ sử dụng | 0.10 | [Luồng và state machine](workflows.md); cần demo thao tác, lỗi và trạng thái chờ. |
| Responsive, đẹp, hiện đại, có bản sắc | 0.20 | [CSS](../frontend/src/index.css), layout và trang Đông Hồ; cần kiểm trực quan desktop/mobile. |
| AJAX/fetch, JSON API, cập nhật DOM không tải lại | 0.10 | [Axios/refresh](../frontend/src/lib/api-client.ts), [TanStack Query](../frontend/src/app/providers.tsx); các trang gọi API qua hooks. |
| Mẫu thiết kế, tách giao diện/nghiệp vụ, tổ chức thư viện | 0.05 | Nest controller/service/DTO, React features/hooks/api; [cấu trúc repo](../README.md#cấu-trúc). |
| Hợp thức đầu vào, tự điền/gợi ý/chuyển đổi | 0.05 | ValidationPipe/class-validator và React Hook Form/Zod đã có; chưa nghiệm thu đầy đủ tự điền/gợi ý và mọi biến thể input. |
| An ninh: xác thực, phiên, truy cập, mã hóa | 0.05 | [security.md](security.md): JWT, refresh, bcrypt, RBAC/IDOR; các gap còn mở phải kiểm. |
| Viết lại/định tuyến URL | 0.05 | [React Router](../frontend/src/app/router.tsx), [Nginx SPA fallback](../frontend/nginx.conf); cần thử tải trực tiếp/deep link khi deploy. |
| CSDL hướng đối tượng, tách truy cập DB | 0.05 | [PrismaService](../backend/src/prisma/prisma.service.ts), schema và migration PostgreSQL; chưa có kiểm chứng đổi sang DB engine khác. |

Ba yêu cầu tổ chức ở mục 1 không có API: nhóm **3 sinh viên**, tự chọn công nghệ và **demo trực tiếp theo lịch thi, không bắt buộc slide/doc**. Stack và cách chạy xem README gốc; việc đủ thành viên, lịch thi và demo thực tế cần nhóm xác nhận, không suy từ source.

## Phần mở rộng và thứ tự hoàn thiện

Mua trực tiếp không phải luồng trọng tâm của đề. Repo giữ `orders/order_items` trong thiết kế 16 bảng, nhưng **chưa có OrdersModule/controller/service**; checkout hiện chỉ mô phỏng ở [CartDrawer](../frontend/src/components/common/CartDrawer.tsx). Endpoint Orders, phí 30.000 VND, thanh toán thủ công, hạn 24/48 giờ và idempotency là thiết kế đích trong [workflows.md](workflows.md), không tính là API đã chạy. UI còn tính phí 35.000 VND/miễn từ 1 triệu, cần đồng bộ khi triển khai.

Ưu tiên triển khai: ba handler RFQ 501 và phân bổ → form tạo lô/công đoạn/ảnh → sửa gap auth/ownership/public gate/upload → hoàn thiện quản trị và nghiệm thu các hàng còn thiếu. Kết quả kiểm SQL cũ được ghi tại [database.md](database.md); trạng thái kiểm bảo mật nằm tại [security.md](security.md). Hồ sơ ngày/tuần và bản đặc tả cũ có thể truy lại trong lịch sử Git, không giữ thêm các bản trùng nội dung ở `docs/`.
