# Giao dịch và khóa trong backend

Các luồng ghi dùng PostgreSQL qua Prisma. Tài liệu này mô tả hành vi trong [OrdersService](../../backend/src/modules/orders/orders.service.ts), [RfqsService](../../backend/src/modules/rfqs/rfqs.service.ts), [AllocationsService](../../backend/src/modules/allocations/allocations.service.ts) và [uploadGallery](../../backend/src/storage/gallery-upload.ts). Thiết kế D6 cũ có thể xem trong Git ở `6602790`.

## Mua trực tiếp và tồn kho

1. Kiểm tra Idempotency-Key và DTO. Chuẩn hóa chuỗi, thứ tự các dòng theo artworkId và tạo requestFingerprint. Tra đơn theo cặp buyerId và khóa trước khi kiểm tra điều kiện bán hiện tại. Cùng nội dung trả đơn đã tạo, khác nội dung trả 409.
2. Trong transaction ReadCommitted, đọc các ID để xác định một xưởng duy nhất. Tạo đơn tạm giữ unique key. Nếu một request khác thắng unique key, transaction thua phải rollback rồi mới đọc đơn thắng để so fingerprint.
3. Khóa xưởng bằng `FOR NO KEY UPDATE` để tránh nâng khóa FK. Kiểm tra APPROVED. Khóa các tác phẩm bằng `ORDER BY id FOR UPDATE`, đọc lại xưởng, PUBLISHED, saleEnabled và giá. Cập nhật có điều kiện `stock_quantity >= quantity`. Chỉ khi đúng một hàng thay đổi mới ghi OrderItem.
4. Tính tiền bằng Decimal theo giá đã khóa và phí vận chuyển 30000.00. Cập nhật tổng cuối cùng. Thiếu tồn trả 409 OUT_OF_STOCK. Bất kỳ dòng nào lỗi đều rollback cả đơn, từng dòng và lần trừ kho trước đó.
5. Checkout và mutation đơn chờ tối đa 5 giây để lấy transaction, timeout 10 giây. Thử tối đa 3 lần với khoảng chờ tăng dần có jitter cho P2034, 40001 hoặc 40P01. Trùng mã đơn có thể thử mã mới. Hết lượt trả 503. Không thử lại lỗi nghiệp vụ 4xx.

Artisan chỉnh kho sau khi khóa xưởng rồi khóa tranh thuộc xưởng. Admin chỉnh qua route quản trị và khóa tranh theo ID. Cả hai áp dụng delta nguyên khác 0 bằng phép cộng có điều kiện, tránh số âm hoặc vượt 2147483647. Hai danh sách đơn của Buyer và Artisan dùng RepeatableRead để tổng số dòng và trang thuộc cùng snapshot.

## Hủy, xác nhận và thanh toán

`cancelAndRestore` dùng một UPDATE có điều kiện gồm phạm vi người gọi, trạng thái nguồn và UNPAID. Chỉ request đổi được trạng thái mới hoàn kho, theo thứ tự artworkId và đúng workshopId. Nếu không cập nhật được, đọc lại trong cùng phạm vi. Ngoài phạm vi trả 404, đã CANCELLED trả bản hiện tại, xung đột khác trả 409. Nếu tràn số trong bất cứ dòng hoàn kho nào, cả thay đổi trạng thái và số lượng đều rollback.

Xác nhận và thu tiền dùng `FOR UPDATE OF o` sau khi JOIN theo workshop.owner_id. Xác nhận cần PENDING chưa hết hạn. Khi Buyer hủy đồng thời với Artisan xác nhận, chỉ một thao tác có thể chuyển từ PENDING. Admin vẫn phải gửi lý do, đúng trạng thái nguồn và tuân thủ điều kiện chưa thu tiền.

BANK_TRANSFER cần mã đối soát và trạng thái CONFIRMED, COD cần DELIVERED. Tiền nhận phải khớp tổng đơn. File biên nhận được chuẩn bị khi giữ khóa, hoàn tất sau commit, đối soát lại theo dữ liệu đã ghi. Không có xác thực tự động từ ngân hàng.

