# Quy tắc commit

## Khi nào commit

- Chỉ commit hoặc push khi người dùng yêu cầu. Không tự commit sau khi sửa xong.
- Trước khi commit, chạy `git status` và `git diff --staged`, rồi báo người dùng danh sách file sẽ được commit.
- Lint, test và build của phần đã sửa phải pass.

## Định dạng message

Theo Conventional Commits:

```
<type>(<scope>): <mô tả ngắn>
```
- **type**: `feat` (tính năng mới), `fix` (sửa lỗi), `refactor` (đổi cấu trúc, không đổi hành vi), `test`, `docs`, `style` (chỉ format), `chore` (cấu hình, thư viện), `ci`, `perf`.
- **scope**: tên module/feature, giống tên folder: `auth`, `users`, `workshops`, `artworks`, `production-batches`, `rfqs`, `bids`, `allocations`, `news`, `map`, `traceability`, `storage`, `prisma`. Dùng `backend`/`frontend` khi thay đổi cả một phía, và bỏ scope khi thay đổi cả repo.
- **mô tả**: tiếng Việt có dấu, viết như một mệnh lệnh ("thêm", "sửa", không viết "đã thêm"), không viết hoa chữ đầu, không có dấu chấm cuối, không quá 72 ký tự.
- **phần thân**: chỉ viết khi cần giải thích lý do hoặc ảnh hưởng (ví dụ phải chạy migration, đổi API làm frontend phải sửa theo).

Ví dụ:
```
feat(rfqs): cài đặt gửi lời mời báo giá tới xưởng
fix(auth): trả 401 khi refresh token đã bị thu hồi
chore(backend): thêm *.tsbuildinfo vào .gitignore
```

## Nhánh và push

- Nhánh chính là `main`. Không commit thẳng vào `main`: tạo nhánh `<type>/<mo-ta-ngan>` (ví dụ `feat/rfq-send`, `fix/refresh-token`) rồi mở pull request.
- CI (`.github/workflows/ci.yml`) phải xanh trước khi merge.
- Không `git push --force` lên `main`. Không `--amend` hay rebase commit đã push lên nhánh người khác đang dùng.
- Không dùng `--no-verify` để bỏ qua hook.
