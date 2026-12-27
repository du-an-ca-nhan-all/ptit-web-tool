# Research & Technical Decisions: Mở Rộng Phạm Vi Kiểm Tra Mật Khẩu Mặc Định QLDTTX

**Feature**: `012-default-pwd-unlinked-scope`
**Date**: 2026-12-27

## 1. Xác Định "Đã Liên Kết Cổng QLDTTX Hợp Lệ"

- **Decision**: Tạo module tiện ích thuần dùng chung `src/features/external-portal/utils/qldttxLinkEligibility.ts` với một nguồn chân lý duy nhất:
  - `isQldttxPortalAccount(acc)`: trả về `true` nếu `systemKey.toUpperCase() === 'QLDTTX_PTTC1'` hoặc `systemUrl.toLowerCase().includes('qldttx.pttc1.edu.vn')`.
  - `hasValidQldttxCredentials(acc)`: trả về `true` nếu ít nhất một trong `extPassword`, `refreshToken`, `token` có giá trị chuỗi khác rỗng sau `.trim()`.
  - `isValidQldttxAccountLink(acc)`: `isQldttxPortalAccount(acc) && hasValidQldttxCredentials(acc)`.
  - `buildValidLinkedQldttxUsernameSet(accounts)`: tập `Set<string>` mã sinh viên viết hoa đã liên kết QLDTTX hợp lệ.
  - `filterDefaultPasswordBatchCandidates({ students, linkedQldttxUsernames, forceRescan })`: lọc ứng viên Job 8 chỉ loại những sinh viên có trong `linkedQldttxUsernames`, giữ nguyên lọc ngày sinh (`normalizeDobToDefaultPassword`) và quy tắc bỏ qua `CHANGED` khi `!forceRescan`.
- **Rationale**: Khớp 100% với cách nhận diện tài khoản liên kết QLDTTX đang dùng trong Job 1/2/4/6/7 (`enqueue.ts`), loại bỏ hoàn toàn bản ghi liên kết rỗng/hỏng xác thực (Q1), đồng thời tách thành hàm thuần dễ kiểm thử đơn vị không phụ thuộc DB.
- **Alternatives considered**:
  - Kiểm tra trong câu truy vấn Prisma `where: { user: { externalAccounts: { none: { systemKey: 'QLDTTX_PTTC1' } } } }`: Bị loại vì không loại trừ chính xác trường hợp chuỗi chỉ chứa khoảng trắng (`"   "`) trong `extPassword`/`token`/`refreshToken` và khó dùng lại cùng logic ở `mapRawStudentToAdminRow` lẫn kiểm tra đơn lẻ.

## 2. Xử Lý Bỏ Qua & Tương Thích Ngược Lịch Sử

- **Decision**:
  - Đổi mã kết quả bỏ qua mới của `checkDefaultPasswordForStudent` thành `'SKIPPED_LINKED_QLDTTX'` (khi `student.user?.externalAccounts?.some(isValidQldttxAccountLink)`), và **không cập nhật/xóa** cột `qldttxDefaultPwdStatus` hiện có của sinh viên (Q2).
  - Giữ nhận diện `'SKIPPED_HAS_ACCOUNT'` song song với `'SKIPPED_LINKED_QLDTTX'` trong `jobExecutors.ts` và `queueManagement.ts` (`aggregateDefaultPasswordSummaryFromRows`) để các đợt chạy Job 8 lịch sử trước đây vẫn tổng hợp số liệu chính xác.
- **Rationale**: Không làm hỏng dữ liệu batch cũ, bảo toàn lịch sử trạng thái kiểm tra trên hồ sơ sinh viên khi sinh viên liên kết QLDTTX về sau, và an toàn khi sinh viên liên kết QLDTTX giữa chừng lúc đợt quét đang chạy.
- **Alternatives considered**:
  - Xóa bỏ `'SKIPPED_HAS_ACCOUNT'` khỏi `aggregateDefaultPasswordSummaryFromRows`: Bị loại vì sẽ làm lệch bộ đếm `skippedCount` của các batch lịch sử đã lưu trong DB.

## 3. Đồng Bộ Nút Kiểm Tra Đơn Lẻ Tại `/admin/students` Không Rò Rỉ Bí Mật

- **Decision**:
  - Bổ sung trường boolean không nhạy cảm `isQldttxLinked?: boolean` vào `AdminStudentRow['defaultPasswordCheck']`.
  - Tại `adminStudentsReadService.ts` (cả `buildStudentRowInclude` cho danh sách lẫn `getAdminStudentDetail` cho drawer 360°), chỉ đọc `extPassword`, `token`, `refreshToken` trên server trong phạm vi `mapRawStudentToAdminRow` để tính `isQldttxLinked = hasValidQldttxAccountLink(...)` và tuyệt đối không đưa bất kỳ mật khẩu/token nào vào JSON trả về client.
  - Cập nhật `AdminStudentsTable.tsx`, `AdminStudentsMobileCards.tsx`, `StudentDetailDrawer.tsx` dùng `isQldttxLinked` thay cho `account.exists` khi bật/tắt nút kiểm tra mật khẩu mặc định và hiển thị tooltip mới.
- **Rationale**: Đảm bảo nút kiểm tra trên giao diện `/admin/students` phản ánh chính xác 100% quy tắc server (kể cả trường hợp sinh viên có `ExternalAccount` QLDTTX rỗng thông tin xác thực thì nút vẫn mở hợp lệ), đồng thời bảo toàn tuyệt đối nguyên tắc không bao giờ trả secret ra client.
- **Alternatives considered**:
  - Dựa vào `student.portals.qldttx.status !== 'NONE'` trên client: Bị loại vì một bản ghi `ExternalAccount` tồn tại nhưng rỗng mật khẩu/token vẫn có `status !== 'NONE'`, gây lệch với quy tắc FR-002 (Q1).

## 4. Không Thay Đổi Schema DB & Giữ Nguyên Job 7

- **Decision**: Không tạo Prisma migration. Không thay đổi logic Job 7 (`mergeJob7AccountCandidates`), vì Job 7 đã tự động ưu tiên nguồn tài khoản liên kết QLDTTX trước và khử trùng theo `maSV` khi gom thêm nhóm `USING_DEFAULT`.
- **Rationale**: Mọi trường dữ liệu (`Student.qldttxDefaultPwdStatus`, `ExternalAccount`) đều đã tồn tại đầy đủ.
