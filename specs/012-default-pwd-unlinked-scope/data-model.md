# Data Model: Mở Rộng Phạm Vi Kiểm Tra Mật Khẩu Mặc Định QLDTTX

**Feature**: `012-default-pwd-unlinked-scope`
**Date**: 2026-12-27

## 1. Không Thay Đổi Schema Cơ Sở Dữ Liệu

Tái sử dụng hoàn toàn các bảng hiện có:
- `Student` (`id`, `maSV`, `ngaySinh`, `qldttxDefaultPwdStatus`, `qldttxDefaultPwdCheckedAt`, `qldttxDefaultPwdError`, cùng 6 trường hồ sơ bổ sung trống)
- `User` (`id`, `username`, `studentId`)
- `ExternalAccount` (`username`, `systemKey`, `systemUrl`, `extPassword`, `token`, `refreshToken`, `status`)

Không cần Prisma migration mới.

## 2. Quy Tắc Đánh Giá Liên Kết QLDTTX Hợp Lệ

Một bản ghi `ExternalAccount` được tính là **liên kết cổng QLDTTX hợp lệ** khi thỏa mãn đồng thời:
1. **Đúng cổng QLDTTX**: `systemKey.toUpperCase() === 'QLDTTX_PTTC1'` HOẶC `systemUrl.toLowerCase().includes('qldttx.pttc1.edu.vn')`.
2. **Có thông tin xác thực không rỗng**: ít nhất một trong `extPassword?.trim()`, `refreshToken?.trim()`, `token?.trim()` khác rỗng.

## 3. Phân Loại Ứng Viên Job 8 (`filterDefaultPasswordBatchCandidates`)

Với tập đầu vào là **toàn bộ `Student`** (không lọc `user: { is: null }`):

| Điều kiện sinh viên | Hành động khi tạo batch | Tác động lên `qldttxDefaultPwdStatus` |
|---|---|---|
| Có liên kết QLDTTX hợp lệ | Loại trừ (`skippedLinkedQldttxCount++`) | **Giữ nguyên** giá trị cũ trong DB (Q2) |
| Chưa liên kết QLDTTX hợp lệ & thiếu/sai ngày sinh | Không xếp hàng | Đánh dấu `INVALID_DOB` (nếu chưa phải `INVALID_DOB` hoặc `forceRescan=true`) |
| Chưa liên kết QLDTTX hợp lệ & ngày sinh hợp lệ & `CHANGED` & `!forceRescan` | Bỏ qua (`skippedChangedCount++`) | Giữ nguyên `CHANGED` |
| Chưa liên kết QLDTTX hợp lệ & ngày sinh hợp lệ & (`UNCHECKED` / `USING_DEFAULT` / `ERROR` / `INVALID_DOB` cũ đã bổ sung / `forceRescan=true`) | Đưa vào hàng đợi `CHECK_DEFAULT_PASSWORD` | Cập nhật theo kết quả đăng nhập thử (`USING_DEFAULT` / `CHANGED` / `ERROR`) |

## 4. Kết Quả Kiểm Tra Đơn Lẻ (`DefaultPasswordCheckOutcome`)

Cập nhật tập trạng thái kết quả trong `src/features/external-portal/server/defaultPasswordCheckService.ts`:
- Thêm trạng thái `'SKIPPED_LINKED_QLDTTX'` (thay cho `'SKIPPED_HAS_ACCOUNT'` trong luồng mới; vẫn giữ nhận diện `'SKIPPED_HAS_ACCOUNT'` khi đọc log batch cũ).

## 5. Trường Bổ Sung Cho DTO Admin Students (`AdminStudentRow`)

Trong `src/features/admin-students/types/adminStudents.types.ts`:

```ts
defaultPasswordCheck: {
  status: DefaultPasswordStatusValue;
  checkedAt: string | null;
  error: string | null;
  isQldttxLinked?: boolean; // Server-computed boolean từ isValidQldttxAccountLink, không trả secret
};
```