Worker chạy lúc khởi động rồi mỗi phút, quét từng 100 đơn theo id tăng dần. Lọc PENDING, UNPAID, expiresAt không sau thời điểm quét và kiểm tra lại điều kiện trong UPDATE. Đơn mới có hạn 24 giờ. Worker dùng cùng logic hoàn tồn.

## RFQ, báo giá và phân bổ

Thứ tự khóa chung là RFQ → báo giá theo id → phân bổ theo id. Các thao tác chỉ đọc ID để định tuyến trước khi lấy khóa phải kiểm tra lại quyền và trạng thái sau khi khóa. Version tăng sau mỗi lần thay đổi thành công. Khi cập nhật có điều kiện theo id, version và status không khớp, trả 409.

| Thao tác | Điều kiện và dữ liệu được ghi cùng nhau |
|---|---|
| Sửa, gửi nháp | Khóa RFQ theo buyer_id và id, cần DRAFT và đúng version. Gửi khóa chia sẻ xưởng và chủ xưởng, ghi lời mời và SENT trong cùng giao dịch |
| Chào, rút | Khóa RFQ trước. Khi chào, khóa chia sẻ lời mời, xưởng và chủ tài khoản đủ điều kiện. Khi rút, kiểm tra lại workshop.owner_id và SUBMITTED. Chào lần đầu chuyển sang BIDDING |
| Buyer chọn | Khóa RFQ của Buyer và toàn bộ bid. Kiểm tra BIDDING, version và khả năng giao đủ. Chọn ACCEPTED, từ chối các SUBMITTED còn lại, giữ WITHDRAWN. Chưa ghi order_allocations |
| Admin phân bổ | Khóa RFQ ACCEPTED và các bid ACCEPTED. Chặn kế hoạch thứ hai. Kiểm tra mỗi bid xuất hiện một lần, không vượt năng lực và tổng đúng. Ghi đủ các dòng ASSIGNED, rồi tăng version trong cùng transaction |
| Bắt đầu sản xuất | Kiểm tra đủ phân bổ cho từng bid đã chọn và đúng tổng. Chuyển ASSIGNED sang IN_PRODUCTION cùng với RFQ. Thiếu dòng hoặc sai trạng thái trả 409 |
| Cập nhật tiến độ | Xưởng sở hữu cập nhật phần việc đúng nguồn khi RFQ đang sản xuất, tăng version RFQ. Chỉ chuyển DELIVERED khi tất cả phần việc COMPLETED |
| Hủy RFQ | Từ DRAFT, SENT, BIDDING hoặc ACCEPTED. Đồng bộ các phần việc được phép hủy trong cùng giao dịch |

Hai thao tác chọn và phân bổ có hai điểm commit riêng. Nếu phân bổ thất bại, lựa chọn đã được Buyer xác nhận vẫn còn, không có kế hoạch ghi dở. Admin tải lại version và sửa kế hoạch. Bài kiểm thử PostgreSQL dùng trigger bỏ qua dòng cuối để xác nhận hành vi này.

## Ảnh

Kiểm tra quyền và quota trước khi xử lý ảnh. Upload ngoài transaction rồi khóa cha và đếm lại trong ReadCommitted. Ví dụ hai request cùng thấy 9/10 ảnh thì giao dịch thứ hai đọc lại sau khi chờ và trả 409. sortOrder bắt đầu ở max hiện tại cộng 1. Ảnh RFQ dùng khóa nháp, trạng thái có ảnh và version.

PostgreSQL rollback metadata. Tác vụ bù trừ dọn file Cloudinary qua hàng đợi trên volume riêng. Xem [đặc tả upload](../api/UPLOAD_SPEC.md) và [minh chứng kiểm thử](../testing/BACKEND_TEST_REPORT.md).
