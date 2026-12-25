# Tài liệu vCraft

| Bạn muốn biết | Đọc |
|---|---|
| Ứng dụng làm được gì, đề bài yêu cầu gì | [01. Nghiệp vụ](01-nghiep-vu.md) |
| Code nằm ở đâu, thêm tính năng thế nào | [02. Kiến trúc](02-kien-truc.md) |
| Có những bảng nào, sửa database ra sao | [03. Cơ sở dữ liệu](03-co-so-du-lieu.md) |
| Gọi API thế nào, lỗi nghĩa là gì | [04. API](04-api.md) |
| Đăng nhập, phân quyền hoạt động ra sao | [05. Bảo mật](05-bao-mat.md) |
| Đơn hàng và báo giá đi qua các bước nào | [06. Đơn hàng và báo giá](06-don-hang-bao-gia.md) |
| Đưa lên server, cấu hình, sao lưu | [07. Triển khai](07-trien-khai.md) |
| Chạy test, chuẩn bị demo | [08. Kiểm thử và demo](08-kiem-thu.md) |

Cách cài đặt và chạy nằm ở [README của dự án](../README.md).

## Các file khác

- [`openapi.yaml`](openapi.yaml): mô tả API đầy đủ, sinh tự động từ code.
- [`vCraft.pdf`](vCraft.pdf): đề bài.
- [`ERD.drawio.pdf`](ERD.drawio.pdf) và [`database/`](database/): sơ đồ dữ liệu vẽ trong giai đoạn thiết kế, **đã cũ**. Sơ đồ hiện hành nằm trong [03. Cơ sở dữ liệu](03-co-so-du-lieu.md).

## Từ hay gặp

| Từ | Nghĩa |
|---|---|
| BQL | Ban quản lý làng nghề, trong code là `ADMIN` |
| RFQ | Yêu cầu báo giá cho đơn sỉ (Request for Quotation) |
| Báo giá (bid) | Mức giá, số lượng và thời gian một xưởng đưa ra cho RFQ |
| Phân bổ (allocation) | Phần việc giao cho một xưởng trong đơn sỉ |
| Lô (batch) | Một đợt làm tranh, dùng chung một mã QR |
